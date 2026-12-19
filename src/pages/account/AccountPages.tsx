import { useMemo, useState, type FormEvent } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Bell, CalendarDays, ChevronRight, Heart, LayoutDashboard, LogOut, MessageSquareText, ReceiptText, ShieldCheck, Star, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/database/db';
import { useLive, useNotifications } from '@/hooks/useData';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { EmptyState, Tabs } from '@/components/ui/primitives';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { OrderDetail } from '@/features/booking/OrderDetail';
import { PAYMENT_STATE, SUPPLIER_STATE, useBookingView } from '@/features/booking/shared';
import { deriveBookingView } from '@/services/bookingResultService';
import { changePassword, passwordIssues, updateProfile } from '@/services/authService';
import { markNotificationsRead } from '@/services/core';
import { useAuthStore } from '@/stores/authStore';
import { TRAVELER_TYPE_LABEL } from '@/constants/labels';
import type { Booking, Payment } from '@/types/models';
import { diffDays, formatDate, formatDateTime, todayISO } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';

const NAV = [
  { to: '/tai-khoan', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/tai-khoan/don-hang', label: 'Đơn của tôi', icon: ReceiptText },
  { to: '/yeu-thich', label: 'Yêu thích', icon: Heart },
  { to: '/tai-khoan/danh-gia', label: 'Đánh giá', icon: Star },
  { to: '/tai-khoan/thong-bao', label: 'Thông báo', icon: Bell },
  { to: '/tai-khoan/ho-so', label: 'Hồ sơ & bảo mật', icon: UserRound },
];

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
export function AccountLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { pathname } = useLocation();
  const unread = useNotifications('customer').filter((n) => !n.read).length;
  if (!user) return <Navigate to={`/dang-nhap?tiep=${encodeURIComponent(pathname)}`} replace />;
  return (
    <div className="container-page pb-20 pt-6 sm:pt-10">
      <Seo title="Tài khoản" noindex />
      <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="flex items-center gap-3 rounded-card bg-ivory p-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-navy text-[16px] font-semibold text-white">{user.fullName.trim().split(/\s+/).pop()?.[0] ?? 'K'}</span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-navy">{user.fullName}</p>
              <p className="truncate text-[13px] text-muted">{user.email}</p>
            </div>
          </div>
          <nav aria-label="Tài khoản" className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-0.5 lg:px-0">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) => cn('flex h-11 shrink-0 items-center gap-3 rounded-button px-3.5 text-[14.5px] font-medium', isActive ? 'bg-mist text-teal' : 'text-navy hover:bg-ivory')}
              >
                <n.icon className="size-[18px]" aria-hidden />
                {n.label}
                {n.to === '/tai-khoan/thong-bao' && unread > 0 && <span className="ml-auto rounded-full bg-promo px-1.5 text-[11.5px] font-semibold text-white">{unread}</span>}
              </NavLink>
            ))}
            <button type="button" onClick={() => (logout(), toast('Đã đăng xuất'))} className="flex h-11 shrink-0 items-center gap-3 rounded-button px-3.5 text-[14.5px] font-medium text-muted hover:bg-ivory hover:text-danger">
              <LogOut className="size-[18px]" aria-hidden />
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

