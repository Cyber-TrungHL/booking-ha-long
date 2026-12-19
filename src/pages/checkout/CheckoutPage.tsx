import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, ArrowLeft, Check, Clock, Landmark, Lock, ShieldCheck, Smartphone, Tag, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/database/db';
import { useLive, useSettings } from '@/hooks/useData';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Button } from '@/components/ui/button';
import { Checkbox, Counter, Field, Input, RadioCard, Textarea } from '@/components/ui/form';
import { Icon } from '@/components/ui/Icon';
import { parseCheckoutDraft, PriceLines, type CheckoutDraft } from '@/features/detail/parts';
import { checkCoupon, createBooking, quoteRequest, validateRequest } from '@/services/bookingService';
import { BusinessError } from '@/services/core';
import { depositAmount, withDiscount } from '@/services/pricing';
import { useActor, useAuthStore } from '@/stores/authStore';
import { useBookingAccessStore } from '@/stores/bookingAccessStore';
import type { AddonPick, Quote } from '@/types/booking';
import type { AddonService, PaymentMethod, PaymentPlan } from '@/types/models';
import { formatDate } from '@/utils/date';
import { uid } from '@/utils/id';
import { cn, formatVND } from '@/utils/format';

const phoneOk = (v: string) => /^(\+?84|0)\d{9,10}$/.test(v.replace(/[\s.-]/g, ''));
const schema = z
  .object({
    fullName: z.string().trim().min(2, 'Vui lòng nhập họ tên như trên giấy tờ'),
    email: z.string().trim().email('Email chưa đúng định dạng'),
    phone: z.string().trim().refine(phoneOk, 'Số điện thoại chưa đúng (VD: 0912 345 678)'),
    nationality: z.string().optional(),
    bookingForOther: z.boolean(),
    travelerName: z.string().optional(),
    travelerPhone: z.string().optional(),
    arrivalTime: z.string().optional(),
    specialRequest: z.string().max(500, 'Tối đa 500 ký tự').optional(),
    pickupAddress: z.string().optional(),
    dropoffAddress: z.string().optional(),
    flightNumber: z.string().optional(),
    driverNote: z.string().optional(),
    paymentMethod: z.enum(['bank_transfer', 'online', 'pay_later']),
    paymentPlan: z.enum(['full', 'deposit']),
    agree: z.boolean().refine((v) => v, 'Vui lòng đồng ý với điều khoản để tiếp tục'),
  })
  .superRefine((v, ctx) => {
    if (v.bookingForOther && !v.travelerName?.trim()) ctx.addIssue({ code: 'custom', path: ['travelerName'], message: 'Nhập họ tên người sử dụng dịch vụ' });
    if (v.bookingForOther && v.travelerPhone && !phoneOk(v.travelerPhone)) ctx.addIssue({ code: 'custom', path: ['travelerPhone'], message: 'Số điện thoại chưa đúng' });
  });
type Values = z.infer<typeof schema>;

const STEPS = ['Thông tin khách', 'Tuỳ chọn thêm', 'Thanh toán'] as const;

