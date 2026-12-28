import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, ArrowLeft, Check, ChevronDown, Clock, Landmark, Lock, ShieldCheck, Smartphone, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/database/db';
import { useLive, useSettings } from '@/hooks/useData';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Button } from '@/components/ui/button';
import { Checkbox, Counter, Textarea } from '@/components/ui/form';
import { Icon } from '@/components/ui/Icon';
import { parseCheckoutDraft, type CheckoutDraft } from '@/features/detail/parts';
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
import { BigField, BigInput, Choice, Part, PriceTable, Steps, SummaryHead, SummaryPhoto } from './parts';
import { tidy } from './text';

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
      <div className="container-wide pt-4 sm:pt-8 lg:pb-28">
        {check === undefined ? (
          <div className="grid gap-10 pb-20 pt-6 lg:grid-cols-[minmax(0,1fr)_450px] lg:gap-24" aria-busy="true" aria-label="Đang tải">
            <div className="skeleton h-[520px] rounded-[22px]" />
            <div className="skeleton h-[420px] rounded-[22px] max-lg:hidden" />
          </div>
        ) : check.error || !check.quote || !draft ? (
          <div className="mx-auto max-w-2xl py-16 text-center lg:py-28">
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-warning-50 text-warning">
              <AlertTriangle className="size-8" aria-hidden />
            </span>
            <h1 className="text-h2 mt-6">Chưa thể đặt dịch vụ này</h1>
            <p className="mx-auto mt-3 max-w-lg text-[17px] text-muted">{check.error}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button size="lg" onClick={() => history.back()}>
                <ArrowLeft aria-hidden />
                Quay lại chọn ngày khác
              </Button>
              <Button asChild variant="outline" size="lg">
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
  const steps = useRef<HTMLDivElement>(null);
  const consent = useRef<HTMLDivElement>(null);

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

  const goStep = (i: number) => {
    setStep(i);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    requestAnimationFrame(() => steps.current?.focus({ preventScroll: true }));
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
    goStep(Math.min(2, step + 1));
  };

  const create = handleSubmit(async (v) => {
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
  }, (e) => {
    // Ô đồng ý không do register quản lý nên tự đưa khách tới chỗ còn thiếu
    if (!e.agree) return goStep(0);
    consent.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    consent.current?.querySelector('input')?.focus({ preventScroll: true });
  });

  const setPick = (a: AddonService, qty: number) => setPicks((ps) => [...ps.filter((p) => p.addonId !== a.id), ...(qty > 0 ? [{ addonId: a.id, quantity: qty }] : [])]);

  const last = step === STEPS.length - 1;
  const dueLabel = method === 'pay_later' ? 'Trả khi sử dụng' : effectivePlan === 'deposit' ? 'Đặt cọc hôm nay' : 'Thanh toán hôm nay';

  return (
    <div>
      <button type="button" onClick={() => history.back()} className="inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-teal hover:underline">
        <ArrowLeft className="size-[18px]" aria-hidden />
        Quay lại trang dịch vụ
      </button>
      <h1 className="text-h1 mt-1 lg:mt-2">Hoàn tất đặt chỗ</h1>

      {/* Bấm Enter ở hai bước đầu thì sang bước sau, chỉ bước cuối mới tạo đơn */}
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (last) void create(e);
          else void next();
        }}
        className="book-form flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_410px] lg:grid-rows-[auto_1fr] lg:gap-x-14 xl:grid-cols-[minmax(0,1fr)_450px] xl:gap-x-24"
      >
        <Summary quote={quote} breakdown={breakdown} dueNow={dueNow} dueLabel={dueLabel} method={method} holdMinutes={settings.holdMinutes} />

        <div className="min-w-0 pb-12 lg:col-start-1 lg:row-start-1">
          <Steps items={STEPS} step={step} onStep={goStep} />

          {priceNotice && (
            <div role="alert" className="mt-8 flex gap-3.5 rounded-[16px] bg-warning-50 px-5 py-4 text-[16px] text-[#6d3e04]">
              <AlertTriangle className="mt-0.5 size-[22px] shrink-0" aria-hidden />
              <div>
                <p className="font-bold">Giá đã thay đổi</p>
                <p className="mt-0.5">{priceNotice} Vui lòng kiểm tra lại tổng tiền trước khi xác nhận.</p>
              </div>
            </div>
          )}

          <div ref={steps} tabIndex={-1} aria-label={`Bước ${step + 1} trên ${STEPS.length}: ${STEPS[step]}`} role="group" className="mt-10 outline-none lg:mt-12">
            {/* ---------- BƯỚC 1 ---------- */}
            <div hidden={step !== 0} className="space-y-14">
              <Part
                id="contact-title"
                title="Thông tin liên hệ"
                note={
                  <>
                    Xác nhận đặt chỗ và voucher sẽ được gửi tới email và số điện thoại này.
                    {!user && (
                      <>
                        {' '}
                        Đã có tài khoản?{' '}
                        <Link to={`/dang-nhap?tiep=${encodeURIComponent(`/dat-dich-vu?yc=${raw}`)}`} className="whitespace-nowrap font-semibold text-teal underline underline-offset-[3px]">
                          Đăng nhập
                        </Link>{' '}
                        để điền sẵn thông tin.
                      </>
                    )}
                  </>
                }
              >
                <fieldset className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
                  <legend className="sr-only">Thông tin liên hệ</legend>
                  <BigField label="Họ và tên" required error={errors.fullName?.message} className="sm:col-span-2">
                    {(p) => <BigInput {...p} {...register('fullName')} autoComplete="name" placeholder="Nguyễn Văn An" />}
                  </BigField>
                  <BigField label="Email" required error={errors.email?.message}>
                    {(p) => <BigInput {...p} {...register('email')} type="email" autoComplete="email" inputMode="email" placeholder="ban@email.com" />}
                  </BigField>
                  <BigField label="Số điện thoại" required error={errors.phone?.message}>
                    {(p) => <BigInput {...p} {...register('phone')} type="tel" autoComplete="tel" inputMode="tel" placeholder="0912 345 678" />}
                  </BigField>
                  <BigField label="Quốc tịch">{(p) => <BigInput {...p} {...register('nationality')} autoComplete="country-name" />}</BigField>
                  {quote.kind === 'stay' && (
                    <BigField label="Giờ đến dự kiến" hint="Giúp nơi ở chuẩn bị đón bạn">
                      {(p) => <BigInput {...p} {...register('arrivalTime')} type="time" />}
                    </BigField>
                  )}
                </fieldset>
                <Checkbox className="mt-5 py-2.5 text-[16px] [&_.text-muted]:text-[15px]" checked={forOther} onChange={(v) => setValue('bookingForOther', v)} label="Tôi đặt cho người khác" description="Nhập thông tin người sẽ trực tiếp sử dụng dịch vụ" />
                {forOther && (
                  <div className="mt-4 grid gap-x-6 gap-y-6 sm:grid-cols-2">
                    <BigField label="Họ tên người sử dụng" required error={errors.travelerName?.message}>
                      {(p) => <BigInput {...p} {...register('travelerName')} />}
                    </BigField>
                    <BigField label="Số điện thoại người sử dụng" error={errors.travelerPhone?.message}>
                      {(p) => <BigInput {...p} {...register('travelerPhone')} type="tel" inputMode="tel" />}
                    </BigField>
                  </div>
                )}
              </Part>

              {quote.kind === 'transfer' && (
                <Part id="pickup-title" title="Điểm đón và trả khách">
                  <fieldset className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
                    <legend className="sr-only">Điểm đón và trả khách</legend>
                    <BigField label="Địa chỉ đón" required error={errors.pickupAddress?.message}>
                      {(p) => <BigInput {...p} {...register('pickupAddress')} placeholder="Số nhà, đường, khách sạn…" />}
                    </BigField>
                    <BigField label="Địa chỉ trả khách" required error={errors.dropoffAddress?.message}>
                      {(p) => <BigInput {...p} {...register('dropoffAddress')} />}
                    </BigField>
                    <BigField label="Số hiệu chuyến bay" hint="Nếu đón tại sân bay">
                      {(p) => <BigInput {...p} {...register('flightNumber')} placeholder="VN 123" />}
                    </BigField>
                    <BigField label="Ghi chú cho tài xế">{(p) => <BigInput {...p} {...register('driverNote')} />}</BigField>
                  </fieldset>
                </Part>
              )}

              <Part id="request-title" title="Yêu cầu đặc biệt">
                <BigField label="Yêu cầu (không bắt buộc)" hint="Nhà cung cấp sẽ cố gắng đáp ứng nhưng không đảm bảo." error={errors.specialRequest?.message}>
                  {(p) => <Textarea {...p} {...register('specialRequest')} rows={3} placeholder="Ví dụ: phòng tầng cao, ăn chay, kỷ niệm ngày cưới…" className="rounded-[12px] text-[16px]" />}
                </BigField>
              </Part>
            </div>

            {/* ---------- BƯỚC 2 ---------- */}
            <div hidden={step !== 1} className="space-y-14">
              <Part id="addons-title" title="Dịch vụ thêm" note="Giá dịch vụ thêm được cộng vào tổng và tính thuế, phí như dịch vụ chính.">
                {addons === undefined ? (
                  <div className="skeleton h-24 rounded-[12px]" />
                ) : addons.length === 0 ? (
                  <p className="text-[16px] text-muted">Dịch vụ này chưa có dịch vụ thêm.</p>
                ) : (
                  <ul className="divide-y divide-line border-y border-line">
                    {addons.map((a) => {
                      const qty = picks.find((p) => p.addonId === a.id)?.quantity ?? 0;
                      const unit = a.unit === 'per_person' ? '/ khách' : a.unit === 'per_night' ? '/ đêm' : '/ đơn';
                      return (
                        <li key={a.id} className="flex items-center gap-x-5 gap-y-3 py-5 max-sm:flex-wrap">
                          <Icon name={a.icon} className="size-7 shrink-0 text-teal max-sm:hidden" />
                          <div className="min-w-0 flex-1 max-sm:basis-full">
                            <p className="text-[17px] font-bold leading-snug text-navy">{a.name}</p>
                            <p className="mt-0.5 text-[15px] text-muted">{a.description}</p>
                          </div>
                          <p className="text-[16px] font-bold tabular-nums text-navy max-sm:flex-1 sm:text-right">
                            {formatVND(a.price)} <span className="font-normal text-muted">{unit}</span>
                          </p>
                          {a.unit === 'per_night' ? (
                            <div className="w-[132px] shrink-0">
                              <Counter value={qty} onChange={(n) => setPick(a, n)} max={5} label={<span className="sr-only">{a.name}</span>} />
                            </div>
                          ) : (
                            <Button type="button" variant={qty ? 'primary' : 'secondary'} onClick={() => setPick(a, qty ? 0 : 1)} aria-pressed={!!qty} aria-label={`${qty ? 'Đã thêm' : 'Thêm'}: ${a.name}`} className="w-[132px] shrink-0 text-[15px]">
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
              </Part>

              <Part
                id="coupon-title"
                title="Mã ưu đãi"
                note={
                  <>
                    Xem mã đang có tại{' '}
                    <Link to="/khuyen-mai" target="_blank" className="font-semibold text-teal underline underline-offset-[3px]">
                      trang ưu đãi
                    </Link>
                    .
                  </>
                }
              >
                {coupon ? (
                  <div className="flex max-w-[520px] items-center justify-between gap-4 rounded-[16px] bg-success-50 py-3 pl-5 pr-3">
                    <p className="text-[16px] text-success">
                      <span className="font-bold">{coupon.code}</span>, giảm {formatVND(coupon.discount)}
                    </p>
                    <button type="button" onClick={() => setCoupon(null)} className="min-h-11 px-3 text-[15px] font-semibold text-navy underline underline-offset-[3px]">
                      Bỏ mã
                    </button>
                  </div>
                ) : (
                  <div className="flex max-w-[520px] gap-3">
                    <label htmlFor="coupon" className="sr-only">
                      Nhập mã ưu đãi
                    </label>
                    <BigInput id="coupon" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), void applyCoupon())} placeholder="Nhập mã" className="placeholder:normal-case uppercase" aria-invalid={!!couponError} aria-describedby={couponError ? 'coupon-err' : undefined} />
                    <Button type="button" variant="secondary" size="lg" onClick={applyCoupon} className="h-[54px]">
                      Áp dụng
                    </Button>
                  </div>
                )}
                {couponError && (
                  <p id="coupon-err" role="alert" className="mt-2.5 text-[15px] font-semibold text-danger">
                    {couponError}
                  </p>
                )}
              </Part>
            </div>

            {/* ---------- BƯỚC 3 ---------- */}
            <div hidden={!last} className="space-y-14">
              <Part id="method-title" title="Phương thức thanh toán">
                <fieldset className="space-y-3">
                  <legend className="sr-only">Phương thức thanh toán</legend>
                  {methods.includes('online') && (
                    <Choice
                      name="method"
                      checked={method === 'online'}
                      onChange={() => setValue('paymentMethod', 'online')}
                      icon={<Smartphone strokeWidth={1.7} />}
                      title="Thanh toán trực tuyến (thẻ, ví điện tử)"
                      description={settings.demoMode ? 'Bản trình diễn: cổng thanh toán mô phỏng, không trừ tiền thật.' : 'Thanh toán qua cổng thanh toán, xác nhận ngay.'}
                    />
                  )}
                  {methods.includes('bank_transfer') && (
                    <Choice
                      name="method"
                      checked={method === 'bank_transfer'}
                      onChange={() => setValue('paymentMethod', 'bank_transfer')}
                      icon={<Landmark strokeWidth={1.7} />}
                      title="Chuyển khoản ngân hàng (VietQR)"
                      description={`Quét mã QR hoặc chuyển khoản tới ${settings.bank.bankName}. Đơn được giữ chỗ ${settings.holdMinutes} phút.`}
                    />
                  )}
                  {methods.includes('pay_later') && (
                    <Choice
                      name="method"
                      checked={method === 'pay_later'}
                      onChange={() => setValue('paymentMethod', 'pay_later')}
                      icon={<Wallet strokeWidth={1.7} />}
                      title={quote.kind === 'transfer' ? 'Thanh toán cho tài xế' : 'Thanh toán tại nơi ở'}
                      description="Không cần thanh toán trước. Đơn được nhà cung cấp xác nhận trong giờ làm việc."
                    />
                  )}
                  {!settings.paymentMethods.bank_transfer || bankReady ? null : <p className="pt-1 text-[15px] text-muted">Chuyển khoản ngân hàng tạm chưa khả dụng do chưa cấu hình tài khoản nhận tiền.</p>}
                </fieldset>
              </Part>

              {depositOk && (
                <Part id="plan-title" title="Số tiền thanh toán">
                  <fieldset className="grid gap-3 sm:grid-cols-2">
                    <legend className="sr-only">Hình thức thanh toán</legend>
                    <Choice name="plan" checked={effectivePlan === 'full'} onChange={() => setValue('paymentPlan', 'full')} title="Thanh toán toàn bộ" amount={formatVND(breakdown.total)} description="Hoàn tất ngay, không cần thanh toán thêm." />
                    <Choice
                      name="plan"
                      checked={effectivePlan === 'deposit'}
                      onChange={() => setValue('paymentPlan', 'deposit')}
                      title={`Đặt cọc ${Math.round(quote.depositRate * 100)}%`}
                      amount={formatVND(depositAmount(breakdown.total, quote.depositRate))}
                      description={`Phần còn lại ${formatVND(breakdown.total - depositAmount(breakdown.total, quote.depositRate))} thanh toán trước ngày sử dụng.`}
                    />
                  </fieldset>
                </Part>
              )}

              <div ref={consent}>
                <Checkbox
                  className="py-2.5 text-[16px] leading-relaxed"
                  checked={agree}
                  onChange={(v) => setValue('agree', v, { shouldValidate: true })}
                  label={
                    <>
                      Tôi đã đọc và đồng ý với{' '}
                      <Link to="/chinh-sach/dieu-khoan" target="_blank" className="font-semibold text-teal underline underline-offset-[3px]">
                        điều khoản đặt dịch vụ
                      </Link>
                      ,{' '}
                      <Link to="/chinh-sach/huy-doi" target="_blank" className="font-semibold text-teal underline underline-offset-[3px]">
                        chính sách huỷ – đổi
                      </Link>{' '}
                      và{' '}
                      <Link to="/chinh-sach/bao-mat" target="_blank" className="font-semibold text-teal underline underline-offset-[3px]">
                        chính sách bảo mật
                      </Link>
                      .
                    </>
                  }
                />
                {errors.agree && (
                  <p role="alert" className="ml-[30px] text-[15px] font-semibold text-danger">
                    {errors.agree.message}
                  </p>
                )}
                <p className="mt-2 flex items-start gap-3 text-[15px] text-muted">
                  <ShieldCheck className="mt-0.5 size-[18px] shrink-0 text-success" aria-hidden />
                  Giá và tình trạng chỗ được kiểm tra lại khi bạn xác nhận
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Giữ con trỏ ở ô đang nhập khi nhấn nút: nếu ô mất tiêu điểm trước, dòng lỗi biến mất làm nút xê dịch và cú bấm bị trượt */}
        <div onMouseDown={(e) => e.preventDefault()} className="book-bar flex items-center gap-4 self-start max-lg:self-stretch lg:col-start-1 lg:row-start-2">
          {step > 0 && (
            <Button type="button" variant="outline" size="lg" onClick={() => goStep(step - 1)} aria-label="Quay lại" className="max-lg:size-[52px] max-lg:shrink-0 max-lg:px-0 lg:h-[58px]">
              <ArrowLeft aria-hidden /> <span className="max-lg:hidden">Quay lại</span>
            </Button>
          )}
          <p className="min-w-0 flex-1 lg:hidden">
            <span className="block truncate text-[14px] text-muted">{!last ? 'Tổng cộng' : dueLabel === 'Thanh toán hôm nay' ? 'Trả hôm nay' : dueLabel}</span>
            <span className="block text-[19px] font-bold leading-tight tabular-nums text-navy">{formatVND(last && method !== 'pay_later' ? dueNow : breakdown.total)}</span>
          </p>
          {last ? (
            <Button type="submit" variant="cta" size="lg" loading={submitting} disabled={submitting} className="text-[16px] lg:h-[58px] lg:min-w-[340px] lg:px-8">
              {!submitting && <Lock aria-hidden />}
              {method === 'pay_later' ? (
                'Xác nhận đặt chỗ'
              ) : (
                <>
                  <span className="max-lg:hidden">Xác nhận và thanh toán {formatVND(dueNow)}</span>
                  <span className="lg:hidden">Thanh toán</span>
                </>
              )}
            </Button>
          ) : (
            <Button type="submit" size="lg" className="px-8 text-[16px] lg:h-[58px] lg:min-w-[220px]">
              Tiếp tục
              {step === 1 && <span className="-ml-1 max-lg:hidden"> đến thanh toán</span>}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

function Summary({ quote, breakdown, dueNow, dueLabel, method, holdMinutes }: { quote: Quote; breakdown: Quote['breakdown']; dueNow: number; dueLabel: string; method: PaymentMethod; holdMinutes: number }) {
  const [open, setOpen] = useState(false);
  const { snapshot } = quote;
  const name = quote.kind === 'transfer' ? snapshot.name : quote.title;
  // Chỉ hiện hạng / gói khi các dòng mô tả bên dưới chưa nhắc tới
  const option = snapshot.option.split(' · ').every((x) => quote.details.some((d) => d.includes(x))) ? '' : snapshot.option;
  const body = (
    <>
      <SummaryPhoto src={snapshot.image} alt={snapshot.name} />
      <div className="p-5 sm:p-7">
        <SummaryHead title={name} option={option} address={snapshot.address} />
        <ul className="mt-4 space-y-1 text-[16px] text-ink">
          {quote.details.map((d, i) => (
            <li key={d} className={i === 0 ? 'font-bold text-navy' : undefined}>
              {tidy(d)}
            </li>
          ))}
        </ul>
        <div className="mt-5 border-t border-line pt-5">
          <PriceTable breakdown={breakdown} />
        </div>
        {method !== 'pay_later' && (
          <p className="mt-5 flex items-baseline justify-between gap-4 text-[16px] font-bold text-teal">
            {dueLabel}
            <span className="text-[19px] tabular-nums">{formatVND(dueNow)}</span>
          </p>
        )}
        <ul className="mt-4 space-y-2 text-[15px]">
          <li className={cn('flex gap-2.5', quote.freeCancelUntil ? 'text-success' : 'text-muted')}>
            <ShieldCheck className="mt-0.5 size-[18px] shrink-0" aria-hidden />
            {quote.freeCancelUntil ? `Huỷ miễn phí đến hết ngày ${formatDate(quote.freeCancelUntil)}` : 'Không hoàn tiền khi huỷ theo chính sách của gói này'}
          </li>
          {method !== 'pay_later' && (
            <li className="flex gap-2.5 text-muted">
              <Clock className="mt-0.5 size-[18px] shrink-0" aria-hidden />
              Chỗ được giữ {holdMinutes} phút sau khi tạo đơn để bạn thanh toán
            </li>
          )}
        </ul>
      </div>
    </>
  );
  return (
    <aside aria-label="Tóm tắt đơn" className="book-aside min-w-0 max-lg:mt-5 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-8 lg:self-start">
      <div className="book-card lg:hidden">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center gap-3.5 p-3 text-left">
          <Img src={snapshot.image} alt="" sizes="160px" className="size-[62px] shrink-0 rounded-[12px]" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[16px] font-bold text-navy">{name}</span>
            <span className="block truncate text-[15px] text-muted">{tidy(quote.details[0] ?? '')}</span>
            <span className="block text-[15px] font-semibold text-teal">{open ? 'Ẩn chi tiết' : 'Xem chi tiết đơn'}</span>
          </span>
          <ChevronDown className={cn('mr-1 size-5 shrink-0 text-teal transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
        {open && body}
      </div>
      <div className="book-card max-lg:hidden">{body}</div>
    </aside>
  );
}
