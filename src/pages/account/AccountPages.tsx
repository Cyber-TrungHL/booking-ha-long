import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, ArrowRight, Bell, Heart, LayoutDashboard, LogOut, ReceiptText, Star, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/database/db';
import { useLive, useNotifications } from '@/hooks/useData';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { Badge, EmptyState, Tabs } from '@/components/ui/primitives';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { FormError } from '@/features/account/AuthShell';
import { PasswordInput } from '@/features/account/PasswordInput';
import { BIG_FORM } from '@/features/account/bigForm';
import { BookingRow } from '@/features/booking/BookingRow';
import { OrderDetail } from '@/features/booking/OrderDetail';
import { NextStep, TripPanel } from '@/features/booking/TripPanel';
import { PAYMENT_STATE, SUPPLIER_STATE, bookingDates, commas, useBookingView } from '@/features/booking/shared';
import { MoreLink } from '@/features/home/parts';
import { MotionButton } from '@/features/scene/PageHero';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { deriveBookingView } from '@/services/bookingResultService';
import { changePassword, passwordIssues, updateProfile } from '@/services/authService';
import { markNotificationsRead } from '@/services/core';
import { useAuthStore } from '@/stores/authStore';
import { TRAVELER_TYPE_LABEL } from '@/constants/labels';
import type { Booking, Payment } from '@/types/models';
import { diffDays, formatDate, formatDateTime, todayISO } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';
import '@/styles/account.css';

