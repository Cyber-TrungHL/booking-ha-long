import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight } from 'lucide-react';
import { db } from '@/database/db';
import { useAsyncAction, useLive } from '@/hooks/useData';
import { useActor, useAuthStore } from '@/stores/authStore';
import { Badge } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { updatePartnerProfile } from '@/services/catalogService';
import { BookingManagePage, BookingsListPage } from '@/backoffice/bookings';
import { ProductEditorPage, ProductsPage } from '@/backoffice/products';
import { InventoryPage } from '@/backoffice/inventory';
import { PromotionsAdminPage } from '@/backoffice/promotions';
import { NotificationsPage, ReviewsManagePage, SettlementsPage } from '@/backoffice/modules';
import { KeyValues, PageHeader, Panel } from '@/backoffice/ui';
import { arrivalDay, ArrivalRow } from '@/backoffice/arrivals';
import { MotionButton } from '@/features/scene/PageHero';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { PARTNER_STATUS_LABEL, VERTICAL_LABEL } from '@/constants/labels';
import { addDays, eachDay, formatDate, formatDateTime, todayISO, weekdayShort } from '@/utils/date';
import { formatPercent, formatVND } from '@/utils/format';
import { usePartner } from './PartnerLayout';
import '@/styles/office-product.css';

const usePid = () => useAuthStore((s) => s.user?.partnerId ?? '');

export function PartnerBookings() {
  return <BookingsListPage scope={{ kind: 'partner', partnerId: usePid() }} />;
}
export function PartnerBookingDetail() {
  return <BookingManagePage scope={{ kind: 'partner', partnerId: usePid() }} />;
}
export function PartnerReviews() {
  return <ReviewsManagePage scope={{ kind: 'partner', partnerId: usePid() }} />;
}
export function PartnerSettlements() {
  return <SettlementsPage scope={{ kind: 'partner', partnerId: usePid() }} />;
}
export function PartnerNotifications() {
  return <NotificationsPage audience="partner" />;
}