export default function CheckoutPage() {
  const [params] = useSearchParams();
  const raw = params.get('yc');
  const draft = useMemo(() => parseCheckoutDraft(raw), [raw]);
  const check = useLive(async () => {
    if (!draft) return { error: 'Không đọc được thông tin đặt chỗ. Vui lòng chọn lại dịch vụ.', quote: null };
    try {
      await validateRequest(draft.request);
      return { error: null, quote: await quoteRequest(draft.request, []) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Không kiểm tra được tình trạng chỗ.', quote: null };
    }
  }, [raw]);

  return (
    <>
      <Seo title="Đặt dịch vụ" noindex />
      <div className="container-page pb-20 pt-6 sm:pt-10">
        {check === undefined ? (
          <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
            <div className="h-[520px] skeleton rounded-card" />
            <div className="h-[420px] skeleton rounded-card" />
          </div>
        ) : check.error || !check.quote || !draft ? (
          <div className="mx-auto max-w-xl rounded-card border border-line bg-white p-8 text-center">
            <AlertTriangle className="mx-auto size-9 text-warning" aria-hidden />
            <h1 className="text-h3 mt-4">Chưa thể đặt dịch vụ này</h1>
            <p className="mt-2 text-muted">{check.error}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button variant="outline" onClick={() => history.back()}>
                <ArrowLeft aria-hidden />
                Quay lại chọn ngày khác
              </Button>
              <Button asChild>
                <Link to="/">Về trang chủ</Link>
              </Button>
            </div>
          </div>
        ) : (
          <CheckoutForm draft={draft} baseQuote={check.quote} raw={raw!} />
        )}
      </div>
    </>
  );
}

function CheckoutForm({ draft, baseQuote, raw }: { draft: CheckoutDraft; baseQuote: Quote; raw: string }) {
  const settings = useSettings();
  const actor = useActor();
  const user = useAuthStore((s) => s.user);
  const grant = useBookingAccessStore((s) => s.grant);
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState<AddonPick[]>(draft.addons);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [priceNotice, setPriceNotice] = useState<string | null>(draft.seenTotal && Math.abs(draft.seenTotal - baseQuote.breakdown.total) >= 1 ? `Giá đã cập nhật từ ${formatVND(draft.seenTotal)} thành ${formatVND(baseQuote.breakdown.total)} theo tình trạng mới nhất.` : null);
  const [quote, setQuote] = useState<Quote>(baseQuote);

  // Khoá chống gửi trùng: cố định cho mỗi yêu cầu đặt chỗ trong phiên trình duyệt.
  const idemKey = useMemo(() => {
    const k = `hl.idem.${raw.slice(0, 120)}`;
    const v = sessionStorage.getItem(k) ?? uid('idem');
    sessionStorage.setItem(k, v);
    return v;
  }, [raw]);

  const addons = useLive(async () => {
    const all = await db.addons.toArray();
    const v = baseQuote.snapshot.vertical;
    return all.filter((a) => a.active && a.kinds.includes(baseQuote.kind) && (a.parentId === null || a.parentId === baseQuote.serviceId) && !(a.id === 'ad_bbq_villa' && v !== 'villa') && !(a.id === 'ad_extra_bed' && v === 'villa'));
  }, [baseQuote.kind, baseQuote.serviceId]);

  useEffect(() => {
    let alive = true;
    quoteRequest(draft.request, picks)
      .then((q) => alive && setQuote(q))
      .catch((e: unknown) => alive && toast.error(e instanceof Error ? e.message : 'Không tính được giá'));
    return () => {
      alive = false;
    };
  }, [draft.request, picks]);

  const bankReady = !!(settings.bank.accountNumber && settings.bank.accountName && settings.bank.bankName);
  const methods = (['online', 'bank_transfer', 'pay_later'] as PaymentMethod[]).filter((m) => settings.paymentMethods[m] && (m !== 'pay_later' || quote.payLaterAllowed) && (m !== 'bank_transfer' || bankReady));

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      fullName: user?.fullName ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      nationality: 'Việt Nam',
      bookingForOther: false,
      travelerName: '',
      travelerPhone: '',
      arrivalTime: '',
      specialRequest: '',
      pickupAddress: '',
      dropoffAddress: '',
      flightNumber: '',
      driverNote: '',
      paymentMethod: methods[0] ?? 'online',
      paymentPlan: 'full',
      agree: false,
    },
  });
  const { register, formState, control, setValue, trigger, handleSubmit } = form;
  const errors = formState.errors;
  const [forOther, method, plan, agree] = useWatch({ control, name: ['bookingForOther', 'paymentMethod', 'paymentPlan', 'agree'] });

  const breakdown = coupon ? withDiscount(quote.breakdown, coupon.discount, `Mã ưu đãi ${coupon.code}`) : quote.breakdown;
  const depositOk = quote.depositAllowed && method !== 'pay_later';
  const effectivePlan: PaymentPlan = plan === 'deposit' && depositOk ? 'deposit' : 'full';
  const dueNow = method === 'pay_later' ? 0 : effectivePlan === 'deposit' ? depositAmount(breakdown.total, quote.depositRate) : breakdown.total;

  // Nếu tổng thay đổi do dịch vụ thêm, mã giảm giá cần được kiểm tra lại
  useEffect(() => {
    if (!coupon) return;
    checkCoupon(coupon.code, quote)
      .then((c) => c.discount !== coupon.discount && setCoupon({ code: c.coupon.code, discount: c.discount }))
      .catch((e: unknown) => {
        setCoupon(null);
        setCouponError(e instanceof Error ? e.message : 'Mã không còn hợp lệ');
      });
  }, [quote, coupon]);

  const applyCoupon = async () => {
    setCouponError(null);
    if (!couponInput.trim()) return;
    try {
      const c = await checkCoupon(couponInput, quote);
      setCoupon({ code: c.coupon.code, discount: c.discount });
      setCouponInput('');
      toast.success(`Đã áp dụng mã ${c.coupon.code}`);
    } catch (e) {
      setCouponError(e instanceof Error ? e.message : 'Mã không hợp lệ');
    }
  };

  const next = async () => {
    if (step === 0) {
      const fields: (keyof Values)[] = ['fullName', 'email', 'phone', 'travelerName', 'travelerPhone', 'specialRequest'];
      const ok = await trigger(fields, { shouldFocus: true });
      if (!ok) return;
      if (quote.kind === 'transfer') {
        const v = form.getValues();
        if (!v.pickupAddress?.trim()) form.setError('pickupAddress', { message: 'Nhập địa chỉ đón' });
        if (!v.dropoffAddress?.trim()) form.setError('dropoffAddress', { message: 'Nhập địa chỉ trả khách' });
        if (!v.pickupAddress?.trim() || !v.dropoffAddress?.trim()) {
          form.setFocus(!v.pickupAddress?.trim() ? 'pickupAddress' : 'dropoffAddress');
          return;
        }
      }
    }
    setStep((s) => Math.min(2, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = handleSubmit(async (v) => {
    setSubmitting(true);
    try {
      const { booking } = await createBooking(
        {
          request: draft.request,
          addons: picks,
          guest: { fullName: v.fullName, email: v.email, phone: v.phone, nationality: v.nationality },
          bookingForOther: v.bookingForOther,
          traveler: v.bookingForOther ? { fullName: v.travelerName ?? '', phone: v.travelerPhone || undefined } : null,
          arrivalTime: v.arrivalTime || null,
          specialRequest: v.specialRequest,
          transfer: quote.kind === 'transfer' ? { pickupAddress: v.pickupAddress ?? '', dropoffAddress: v.dropoffAddress ?? '', flightNumber: v.flightNumber, driverNote: v.driverNote } : null,
          couponCode: coupon?.code ?? null,
          paymentMethod: v.paymentMethod,
          paymentPlan: effectivePlan,
          expectedTotal: breakdown.total,
          idempotencyKey: idemKey,
        },
        actor,
      );
      grant(booking.code);
      sessionStorage.removeItem(`hl.idem.${raw.slice(0, 120)}`);
      navigate(`/thanh-toan/${booking.code}`, { replace: true });
    } catch (e) {
      if (e instanceof BusinessError && e.code === 'PRICE_CHANGED') {
        const q = await quoteRequest(draft.request, picks);
        setQuote(q);
        setPriceNotice(e.message);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else toast.error(e instanceof Error ? e.message : 'Không tạo được đơn, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  });

  const setPick = (a: AddonService, qty: number) => setPicks((ps) => [...ps.filter((p) => p.addonId !== a.id), ...(qty > 0 ? [{ addonId: a.id, quantity: qty }] : [])]);

  return (
    <div>
      <button type="button" onClick={() => history.back()} className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-muted hover:text-navy">
        <ArrowLeft className="size-4" aria-hidden />
        Quay lại trang dịch vụ
      </button>
      <h1 className="text-h1 mt-3">Hoàn tất đặt chỗ</h1>
      <ol className="mt-6 flex items-center gap-2 sm:gap-4" aria-label="Các bước đặt chỗ">
        {STEPS.map((s, i) => (
          <li key={s} className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
            <button
              type="button"
              disabled={i > step}
              onClick={() => i < step && setStep(i)}
              aria-current={i === step ? 'step' : undefined}
              className={cn('flex min-w-0 items-center gap-2 text-left', i < step && 'hover:text-teal')}
            >
              <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-[13.5px] font-semibold', i < step ? 'bg-teal text-white' : i === step ? 'bg-navy text-white' : 'bg-line text-muted')}>{i < step ? <Check className="size-4" aria-hidden /> : i + 1}</span>
              <span className={cn('truncate text-[14px] font-medium', i === step ? 'text-navy' : 'text-muted', i !== step && 'hidden sm:inline')}>{s}</span>
            </button>
            {i < STEPS.length - 1 && <span className="hidden h-px w-10 bg-line sm:block" aria-hidden />}
          </li>
        ))}
      </ol>

      {priceNotice && (
        <div role="alert" className="mt-6 flex gap-3 rounded-card border border-warning/30 bg-warning-50 px-4 py-3.5 text-[14.5px] text-[#6d3e04]">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Giá đã thay đổi</p>
            <p>{priceNotice} Vui lòng kiểm tra lại tổng tiền trước khi xác nhận.</p>
          </div>
        </div>
      )}

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px] xl:gap-12">
        <form onSubmit={submit} noValidate className="min-w-0">
          {/* ---------- BƯỚC 1 ---------- */}
          <div hidden={step !== 0} className="space-y-6">
            <fieldset className="rounded-card border border-line bg-white p-5 sm:p-6">
              <legend className="sr-only">Thông tin liên hệ</legend>
              <h2 className="text-[18px] font-semibold text-navy">Thông tin liên hệ</h2>
              <p className="mt-1 text-[14px] text-muted">Xác nhận đặt chỗ và voucher sẽ được gửi tới email và số điện thoại này.</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Field label="Họ và tên" required error={errors.fullName?.message} className="sm:col-span-2">
                  {(p) => <Input {...p} {...register('fullName')} autoComplete="name" placeholder="Nguyễn Văn An" />}
                </Field>
                <Field label="Email" required error={errors.email?.message}>
                  {(p) => <Input {...p} {...register('email')} type="email" autoComplete="email" inputMode="email" placeholder="ban@email.com" />}
                </Field>
                <Field label="Số điện thoại" required error={errors.phone?.message}>
                  {(p) => <Input {...p} {...register('phone')} type="tel" autoComplete="tel" inputMode="tel" placeholder="0912 345 678" />}
                </Field>
                <Field label="Quốc tịch">{(p) => <Input {...p} {...register('nationality')} autoComplete="country-name" />}</Field>
                {quote.kind === 'stay' && (
                  <Field label="Giờ đến dự kiến" hint="Giúp nơi ở chuẩn bị đón bạn">
                    {(p) => <Input {...p} {...register('arrivalTime')} type="time" />}
                  </Field>
                )}
              </div>
              <Checkbox className="mt-4" checked={forOther} onChange={(v) => setValue('bookingForOther', v)} label="Tôi đặt cho người khác" description="Nhập thông tin người sẽ trực tiếp sử dụng dịch vụ" />
              {forOther && (
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <Field label="Họ tên người sử dụng" required error={errors.travelerName?.message}>
                    {(p) => <Input {...p} {...register('travelerName')} />}
                  </Field>
                  <Field label="Số điện thoại người sử dụng" error={errors.travelerPhone?.message}>
                    {(p) => <Input {...p} {...register('travelerPhone')} type="tel" inputMode="tel" />}
                  </Field>
                </div>
              )}
            </fieldset>

            {quote.kind === 'transfer' && (
              <fieldset className="rounded-card border border-line bg-white p-5 sm:p-6">
                <h2 className="text-[18px] font-semibold text-navy">Điểm đón và trả khách</h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Field label="Địa chỉ đón" required error={errors.pickupAddress?.message}>
                    {(p) => <Input {...p} {...register('pickupAddress')} placeholder="Số nhà, đường, khách sạn…" />}
                  </Field>
                  <Field label="Địa chỉ trả khách" required error={errors.dropoffAddress?.message}>
                    {(p) => <Input {...p} {...register('dropoffAddress')} />}
                  </Field>
                  <Field label="Số hiệu chuyến bay" hint="Nếu đón tại sân bay">
                    {(p) => <Input {...p} {...register('flightNumber')} placeholder="VN 123" />}
                  </Field>
                  <Field label="Ghi chú cho tài xế">{(p) => <Input {...p} {...register('driverNote')} />}</Field>
                </div>
              </fieldset>
            )}

            <fieldset className="rounded-card border border-line bg-white p-5 sm:p-6">
              <h2 className="text-[18px] font-semibold text-navy">Yêu cầu đặc biệt</h2>
              <Field label="Yêu cầu (không bắt buộc)" hint="Nhà cung cấp sẽ cố gắng đáp ứng nhưng không đảm bảo." error={errors.specialRequest?.message} className="mt-4">
                {(p) => <Textarea {...p} {...register('specialRequest')} rows={3} placeholder="Ví dụ: phòng tầng cao, ăn chay, kỷ niệm ngày cưới…" />}
              </Field>
            </fieldset>
            <div className="flex justify-end">
              <Button type="button" size="lg" onClick={next} className="w-full sm:w-auto">
                Tiếp tục
              </Button>
            </div>
          </div>

          {/* ---------- BƯỚC 2 ---------- */}
          <div hidden={step !== 1} className="space-y-6">
            <section className="rounded-card border border-line bg-white p-5 sm:p-6" aria-labelledby="addons-title">
              <h2 id="addons-title" className="text-[18px] font-semibold text-navy">
                Dịch vụ thêm
              </h2>
              <p className="mt-1 text-[14px] text-muted">Giá dịch vụ thêm được cộng vào tổng và tính thuế, phí như dịch vụ chính.</p>
              {addons === undefined ? (
                <div className="mt-4 h-24 skeleton rounded-[10px]" />
              ) : addons.length === 0 ? (
                <p className="mt-4 text-[14.5px] text-muted">Dịch vụ này chưa có dịch vụ thêm.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {addons.map((a) => {
                    const qty = picks.find((p) => p.addonId === a.id)?.quantity ?? 0;
                    const unit = a.unit === 'per_person' ? '/ khách' : a.unit === 'per_night' ? '/ đêm' : '/ đơn';
                    return (
                      <li key={a.id} className="flex items-center gap-4 py-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mist text-teal">
                          <Icon name={a.icon} className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-navy">{a.name}</p>
                          <p className="text-[13px] text-muted">
                            {a.description} · {formatVND(a.price)} {unit}
                          </p>
                        </div>
                        {a.unit === 'per_night' ? (
                          <div className="w-[150px] shrink-0">
                            <Counter value={qty} onChange={(n) => setPick(a, n)} max={5} label={<span className="sr-only">{a.name}</span>} />
                          </div>
                        ) : (
                          <Button type="button" size="sm" variant={qty ? 'primary' : 'outline'} onClick={() => setPick(a, qty ? 0 : 1)} aria-pressed={!!qty} className="shrink-0">
                            {qty ? (
                              <>
                                <Check aria-hidden /> Đã thêm
                              </>
                            ) : (
                              'Thêm'
                            )}
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="rounded-card border border-line bg-white p-5 sm:p-6" aria-labelledby="coupon-title">
              <h2 id="coupon-title" className="flex items-center gap-2 text-[18px] font-semibold text-navy">
                <Tag className="size-5 text-teal" aria-hidden />
                Mã ưu đãi
              </h2>
              {coupon ? (
                <div className="mt-4 flex items-center justify-between gap-4 rounded-[12px] bg-success-50 px-4 py-3">
                  <p className="text-[14.5px] text-success">
                    <span className="font-semibold">{coupon.code}</span> · giảm {formatVND(coupon.discount)}
                  </p>
                  <button type="button" onClick={() => setCoupon(null)} className="text-[14px] font-medium text-navy underline">
                    Bỏ mã
                  </button>
                </div>
              ) : (
                <div className="mt-4 flex gap-2">
                  <label htmlFor="coupon" className="sr-only">
                    Nhập mã ưu đãi
                  </label>
                  <Input id="coupon" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), void applyCoupon())} placeholder="Nhập mã" className="uppercase" aria-invalid={!!couponError} aria-describedby={couponError ? 'coupon-err' : undefined} />
                  <Button type="button" variant="secondary" onClick={applyCoupon}>
                    Áp dụng
                  </Button>
                </div>
              )}
              {couponError && (
                <p id="coupon-err" role="alert" className="mt-2 text-[13.5px] text-danger">
                  {couponError}
                </p>
              )}
              <p className="mt-3 text-[13px] text-muted">
                Xem mã đang có tại{' '}
                <Link to="/khuyen-mai" target="_blank" className="font-medium text-teal hover:underline">
                  trang ưu đãi
                </Link>
                .
              </p>
            </section>
            <div className="flex flex-col-reverse justify-between gap-3 sm:flex-row">
              <Button type="button" variant="ghost" onClick={() => setStep(0)}>
                <ArrowLeft aria-hidden /> Quay lại
              </Button>
              <Button type="button" size="lg" onClick={next}>
                Tiếp tục đến thanh toán
              </Button>
            </div>
          </div>

          {/* ---------- BƯỚC 3 ---------- */}
          <div hidden={step !== 2} className="space-y-6">
            <fieldset className="rounded-card border border-line bg-white p-5 sm:p-6">
              <legend className="sr-only">Phương thức thanh toán</legend>
              <h2 className="text-[18px] font-semibold text-navy">Phương thức thanh toán</h2>
              <div className="mt-4 space-y-3">
                {methods.includes('online') && (
                  <RadioCard
                    name="method"
                    checked={method === 'online'}
                    onChange={() => setValue('paymentMethod', 'online')}
                    title={
                      <span className="flex items-center gap-2">
                        <Smartphone className="size-4 text-teal" aria-hidden />
                        Thanh toán trực tuyến (thẻ, ví điện tử)
                      </span>
                    }
                    description={settings.demoMode ? 'Bản trình diễn: cổng thanh toán mô phỏng, không trừ tiền thật.' : 'Thanh toán qua cổng thanh toán, xác nhận ngay.'}
                  />
                )}
                {methods.includes('bank_transfer') && (
                  <RadioCard
                    name="method"
                    checked={method === 'bank_transfer'}
                    onChange={() => setValue('paymentMethod', 'bank_transfer')}
                    title={
                      <span className="flex items-center gap-2">
                        <Landmark className="size-4 text-teal" aria-hidden />
                        Chuyển khoản ngân hàng (VietQR)
                      </span>
                    }
                    description={`Quét mã QR hoặc chuyển khoản tới ${settings.bank.bankName}. Đơn được giữ chỗ ${settings.holdMinutes} phút.`}
                  />
                )}
                {methods.includes('pay_later') && (
                  <RadioCard
                    name="method"
                    checked={method === 'pay_later'}
                    onChange={() => setValue('paymentMethod', 'pay_later')}
                    title={
                      <span className="flex items-center gap-2">
                        <Wallet className="size-4 text-teal" aria-hidden />
                        {quote.kind === 'transfer' ? 'Thanh toán cho tài xế' : 'Thanh toán tại nơi ở'}
                      </span>
                    }
                    description="Không cần thanh toán trước. Đơn được nhà cung cấp xác nhận trong giờ làm việc."
                  />
                )}
                {!settings.paymentMethods.bank_transfer || bankReady ? null : <p className="text-[13px] text-subtle">Chuyển khoản ngân hàng tạm chưa khả dụng do chưa cấu hình tài khoản nhận tiền.</p>}
              </div>
            </fieldset>

            {depositOk && (
              <fieldset className="rounded-card border border-line bg-white p-5 sm:p-6">
                <legend className="sr-only">Hình thức thanh toán</legend>
                <h2 className="text-[18px] font-semibold text-navy">Số tiền thanh toán</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <RadioCard name="plan" checked={effectivePlan === 'full'} onChange={() => setValue('paymentPlan', 'full')} title="Thanh toán toàn bộ" description="Hoàn tất ngay, không cần thanh toán thêm." aside={<span className="font-semibold tabular-nums text-navy">{formatVND(breakdown.total)}</span>} />
                  <RadioCard
                    name="plan"
                    checked={effectivePlan === 'deposit'}
                    onChange={() => setValue('paymentPlan', 'deposit')}
                    title={`Đặt cọc ${Math.round(quote.depositRate * 100)}%`}
                    description={`Phần còn lại ${formatVND(breakdown.total - depositAmount(breakdown.total, quote.depositRate))} thanh toán trước ngày sử dụng.`}
                    aside={<span className="font-semibold tabular-nums text-navy">{formatVND(depositAmount(breakdown.total, quote.depositRate))}</span>}
                  />
                </div>
              </fieldset>
            )}

            <div className="rounded-card border border-line bg-white p-5 sm:p-6">
              <Checkbox
                checked={agree}
                onChange={(v) => setValue('agree', v, { shouldValidate: true })}
                label={
                  <>
                    Tôi đã đọc và đồng ý với{' '}
                    <Link to="/chinh-sach/dieu-khoan" target="_blank" className="font-medium text-teal underline">
                      điều khoản đặt dịch vụ
                    </Link>
                    ,{' '}
                    <Link to="/chinh-sach/huy-doi" target="_blank" className="font-medium text-teal underline">
                      chính sách huỷ – đổi
                    </Link>{' '}
                    và{' '}
                    <Link to="/chinh-sach/bao-mat" target="_blank" className="font-medium text-teal underline">
                      chính sách bảo mật
                    </Link>
                    .
                  </>
                }
              />
              {errors.agree && (
                <p role="alert" className="mt-1 text-[13px] text-danger">
                  {errors.agree.message}
                </p>
              )}
              <Button type="submit" size="lg" block className="mt-5" loading={submitting} disabled={submitting}>
                <Lock aria-hidden />
                {method === 'pay_later' ? 'Xác nhận đặt chỗ' : `Xác nhận và thanh toán ${formatVND(dueNow)}`}
              </Button>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[12.5px] text-muted">
                <ShieldCheck className="size-4 text-success" aria-hidden />
                Giá và tình trạng chỗ được kiểm tra lại khi bạn xác nhận
              </p>
            </div>
            <Button type="button" variant="ghost" onClick={() => setStep(1)}>
              <ArrowLeft aria-hidden /> Quay lại
            </Button>
          </div>
        </form>

        <Summary quote={quote} breakdown={breakdown} dueNow={dueNow} plan={effectivePlan} method={method} holdMinutes={settings.holdMinutes} />
      </div>
    </div>
  );
}

function Summary({ quote, breakdown, dueNow, plan, method, holdMinutes }: { quote: Quote; breakdown: Quote['breakdown']; dueNow: number; plan: PaymentPlan; method: PaymentMethod; holdMinutes: number }) {
  const [open, setOpen] = useState(false);
  const body = (
    <>
      <div className="flex gap-4">
        <Img src={quote.snapshot.image} alt={quote.snapshot.name} sizes="96px" className="size-20 shrink-0 rounded-[12px] sm:size-24" />
        <div className="min-w-0">
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-teal">{quote.snapshot.option}</p>
          <h2 className="mt-1 text-[16px] font-semibold leading-snug text-navy">{quote.title}</h2>
          <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{quote.snapshot.address}</p>
        </div>
      </div>
      <ul className="mt-4 space-y-1.5 border-t border-line pt-4 text-[14px] text-ink">
        {quote.details.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <div className="mt-4 border-t border-line pt-4">
        <PriceLines breakdown={breakdown} compact />
      </div>
      {method !== 'pay_later' && (
        <div className="mt-4 flex items-baseline justify-between rounded-[12px] bg-mist px-4 py-3">
          <span className="text-[14px] font-medium text-navy">{plan === 'deposit' ? 'Đặt cọc hôm nay' : 'Thanh toán hôm nay'}</span>
          <span className="text-[18px] font-bold tabular-nums text-teal">{formatVND(dueNow)}</span>
        </div>
      )}
      <ul className="mt-4 space-y-2 text-[13.5px]">
        <li className={cn('flex gap-2', quote.freeCancelUntil ? 'text-success' : 'text-muted')}>
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          {quote.freeCancelUntil ? `Huỷ miễn phí đến hết ngày ${formatDate(quote.freeCancelUntil)}` : 'Không hoàn tiền khi huỷ theo chính sách của gói này'}
        </li>
        {method !== 'pay_later' && (
          <li className="flex gap-2 text-muted">
            <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
            Chỗ được giữ {holdMinutes} phút sau khi tạo đơn để bạn thanh toán
          </li>
        )}
      </ul>
    </>
  );
  return (
    <aside aria-label="Tóm tắt đơn" className="order-first lg:order-none lg:sticky lg:top-28">
      <div className="rounded-card border border-line bg-white p-5 lg:hidden">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between gap-4 text-left">
          <span className="min-w-0">
            <span className="block truncate font-semibold text-navy">{quote.title}</span>
            <span className="text-[13px] text-muted">{open ? 'Ẩn chi tiết' : 'Xem chi tiết đơn'}</span>
          </span>
          <span className="shrink-0 text-[18px] font-bold tabular-nums text-navy">{formatVND(breakdown.total)}</span>
        </button>
        {open && <div className="mt-4 border-t border-line pt-4">{body}</div>}
      </div>
      <div className="hidden rounded-card border border-line bg-white p-6 shadow-soft lg:block">{body}</div>
    </aside>
  );
}