const NAV = [
  { to: '/tai-khoan', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/tai-khoan/don-hang', label: 'Đơn của tôi', icon: ReceiptText },
  { to: '/yeu-thich', label: 'Yêu thích', icon: Heart },
  { to: '/tai-khoan/danh-gia', label: 'Đánh giá', icon: Star },
  { to: '/tai-khoan/thong-bao', label: 'Thông báo', icon: Bell },
  { to: '/tai-khoan/ho-so', label: 'Hồ sơ & bảo mật', icon: UserRound },
];

const SECTION = 'font-serif text-[26px] font-medium leading-tight text-navy lg:text-[32px]';

function useMyBookings() {
  const user = useAuthStore((s) => s.user);
  return useLive(async () => {
    if (!user) return [];
    const bookings = await db.bookings.where('userId').equals(user.id).toArray();
    const payments = await db.payments.where('bookingId').anyOf(bookings.map((b) => b.id)).toArray();
    const byB = new Map<string, Payment[]>();
    payments.forEach((p) => byB.set(p.bookingId, [...(byB.get(p.bookingId) ?? []), p]));
    return bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((b) => deriveBookingView(b, byB.get(b.id) ?? []));
  }, [user?.id]);
}

/* ---------------- Khung tài khoản (yêu cầu đăng nhập) ---------------- */
const NAV_ITEM = 'flex h-11 shrink-0 items-center gap-3 rounded-full px-4 text-[15px] font-semibold lg:h-12 lg:rounded-[12px] lg:px-3.5 lg:text-[16px]';

export function AccountLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { pathname } = useLocation();
  const unread = useNotifications('customer').filter((n) => !n.read).length;
  const nav = useRef<HTMLElement>(null);
  // Điện thoại: kéo thẻ đang mở vào giữa dải thẻ
  useEffect(() => {
    const el = nav.current;
    const on = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [pathname]);
  if (!user) return <Navigate to={`/dang-nhap?tiep=${encodeURIComponent(pathname)}`} replace />;
  return (
    <div className="container-wide pb-20 pt-5 lg:pb-28 lg:pt-12">
      <Seo title="Tài khoản" noindex />
      <div className="grid gap-7 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-12 xl:gap-16">
        <aside className="min-w-0 lg:sticky lg:top-28 lg:self-start">
          <div className="mb-6 flex items-center gap-3 px-3.5 max-lg:hidden">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-navy text-[17px] font-bold text-white">{user.fullName.trim().split(/\s+/).pop()?.[0] ?? 'K'}</span>
            <div className="min-w-0">
              <p className="truncate text-[16px] font-bold text-navy">{user.fullName}</p>
              <p className="truncate text-[14px] text-muted">{user.email}</p>
            </div>
          </div>
          <nav ref={nav} aria-label="Tài khoản" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:gap-1 lg:px-0">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn(NAV_ITEM, isActive ? 'bg-teal text-white lg:bg-mist lg:text-teal' : 'text-navy max-lg:bg-ivory hover:bg-ivory')}>
                <n.icon className="size-5 max-lg:hidden" aria-hidden />
                {n.label}
                {n.to === '/tai-khoan/thong-bao' && unread > 0 && (
                  <span className="grid h-6 min-w-6 place-items-center rounded-full bg-navy px-1.5 text-[13px] font-bold tabular-nums text-white lg:ml-auto">
                    {unread}
                    <span className="sr-only"> chưa đọc</span>
                  </span>
                )}
              </NavLink>
            ))}
            <button type="button" onClick={() => (logout(), toast('Đã đăng xuất'))} className={cn(NAV_ITEM, 'text-muted hover:bg-ivory hover:text-danger')}>
              <LogOut className="size-5 max-lg:hidden" aria-hidden />
              Đăng xuất
            </button>
          </nav>
        </aside>
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tổng quan ---------------- */
export function AccountOverview() {
  const user = useAuthStore((s) => s.user)!;
  const views = useMyBookings();
  const notes = useNotifications('customer').slice(0, 4);
  if (!views) return <PageSkeleton />;
  const today = todayISO();
  const upcoming = views.filter((v) => ['Pending', 'Confirmed', 'CheckedIn'].includes(v.booking.status) && v.booking.endDate >= today).sort((a, b) => a.booking.startDate.localeCompare(b.booking.startDate));
  const toPay = views.filter((v) => v.canPay);
  const toReview = views.filter((v) => ['CheckedOut', 'Completed'].includes(v.booking.status) && !v.booking.reviewed);
  const next = upcoming[0];
  const days = next ? diffDays(today, next.booking.startDate) : 0;
  return (
    <div className="space-y-12 lg:space-y-16">
      <div>
        <h1 className="text-h1">Xin chào, {user.fullName}</h1>
        <p className="mt-2 text-[16px] text-muted lg:text-[17px]">Quản lý chuyến đi, thanh toán và đánh giá của bạn.</p>

        <div className="mt-6 lg:mt-8">
          {next ? (
            <TripPanel
              view={next}
              dock={
                <NextStep view={next}>
                  {next.canPay && (
                    <Button asChild variant="cta" className="trip-main">
                      <Link to={`/thanh-toan/${next.booking.code}`}>Thanh toán {formatVND(next.nextAmount)}</Link>
                    </Button>
                  )}
                  <Button asChild variant={next.canPay ? 'secondary' : 'primary'}>
                    <Link to={`/tai-khoan/don-hang/${next.booking.id}`}>
                      Xem chi tiết đơn <ArrowRight aria-hidden />
                    </Link>
                  </Button>
                </NextStep>
              }
            >
              <p className="text-[16px] font-semibold text-white lg:text-[17px]">{days > 0 ? `Chuyến đi sắp tới, còn ${days} ngày` : days === 0 ? 'Chuyến đi bắt đầu hôm nay' : 'Chuyến đi đang diễn ra'}</p>
              <h2 className="trip-title mt-2">{next.booking.serviceSnapshot.name}</h2>
              <p className="mt-2 text-[16px] text-white/90 lg:text-[17px]">
                {next.booking.serviceSnapshot.option}, <span className="whitespace-nowrap">{bookingDates(next.booking)}</span>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Badge tone={SUPPLIER_STATE[next.supplier].tone} className="py-1 text-[14px]">
                  {SUPPLIER_STATE[next.supplier].label}
                </Badge>
                <Badge tone={PAYMENT_STATE[next.payment].tone} className="py-1 text-[14px]">
                  {PAYMENT_STATE[next.payment].label}
                </Badge>
              </div>
            </TripPanel>
          ) : (
            <div className="trip-photo">
              <ReliefPhoto src="cruise-lineup" priority sizes="(min-width: 1024px) 1100px, 100vw" />
              <div className="trip-veil" aria-hidden />
              <MotionButton className="trip-motion" />
              <div className="trip-text !pb-9">
                <h2 className="trip-title">Chưa có chuyến đi sắp tới</h2>
                <p className="mt-2 max-w-[34em] text-[16px] text-white/90 lg:text-[17px]">Bắt đầu với một du thuyền ngủ đêm trên vịnh hoặc một kỳ nghỉ ở Bãi Cháy.</p>
                <Button asChild variant="cta" size="lg" className="mt-6">
                  <Link to="/du-thuyen">Khám phá du thuyền</Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ul className="grid grid-cols-3 divide-x divide-line">
        {[
          { n: upcoming.length, l: 'Chuyến sắp tới', to: '/tai-khoan/don-hang' },
          { n: toPay.length, l: 'Đơn cần thanh toán', to: '/tai-khoan/don-hang?loc=can-thanh-toan' },
          { n: toReview.length, l: 'Chờ đánh giá', to: '/tai-khoan/danh-gia' },
        ].map((x) => (
          <li key={x.l} className="px-3 first:pl-0 last:pr-0 sm:px-8">
            <Link to={x.to} className="group block py-1">
              <span className="block font-serif text-[34px] font-medium leading-none tabular-nums text-navy group-hover:text-teal lg:text-[44px]">{x.n}</span>
              <span className="mt-2 block text-[15px] leading-snug text-muted group-hover:text-teal lg:text-[16px]">{x.l}</span>
            </Link>
          </li>
        ))}
      </ul>

      {toPay.length > 0 && (
        <section aria-labelledby="pay-title">
          <h2 id="pay-title" className={SECTION}>
            Cần thanh toán
          </h2>
          <ul className="mt-2 divide-y divide-line">
            {toPay.map((v) => (
              <BookingRow key={v.booking.id} v={v} />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="note-title">
        <div className="flex items-end justify-between gap-4">
          <h2 id="note-title" className={SECTION}>
            Thông báo mới
          </h2>
          <MoreLink to="/tai-khoan/thong-bao" label="Xem tất cả" />
        </div>
        {notes.length ? (
          <ul className="mt-2 divide-y divide-line">
            {notes.map((n) => (
              <li key={n.id} className="py-4">
                <p className={cn('text-[16px]', n.read ? 'text-ink' : 'font-bold text-navy')}>{n.title}</p>
                <p className="text-[15px] text-muted">
                  {commas(n.message)}, {formatDateTime(n.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[16px] text-muted">Chưa có thông báo.</p>
        )}
      </section>
    </div>
  );
}

/* ---------------- Đơn của tôi ---------------- */
type OrderTab = 'sap-toi' | 'can-thanh-toan' | 'hoan-thanh' | 'da-huy' | 'tat-ca';
export function AccountOrders() {
  const views = useMyBookings();
  const { search } = useLocation();
  const [tab, setTab] = useState<OrderTab>(() => (new URLSearchParams(search).get('loc') as OrderTab) || 'sap-toi');
  const today = todayISO();
  const groups = useMemo(() => {
    const all = views ?? [];
    return {
      'sap-toi': all.filter((v) => ['Pending', 'Confirmed', 'CheckedIn'].includes(v.booking.status) && v.booking.endDate >= today),
      'can-thanh-toan': all.filter((v) => v.canPay),
      'hoan-thanh': all.filter((v) => ['CheckedOut', 'Completed'].includes(v.booking.status)),
      'da-huy': all.filter((v) => ['Cancelled', 'Rejected', 'NoShow'].includes(v.booking.status)),
      'tat-ca': all,
    } satisfies Record<OrderTab, typeof all>;
  }, [views, today]);
  if (!views) return <PageSkeleton />;
  const labels: Record<OrderTab, string> = { 'sap-toi': 'Sắp tới', 'can-thanh-toan': 'Cần thanh toán', 'hoan-thanh': 'Đã hoàn thành', 'da-huy': 'Đã huỷ', 'tat-ca': 'Tất cả' };
  const list = groups[tab];
  return (
    <div>
      <h1 className="text-h1">Đơn của tôi</h1>
      <Tabs ariaLabel="Lọc đơn" className="mt-5 lg:mt-7 [&_button]:text-[15px] [&_button]:font-semibold lg:[&_button]:text-[16px]" items={(Object.keys(labels) as OrderTab[]).map((k) => ({ value: k, label: `${labels[k]} (${groups[k].length})` }))} value={tab} onChange={setTab} />
      {list.length ? (
        <ul className="divide-y divide-line">
          {list.map((v) => (
            <BookingRow key={v.booking.id} v={v} />
          ))}
        </ul>
      ) : (
        <EmptyState
          className="mt-6"
          title="Không có đơn trong mục này"
          description="Đơn đặt bằng tài khoản này sẽ xuất hiện ở đây. Đơn đặt khi chưa đăng nhập có thể xem tại trang tra cứu."
          action={
            <Button asChild variant="outline">
              <Link to="/tra-cuu-don-hang">Tra cứu đơn khác</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}

export function AccountOrderDetail() {
  const { id = '' } = useParams();
  const user = useAuthStore((s) => s.user)!;
  const booking = useLive(() => db.bookings.get(id), [id]) as Booking | undefined | null;
  const view = useBookingView(booking?.code ?? '__none__');
  if (booking === undefined || (booking && view === undefined)) return <PageSkeleton />;
  if (!booking || booking.userId !== user.id || !view) return <EmptyState title="Không tìm thấy đơn" description="Đơn không tồn tại hoặc không thuộc tài khoản của bạn." action={<Button asChild variant="outline"><Link to="/tai-khoan/don-hang">Về danh sách đơn</Link></Button>} />;
  return (
    <div>
      <Link to="/tai-khoan/don-hang" className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-teal hover:underline">
        <ArrowLeft className="size-4" aria-hidden />
        Đơn của tôi
      </Link>
      <OrderDetail view={view} mode="account" />
    </div>
  );
}

/* ---------------- Đánh giá ---------------- */
export function AccountReviews() {
  const user = useAuthStore((s) => s.user)!;
  const views = useMyBookings();
  const reviews = useLive(() => db.reviews.where('userId').equals(user.id).reverse().sortBy('createdAt'), [user.id]);
  if (!views || !reviews) return <PageSkeleton />;
  const pending = views.filter((v) => ['CheckedOut', 'Completed'].includes(v.booking.status) && !v.booking.reviewed);
  const trips = new Map(views.map((v) => [v.booking.id, v.booking.serviceSnapshot]));
  return (
    <div className="space-y-12 lg:space-y-16">
      <div>
        <h1 className="text-h1">Đánh giá</h1>
        <section className="mt-7 lg:mt-9" aria-labelledby="wait-title">
          <h2 id="wait-title" className={SECTION}>
            Chờ bạn đánh giá
          </h2>
          {pending.length ? (
            <ul className="mt-2 divide-y divide-line">
              {pending.map((v) => (
                <BookingRow key={v.booking.id} v={v} />
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[16px] text-muted">Không có chuyến đi nào đang chờ đánh giá.</p>
          )}
        </section>
      </div>
      <section aria-labelledby="done-title">
        <h2 id="done-title" className={SECTION}>
          Đánh giá đã viết
        </h2>
        {reviews.length ? (
          <ul className="mt-2 divide-y divide-line">
            {reviews.map((r) => {
              const trip = r.bookingId ? trips.get(r.bookingId) : undefined;
              return (
                <li key={r.id} className="flex gap-4 py-6 sm:gap-7">
                  {trip && <Img src={trip.image} alt="" sizes="160px" className="aspect-square w-20 shrink-0 self-start rounded-[14px] sm:aspect-[3/2] sm:w-40" />}
                  <div className="min-w-0">
                    {trip && <p className="text-[15px] text-muted">{trip.name}</p>}
                    <p className="text-[18px] font-bold leading-snug text-navy">{r.title}</p>
                    <div className="mt-1.5 flex gap-0.5" role="img" aria-label={`${r.rating} trên 5 sao`}>
                      {[1, 2, 3, 4, 5].map((i) => (
                        <Star key={i} className={cn('size-[18px]', i <= r.rating ? 'fill-gold text-gold' : 'text-line-strong')} aria-hidden />
                      ))}
                    </div>
                    <p className="mt-2.5 max-w-[44em] text-[16px] text-ink">{r.content}</p>
                    <p className="mt-2 text-[14.5px] text-muted">
                      {TRAVELER_TYPE_LABEL[r.travelerType]}, {formatDate(r.stayDate)}. {r.status === 'published' ? 'Đang hiển thị' : 'Đang ẩn'}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-[16px] text-muted">Bạn chưa viết đánh giá nào.</p>
        )}
      </section>
    </div>
  );
}

/* ---------------- Thông báo ---------------- */
export function AccountNotifications() {
  const list = useNotifications('customer');
  const unread = list.filter((n) => !n.read);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-h1">Thông báo</h1>
        {unread.length > 0 && (
          <Button variant="outline" onClick={() => markNotificationsRead(unread.map((n) => n.id))}>
            Đánh dấu đã đọc tất cả
          </Button>
        )}
      </div>
      {list.length ? (
        <ul className="mt-5 divide-y divide-line lg:mt-7">
          {list.map((n) => (
            <li key={n.id} className="flex gap-4 py-5">
              <span className={cn('mt-2 size-2.5 shrink-0 rounded-full', n.read ? 'bg-line-strong' : 'bg-teal')} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className={cn('text-[16px]', n.read ? 'text-ink' : 'font-bold text-navy')}>
                  {n.title}
                  {!n.read && <span className="sr-only"> (chưa đọc)</span>}
                </p>
                <p className="text-[15px] text-muted">{commas(n.message)}</p>
                <p className="mt-0.5 text-[14px] tabular-nums text-muted">{formatDateTime(n.createdAt)}</p>
              </div>
              {n.link && (
                <Link to={n.link} onClick={() => !n.read && markNotificationsRead([n.id])} aria-label={`Xem: ${n.title}`} className="inline-flex min-h-11 min-w-11 items-center justify-center self-center text-[15px] font-semibold text-teal hover:underline">
                  Xem
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState className="mt-6" title="Chưa có thông báo" description="Thông báo về đơn, thanh toán và voucher sẽ xuất hiện ở đây." />
      )}
    </div>
  );
}

/* ---------------- Hồ sơ & bảo mật ---------------- */
const phoneOk = (v: string) => /^(\+?84|0)\d{9,10}$/.test(v.replace(/[\s.-]/g, ''));
const profileSchema = z.object({ fullName: z.string().trim().min(2, 'Nhập họ tên'), phone: z.string().trim().refine(phoneOk, 'Số điện thoại chưa đúng'), nationality: z.string().optional(), birthday: z.string().optional() });

/** Tên nhóm bên trái, các ô nhập bên phải */
const PANEL = cn('grid gap-6 xl:grid-cols-[260px_minmax(0,1fr)] xl:gap-12', BIG_FORM);

export function AccountProfile() {
  const user = useAuthStore((s) => s.user)!;
  const setUser = useAuthStore((s) => s.setUser);
  const full = useLive(() => db.users.get(user.id), [user.id]);
  if (!full) return <PageSkeleton />;
  return (
    <div>
      <h1 className="text-h1">Hồ sơ & bảo mật</h1>
      <ProfileForm defaults={{ fullName: full.fullName, phone: full.phone, nationality: full.nationality ?? 'Việt Nam', birthday: full.birthday ?? '' }} email={full.email} onSaved={setUser} userId={user.id} />
      <PasswordForm userId={user.id} />
    </div>
  );
}

function ProfileForm({ defaults, email, userId, onSaved }: { defaults: z.infer<typeof profileSchema>; email: string; userId: string; onSaved: (u: Awaited<ReturnType<typeof updateProfile>>) => void }) {
  const { register, handleSubmit, formState } = useForm<z.infer<typeof profileSchema>>({ resolver: zodResolver(profileSchema), defaultValues: defaults });
  const submit = handleSubmit(async (v) => {
    try {
      onSaved(await updateProfile(userId, { fullName: v.fullName, phone: v.phone, nationality: v.nationality, birthday: v.birthday || null }));
      toast.success('Đã lưu hồ sơ');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không lưu được');
    }
  });
  return (
    <form onSubmit={submit} noValidate className={cn(PANEL, 'mt-8 lg:mt-10')}>
      <div>
        <h2 className="text-[20px] font-bold text-navy">Thông tin cá nhân</h2>
        <p className="mt-1 text-[15px] text-muted">Được điền sẵn khi bạn đặt dịch vụ.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Họ và tên" required error={formState.errors.fullName?.message}>
          {(p) => <Input {...p} {...register('fullName')} autoComplete="name" />}
        </Field>
        <Field label="Email" hint="Liên hệ hỗ trợ để đổi email đăng nhập">
          {(p) => <Input {...p} value={email} readOnly disabled />}
        </Field>
        <Field label="Số điện thoại" required error={formState.errors.phone?.message}>
          {(p) => <Input {...p} {...register('phone')} type="tel" autoComplete="tel" />}
        </Field>
        <Field label="Quốc tịch">{(p) => <Input {...p} {...register('nationality')} />}</Field>
        <Field label="Ngày sinh">{(p) => <Input {...p} {...register('birthday')} type="date" max={todayISO()} />}</Field>
        <Button type="submit" size="lg" className="sm:col-span-2 sm:justify-self-start" loading={formState.isSubmitting} disabled={formState.isSubmitting}>
          Lưu thay đổi
        </Button>
      </div>
    </form>
  );
}

function PasswordForm({ userId }: { userId: string }) {
  const [oldPw, setOld] = useState('');
  const [pw, setPw] = useState('');
  const [cf, setCf] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const issue = passwordIssues(pw);
    if (issue) return setError(issue);
    if (pw !== cf) return setError('Mật khẩu nhập lại không khớp');
    setBusy(true);
    try {
      await changePassword(userId, oldPw, pw);
      toast.success('Đã đổi mật khẩu');
      setOld('');
      setPw('');
      setCf('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đổi được mật khẩu');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className={cn(PANEL, 'mt-10 border-t border-line pt-10 lg:mt-14 lg:pt-14')}>
      <div>
        <h2 className="text-[20px] font-bold text-navy">Đổi mật khẩu</h2>
        <p className="mt-1 text-[15px] text-muted">Tối thiểu 8 ký tự, gồm chữ và số.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Mật khẩu hiện tại" className="sm:col-span-2 sm:max-w-[calc(50%-10px)]">
          {(p) => <PasswordInput {...p} value={oldPw} onChange={(e) => setOld(e.target.value)} autoComplete="current-password" />}
        </Field>
        <Field label="Mật khẩu mới">{(p) => <PasswordInput {...p} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />}</Field>
        <Field label="Nhập lại mật khẩu mới">{(p) => <PasswordInput {...p} value={cf} onChange={(e) => setCf(e.target.value)} autoComplete="new-password" />}</Field>
        {error && (
          <div className="sm:col-span-2">
            <FormError>{error}</FormError>
          </div>
        )}
        <Button type="submit" variant="secondary" size="lg" className="sm:col-span-2 sm:justify-self-start" loading={busy} disabled={busy || !oldPw || !pw}>
          Đổi mật khẩu
        </Button>
      </div>
    </form>
  );
}