/* ============================== TỔNG QUAN ============================== */
export function PartnerDashboard() {
  const pid = usePid();
  const partner = usePartner();
  const today = todayISO();
  const data = useLive(async () => {
    const [bookings, reviews] = await Promise.all([db.bookings.where('partnerId').equals(pid).toArray(), db.reviews.where('partnerId').equals(pid).toArray()]);
    return { bookings, reviews };
  }, [pid]);
  const [day, setDay] = useState<string | null>(null);
  // Ảnh đầu trang là dịch vụ được đặt nhiều nhất của đối tác
  const photo = useMemo(() => {
    const count = new Map<string, number>();
    for (const b of data?.bookings ?? []) count.set(b.serviceSnapshot.image, (count.get(b.serviceSnapshot.image) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] || 'bay-islands';
  }, [data]);
  if (!data || partner === null) return <PageSkeleton />;
  const month = today.slice(0, 7);
  const live = data.bookings.filter((b) => b.status !== 'Cancelled' && b.status !== 'Rejected');
  const monthGross = live.filter((b) => b.startDate.slice(0, 7) === month).reduce((s, b) => s + b.price.total, 0);
  const pending = data.bookings.filter((b) => b.status === 'Pending');
  const week = addDays(today, 7);
  const arriving = live.filter((b) => (b.status === 'Confirmed' || b.status === 'Pending') && b.startDate >= today && b.startDate <= week).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const avg = data.reviews.length ? data.reviews.reduce((s, r) => s + r.rating, 0) / data.reviews.length : 0;
  return (
    <>
      <section className="office-photo" aria-labelledby="office-hello">
        <ReliefPhoto src={photo} priority sizes="(min-width: 1024px) 1200px, 100vw" />
        <div className="office-photo-veil" aria-hidden />
        <MotionButton className="office-motion" />
        <div className="office-photo-text">
          <p className="mb-2 text-[15.5px] text-white/85">{partner?.businessName}</p>
          <h1 id="office-hello" className="office-title">
            <span className="max-sm:block">Xin chào,</span> {partner?.contactName}
          </h1>
          <p className="mt-2.5 max-w-[56ch] text-[16px] text-white/90">
            {arriving.length ? `${arriving.length} lượt khách đến trong 7 ngày tới, tính từ hôm nay ${formatDate(today)}.` : `Hôm nay ${formatDate(today)}. Chưa có khách đến trong 7 ngày tới.`}
          </p>
        </div>
      </section>
      <ul className="dock office-dock office-dock-row">
        {[
          { label: 'đơn chờ xác nhận', value: pending.length, to: '/doi-tac/don-hang?loc=pending' },
          { label: 'lượt khách sắp đến', value: arriving.length, to: '/doi-tac/don-hang?loc=upcoming' },
          { label: 'giá trị đặt tháng này', value: formatVND(monthGross), to: '/doi-tac/don-hang?loc=all' },
          { label: `điểm từ ${data.reviews.length} đánh giá`, value: avg ? avg.toFixed(1).replace('.', ',') : '—', to: '/doi-tac/danh-gia' },
        ].map((f) => (
          <li key={f.to} className="contents">
            <Link to={f.to} className="office-dock-item">
              <span className="office-num block truncate">{f.value}</span>
              <span className="mt-0.5 block text-[14.5px] text-muted">{f.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Panel title="Lịch khách đến" actions={<Link to="/doi-tac/don-hang?loc=upcoming" className="inline-flex min-h-10 items-center text-[14.5px] font-bold text-teal hover:underline">Tất cả</Link>}>
          <div className="office-week" role="group" aria-label="Chọn ngày">
            {eachDay(today, week).map((d) => {
              const n = arriving.filter((b) => b.startDate === d).length;
              return (
                <button key={d} type="button" className="office-day" data-has={n > 0} disabled={!n} aria-pressed={day === d} aria-label={`${arrivalDay(d, today)}: ${n ? `${n} lượt khách` : 'chưa có khách'}`} onClick={() => setDay(day === d ? null : d)}>
                  <span className="text-[13.5px] opacity-80">{d === today ? 'Hôm nay' : weekdayShort(d)}</span>
                  <span className="text-[20px] font-extrabold leading-tight tabular">{Number(d.slice(8))}</span>
                  <span className="text-[13.5px]">{n ? `${n} lượt` : 'Trống'}</span>
                </button>
              );
            })}
          </div>
          {arriving.length === 0 ? (
            <p className="pt-4 text-[15px] text-muted">Khi có đơn mới, khách sắp đến sẽ hiện ở đây.</p>
          ) : (
            <ul className="-mx-2.5 mt-3">
              {arriving
                .filter((b) => !day || b.startDate === day)
                .map((b) => (
                  <li key={b.id}>
                    <ArrivalRow b={b} to={`/doi-tac/don-hang/${b.code}`} today={today} lead="guest" />
                  </li>
                ))}
            </ul>
          )}
        </Panel>
        <Panel title="Hợp tác">
          {partner ? (
            <KeyValues
              className="sm:grid-cols-1"
              rows={[
                { label: 'Trạng thái hồ sơ', value: <Badge tone={partner.status === 'approved' ? 'success' : partner.status === 'pending' ? 'warning' : 'danger'}>{PARTNER_STATUS_LABEL[partner.status]}</Badge> },
                { label: 'Nhóm dịch vụ', value: partner.verticals.map((v) => VERTICAL_LABEL[v]).join(', ') },
                { label: 'Hoa hồng nền tảng', value: formatPercent(partner.commissionRate) },
              ]}
            />
          ) : (
            <p className="text-[14px] text-muted">Tài khoản chưa gắn hồ sơ đối tác.</p>
          )}
          <Link to="/doi-tac/ho-so" className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-[14.5px] font-bold text-teal hover:underline">
            Cập nhật hồ sơ <ArrowRight className="size-4" />
          </Link>
        </Panel>
      </div>
    </>
  );
}

/* ============================== SẢN PHẨM ============================== */
export function PartnerProducts() {
  return <ProductsPage scope={{ kind: 'partner', partnerId: usePid() }} />;
}
export function PartnerProductEditor() {
  return <ProductEditorPage scope={{ kind: 'partner', partnerId: usePid() }} />;
}
export function PartnerInventory() {
  return <InventoryPage scope={{ kind: 'partner', partnerId: usePid() }} />;
}
export function PartnerCoupons() {
  return <PromotionsAdminPage scope={{ kind: 'partner', partnerId: usePid() }} />;
}

/* ============================== HỒ SƠ ============================== */
const profileSchema = z.object({
  businessName: z.string().trim().min(2, 'Nhập tên cơ sở'),
  contactName: z.string().trim().min(2, 'Nhập người liên hệ'),
  phone: z.string().trim().refine((v) => v.replace(/\D/g, '').length >= 9, 'Số điện thoại chưa đúng'),
  address: z.string().trim().min(5, 'Nhập địa chỉ'),
  taxCode: z.string().trim().regex(/^(\d{10}(-\d{3})?)?$/, 'Mã số thuế gồm 10 hoặc 13 số'),
  bankInfoMasked: z.string().trim().max(120),
  description: z.string().trim().max(1000, 'Tối đa 1.000 ký tự'),
});

export function PartnerProfile() {
  const partner = usePartner();
  if (partner === null) return <PageSkeleton />;
  if (!partner) return <PageHeader title="Chưa có hồ sơ đối tác" />;
  return <ProfileForm key={partner.updatedAt} partner={partner} />;
}

function ProfileForm({ partner }: { partner: NonNullable<ReturnType<typeof usePartner>> }) {
  const actor = useActor();
  const { run, pending } = useAsyncAction();
  const { register, handleSubmit, formState } = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { businessName: partner.businessName, contactName: partner.contactName, phone: partner.phone, address: partner.address, taxCode: partner.taxCode, bankInfoMasked: partner.bankInfoMasked === '—' ? '' : partner.bankInfoMasked, description: partner.description },
  });
  const e = formState.errors;
  return (
    <>
      <PageHeader title="Hồ sơ cơ sở" description="Thông tin dùng để liên hệ, xuất đối soát và hiển thị cho khách khi cần." />
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <form onSubmit={handleSubmit((v) => run(() => updatePartnerProfile(partner.id, v, actor), 'Đã lưu hồ sơ'))} noValidate className="min-w-0">
          <Panel title="Cơ sở và liên hệ">
            <div className="prod-grid">
              <Field label="Tên cơ sở / doanh nghiệp" required error={e.businessName?.message} className="prod-wide">
                {(p) => <Input {...p} {...register('businessName')} />}
              </Field>
              <Field label="Người liên hệ" required error={e.contactName?.message} className="max-sm:col-span-2">
                {(p) => <Input {...p} {...register('contactName')} autoComplete="name" />}
              </Field>
              <Field label="Số điện thoại" required error={e.phone?.message} className="max-sm:col-span-2">
                {(p) => <Input {...p} {...register('phone')} type="tel" autoComplete="tel" />}
              </Field>
              <Field label="Địa chỉ" required error={e.address?.message} className="prod-wide">
                {(p) => <Input {...p} {...register('address')} />}
              </Field>
              <Field label="Giới thiệu" error={e.description?.message} className="prod-wide">
                {(p) => <Textarea {...p} {...register('description')} rows={3} className="office-grow" />}
              </Field>
            </div>
            <h3 className="prod-sub">Đối soát</h3>
            <div className="prod-grid">
              <Field label="Tài khoản nhận đối soát" hint="VD: Vietcombank · 0123 *** 789 · CONG TY ABC. Chỉ quản trị viên tài chính nhìn thấy." error={e.bankInfoMasked?.message} className="max-sm:col-span-2">
                {(p) => <Input {...p} {...register('bankInfoMasked')} />}
              </Field>
              <Field label="Mã số thuế" hint="10 hoặc 13 số" error={e.taxCode?.message} className="max-sm:col-span-2">
                {(p) => <Input {...p} {...register('taxCode')} inputMode="numeric" />}
              </Field>
            </div>
          </Panel>
          <div className="prod-bar prod-bar-plain">
            <div className="prod-bar-box">
              <p className="prod-bar-note" role="status">
                {formState.isDirty ? <span className="font-bold text-navy">Có thay đổi chưa lưu</span> : <span className="text-muted">Cập nhật {formatDateTime(partner.updatedAt)}</span>}
              </p>
              <Button type="submit" variant="cta" loading={pending}>
                Lưu hồ sơ
              </Button>
            </div>
          </div>
        </form>
        <Panel title="Tài khoản" actions={<Badge tone={partner.status === 'approved' ? 'success' : partner.status === 'pending' ? 'warning' : 'danger'}>{PARTNER_STATUS_LABEL[partner.status]}</Badge>}>
          <KeyValues
            className="xl:grid-cols-1"
            rows={[
              { label: 'Email đăng nhập', value: partner.email },
              { label: 'Nhóm dịch vụ', value: partner.verticals.map((v) => VERTICAL_LABEL[v]).join(', ') },
              { label: 'Hoa hồng', value: `${formatPercent(partner.commissionRate)} giá trị đơn hoàn thành` },
            ]}
          />
          <p className="mt-5 border-t border-line pt-4 text-[14.5px] text-muted">Đổi mật khẩu tại trang tài khoản cá nhân. Đổi hoa hồng hoặc nhóm dịch vụ cần liên hệ Booking Hạ Long.</p>
        </Panel>
      </div>
    </>
  );
}