function BookingRow({ v }: { v: ReturnType<typeof deriveBookingView> }) {
  const b = v.booking;
  return (
    <li>
      <Link to={`/tai-khoan/don-hang/${b.id}`} className="group flex gap-4 rounded-card border border-line bg-white p-4 transition-shadow hover:shadow-soft">
        <Img src={b.serviceSnapshot.image} alt="" sizes="96px" className="size-20 shrink-0 rounded-[12px] sm:size-24" />
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] text-muted">
            <span className="font-semibold tabular-nums text-navy">{b.code}</span> · {b.serviceSnapshot.option}
          </p>
          <p className="mt-0.5 truncate font-semibold text-navy group-hover:text-teal">{b.serviceSnapshot.name}</p>
          <p className="text-[13.5px] text-muted">
            {formatDate(b.startDate)}
            {b.endDate !== b.startDate ? ` – ${formatDate(b.endDate)}` : ''}
            {b.time ? ` · ${b.time}` : ''}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[12px] font-semibold">
            <span className="rounded-full bg-mist px-2 py-0.5 text-teal">{SUPPLIER_STATE[v.supplier].label}</span>
            <span className="rounded-full bg-ivory px-2 py-0.5 text-navy">{PAYMENT_STATE[v.payment].label}</span>
          </div>
        </div>
        <div className="hidden shrink-0 flex-col items-end justify-between text-right sm:flex">
          <span className="font-semibold tabular-nums text-navy">{formatVND(b.price.total)}</span>
          <ChevronRight className="size-5 text-muted" aria-hidden />
        </div>
      </Link>
    </li>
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
  return (
    <div>
      <h1 className="text-h2">Xin chào, {user.fullName}</h1>
      <p className="mt-1 text-muted">Quản lý chuyến đi, thanh toán và đánh giá của bạn.</p>

      {next ? (
        <Link to={`/tai-khoan/don-hang/${next.booking.id}`} className="group relative mt-6 block overflow-hidden rounded-banner bg-navy text-white">
          <Img src={next.booking.serviceSnapshot.image} alt="" sizes="(min-width:1024px) 900px, 100vw" className="absolute inset-0 size-full opacity-50 transition-transform duration-500 group-hover:scale-[1.02]" />
          <div className="relative bg-gradient-to-r from-navy via-navy/70 to-transparent p-6 sm:p-8">
            <p className="text-[12.5px] font-medium uppercase tracking-[0.12em] text-gold">Chuyến đi sắp tới · còn {Math.max(0, diffDays(today, next.booking.startDate))} ngày</p>
            <p className="mt-2 font-serif font-medium text-[28px] leading-tight sm:text-[34px]">{next.booking.serviceSnapshot.name}</p>
            <p className="mt-1 text-white/80">
              {formatDate(next.booking.startDate)} · {next.booking.serviceSnapshot.option}
            </p>
            <p className="mt-4 inline-flex items-center gap-1.5 text-[14.5px] font-semibold">
              Xem chi tiết <ChevronRight className="size-4" aria-hidden />
            </p>
          </div>
        </Link>
      ) : (
        <div className="mt-6 rounded-banner bg-ivory p-6 sm:p-8">
          <p className="font-serif font-medium text-[26px] text-navy">Chưa có chuyến đi sắp tới</p>
          <p className="mt-1 text-muted">Bắt đầu với một du thuyền ngủ đêm trên vịnh hoặc một kỳ nghỉ ở Bãi Cháy.</p>
          <Button asChild className="mt-4">
            <Link to="/du-thuyen">Khám phá du thuyền</Link>
          </Button>
        </div>
      )}

      <ul className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { icon: CalendarDays, n: upcoming.length, l: 'Chuyến sắp tới', to: '/tai-khoan/don-hang' },
          { icon: ReceiptText, n: toPay.length, l: 'Đơn cần thanh toán', to: '/tai-khoan/don-hang?loc=can-thanh-toan' },
          { icon: MessageSquareText, n: toReview.length, l: 'Chờ đánh giá', to: '/tai-khoan/danh-gia' },
        ].map((s) => (
          <li key={s.l}>
            <Link to={s.to} className="flex items-center gap-4 rounded-card border border-line bg-white p-4 hover:border-line-strong">
              <s.icon className="size-6 text-teal" aria-hidden />
              <span>
                <span className="block text-[22px] font-bold tabular-nums text-navy">{s.n}</span>
                <span className="text-[13.5px] text-muted">{s.l}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {toPay.length > 0 && (
        <section className="mt-8">
          <h2 className="text-h3">Cần thanh toán</h2>
          <ul className="mt-4 space-y-3">
            {toPay.map((v) => (
              <BookingRow key={v.booking.id} v={v} />
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <div className="flex items-end justify-between">
          <h2 className="text-h3">Thông báo mới</h2>
          <Link to="/tai-khoan/thong-bao" className="text-[14px] font-semibold text-teal hover:underline">
            Xem tất cả
          </Link>
        </div>
        {notes.length ? (
          <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-white">
            {notes.map((n) => (
              <li key={n.id} className="px-4 py-3">
                <p className={cn('text-[14.5px]', n.read ? 'text-ink' : 'font-semibold text-navy')}>{n.title}</p>
                <p className="text-[13px] text-muted">
                  {n.message} · {formatDateTime(n.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[14.5px] text-muted">Chưa có thông báo.</p>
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
      <h1 className="text-h2">Đơn của tôi</h1>
      <Tabs ariaLabel="Lọc đơn" className="mt-5" items={(Object.keys(labels) as OrderTab[]).map((k) => ({ value: k, label: `${labels[k]} (${groups[k].length})` }))} value={tab} onChange={setTab} />
      {list.length ? (
        <ul className="mt-5 space-y-3">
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
      <Link to="/tai-khoan/don-hang" className="text-[14px] font-medium text-muted hover:text-navy">
        ← Đơn của tôi
      </Link>
      <h1 className="text-h2 mt-2">
        Đơn <span className="tabular-nums">{booking.code}</span>
      </h1>
      <div className="mt-6">
        <OrderDetail view={view} mode="account" />
      </div>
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
  return (
    <div>
      <h1 className="text-h2">Đánh giá</h1>
      <section className="mt-6">
        <h2 className="text-h3">Chờ bạn đánh giá</h2>
        {pending.length ? (
          <ul className="mt-4 space-y-3">
            {pending.map((v) => (
              <BookingRow key={v.booking.id} v={v} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[14.5px] text-muted">Không có chuyến đi nào đang chờ đánh giá.</p>
        )}
      </section>
      <section className="mt-10">
        <h2 className="text-h3">Đánh giá đã viết</h2>
        {reviews.length ? (
          <ul className="mt-4 space-y-4">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-card border border-line bg-white p-5">
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} className={cn('size-4', i <= r.rating ? 'fill-gold text-gold' : 'text-line-strong')} aria-hidden />
                  ))}
                  <span className="font-semibold text-navy">{r.title}</span>
                </div>
                <p className="mt-2 text-[14.5px] text-ink">{r.content}</p>
                <p className="mt-2 text-[12.5px] text-muted">
                  {TRAVELER_TYPE_LABEL[r.travelerType]} · {formatDate(r.stayDate)} · {r.status === 'published' ? 'Đang hiển thị' : 'Đang ẩn'}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[14.5px] text-muted">Bạn chưa viết đánh giá nào.</p>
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
        <h1 className="text-h2">Thông báo</h1>
        {unread.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => markNotificationsRead(unread.map((n) => n.id))}>
            Đánh dấu đã đọc tất cả
          </Button>
        )}
      </div>
      {list.length ? (
        <ul className="mt-6 divide-y divide-line rounded-card border border-line bg-white">
          {list.map((n) => (
            <li key={n.id} className={cn('flex gap-3 px-4 py-4', !n.read && 'bg-mist/40')}>
              <span className={cn('mt-2 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-teal')} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className={cn('text-[15px]', n.read ? 'text-ink' : 'font-semibold text-navy')}>{n.title}</p>
                <p className="text-[14px] text-muted">{n.message}</p>
                <p className="mt-1 text-[12.5px] text-subtle">{formatDateTime(n.createdAt)}</p>
              </div>
              {n.link && (
                <Link to={n.link} onClick={() => !n.read && markNotificationsRead([n.id])} className="self-center text-[14px] font-semibold text-teal hover:underline">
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

export function AccountProfile() {
  const user = useAuthStore((s) => s.user)!;
  const setUser = useAuthStore((s) => s.setUser);
  const full = useLive(() => db.users.get(user.id), [user.id]);
  if (!full) return <PageSkeleton />;
  return (
    <div className="space-y-8">
      <h1 className="text-h2">Hồ sơ & bảo mật</h1>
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
    <form onSubmit={submit} noValidate className="rounded-card border border-line bg-white p-5 sm:p-6">
      <h2 className="text-[18px] font-semibold text-navy">Thông tin cá nhân</h2>
      <p className="mt-1 text-[14px] text-muted">Được điền sẵn khi bạn đặt dịch vụ.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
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
      </div>
      <Button type="submit" className="mt-5" loading={formState.isSubmitting} disabled={formState.isSubmitting}>
        Lưu thay đổi
      </Button>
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
    <form onSubmit={submit} noValidate className="rounded-card border border-line bg-white p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-[18px] font-semibold text-navy">
        <ShieldCheck className="size-5 text-teal" aria-hidden />
        Đổi mật khẩu
      </h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Field label="Mật khẩu hiện tại">{(p) => <Input {...p} type="password" value={oldPw} onChange={(e) => setOld(e.target.value)} autoComplete="current-password" />}</Field>
        <Field label="Mật khẩu mới">{(p) => <Input {...p} type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />}</Field>
        <Field label="Nhập lại mật khẩu mới">{(p) => <Input {...p} type="password" value={cf} onChange={(e) => setCf(e.target.value)} autoComplete="new-password" />}</Field>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[14px] text-danger">
          {error}
        </p>
      )}
      <Button type="submit" variant="secondary" className="mt-5" loading={busy} disabled={busy || !oldPw || !pw}>
        Đổi mật khẩu
      </Button>
    </form>
  );
}
