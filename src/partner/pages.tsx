import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, CalendarCheck, ClipboardList, Coins, Star } from 'lucide-react';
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
import { KeyValues, PageHeader, Panel, StatCard } from '@/backoffice/ui';
import { BOOKING_STATUS_LABEL, BOOKING_STATUS_TONE, PARTNER_STATUS_LABEL, VERTICAL_LABEL } from '@/constants/labels';
import { addDays, formatDate, todayISO } from '@/utils/date';
import { formatPercent, formatVND } from '@/utils/format';
import { usePartner } from './PartnerLayout';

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
      <PageHeader title={`Xin chào, ${partner?.contactName ?? ''}`} description={`${partner?.businessName ?? ''} · Hôm nay ${formatDate(today)}`} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={ClipboardList} tone="warning" label="Đơn chờ xác nhận" value={pending.length} to="/doi-tac/don-hang?loc=pending" hint="Xác nhận sớm để khách yên tâm" />
        <StatCard icon={CalendarCheck} label="Khách đến 7 ngày tới" value={arriving.length} to="/doi-tac/don-hang?loc=upcoming" />
        <StatCard icon={Coins} tone="gold" label="Giá trị đặt tháng này" value={formatVND(monthGross)} hint="Theo ngày sử dụng" />
        <StatCard icon={Star} tone="info" label="Điểm đánh giá" value={avg ? avg.toFixed(1).replace('.', ',') : '—'} to="/doi-tac/danh-gia" hint={`${data.reviews.length} đánh giá`} />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel title="Lịch khách đến" padded={false} actions={<Link to="/doi-tac/don-hang?loc=upcoming" className="text-[13.5px] font-medium text-teal hover:underline">Tất cả</Link>}>
          {arriving.length === 0 ? (
            <p className="p-5 text-[14px] text-muted">Chưa có khách trong 7 ngày tới.</p>
          ) : (
            <ul className="divide-y divide-line">
              {arriving.map((b) => (
                <li key={b.id}>
                  <Link to={`/doi-tac/don-hang/${b.code}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-[14px] hover:bg-admin/60 sm:px-5">
                    <span className="w-[64px] shrink-0 font-semibold tabular text-navy">{formatDate(b.startDate).slice(0, 5)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{b.guest.fullName}</span>
                      <span className="block truncate text-[12.5px] text-muted">
                        {b.code} · {b.serviceSnapshot.name}
                        {b.serviceSnapshot.option ? ` · ${b.serviceSnapshot.option}` : ''}
                      </span>
                    </span>
                    <Badge tone={BOOKING_STATUS_TONE[b.status]}>{BOOKING_STATUS_LABEL[b.status]}</Badge>
                  </Link>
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
          <Link to="/doi-tac/ho-so" className="mt-4 inline-flex items-center gap-1 text-[14px] font-semibold text-teal hover:underline">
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
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel>
          <form onSubmit={handleSubmit((v) => run(() => updatePartnerProfile(partner.id, v, actor), 'Đã lưu hồ sơ'))} noValidate className="space-y-4">
            <Field label="Tên cơ sở / doanh nghiệp" required error={e.businessName?.message}>
              {(p) => <Input {...p} {...register('businessName')} />}
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Người liên hệ" required error={e.contactName?.message}>
                {(p) => <Input {...p} {...register('contactName')} />}
              </Field>
              <Field label="Số điện thoại" required error={e.phone?.message}>
                {(p) => <Input {...p} {...register('phone')} type="tel" />}
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.6fr_1fr]">
              <Field label="Địa chỉ" required error={e.address?.message}>
                {(p) => <Input {...p} {...register('address')} />}
              </Field>
              <Field label="Mã số thuế" error={e.taxCode?.message}>
                {(p) => <Input {...p} {...register('taxCode')} inputMode="numeric" />}
              </Field>
            </div>
            <Field label="Tài khoản nhận đối soát" hint="VD: Vietcombank · 0123 *** 789 · CONG TY ABC. Chỉ quản trị viên tài chính nhìn thấy." error={e.bankInfoMasked?.message}>
              {(p) => <Input {...p} {...register('bankInfoMasked')} />}
            </Field>
            <Field label="Giới thiệu" error={e.description?.message}>
              {(p) => <Textarea {...p} {...register('description')} rows={4} />}
            </Field>
            <div className="flex justify-end">
              <Button type="submit" loading={pending}>
                Lưu hồ sơ
              </Button>
            </div>
          </form>
        </Panel>
        <Panel title="Tài khoản">
          <KeyValues
            className="sm:grid-cols-1"
            rows={[
              { label: 'Email đăng nhập', value: partner.email },
              { label: 'Trạng thái', value: PARTNER_STATUS_LABEL[partner.status] },
              { label: 'Hoa hồng', value: `${formatPercent(partner.commissionRate)} giá trị đơn hoàn thành` },
              { label: 'Nhóm dịch vụ', value: partner.verticals.map((v) => VERTICAL_LABEL[v]).join(', ') },
            ]}
          />
          <p className="mt-4 text-[13px] text-muted">Đổi mật khẩu tại trang tài khoản cá nhân. Đổi hoa hồng hoặc nhóm dịch vụ cần liên hệ Booking Hạ Long.</p>
        </Panel>
      </div>
    </>
  );
}
