import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { CalendarClock, Check, ChevronLeft, CreditCard, Download, FileText, Undo2, X } from 'lucide-react';
import { db } from '@/database/db';
import { useLive, useAsyncAction } from '@/hooks/useData';
import { useActor, useCan } from '@/stores/authStore';
import { Badge, Tabs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/overlay';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { PriceLines } from '@/features/detail/parts';
import { OrderProgress } from '@/features/booking/OrderProgress';
import { PAYMENT_STATE } from '@/features/booking/shared';
import { MotionButton } from '@/features/scene/PageHero';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { deriveBookingView, type BookingView } from '@/services/bookingResultService';
import { allowedActions, processRefund, recordPayment, resolveChange, transitionBooking, updateInternalNote } from '@/services/bookingWorkflow';
import { verifyPayment } from '@/services/bookingService';
import { BOOKING_STATUS_LABEL, BOOKING_STATUS_TONE, PAYMENT_METHOD_LABEL, SERVICE_KIND_LABEL } from '@/constants/labels';
import type { Booking, BookingStatus, PaymentMethod, ServiceKind } from '@/types/models';
import { formatDate, formatDateTime, todayISO } from '@/utils/date';
import { formatVND } from '@/utils/format';
import { ConfirmDialog, DataTable, FilterSelect, KeyValues, PageHeader, Panel, Thumb } from './ui';
import '@/styles/account.css';

type Scope = { kind: 'admin' } | { kind: 'partner'; partnerId: string };
const base = (s: Scope) => (s.kind === 'admin' ? '/quan-tri/don-hang' : '/doi-tac/don-hang');

type Bucket = 'all' | 'pending' | 'upcoming' | 'inuse' | 'done' | 'closed' | 'attention';
const BUCKETS: { value: Bucket; label: string }[] = [
  { value: 'attention', label: 'Cần xử lý' },
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'upcoming', label: 'Sắp diễn ra' },
  { value: 'inuse', label: 'Đang sử dụng' },
  { value: 'done', label: 'Hoàn thành' },
  { value: 'closed', label: 'Huỷ / từ chối' },
  { value: 'all', label: 'Tất cả' },
];

interface Row {
  b: Booking;
  view: BookingView;
}

function inBucket(r: Row, bucket: Bucket, today: string): boolean {
  const s = r.b.status;
  switch (bucket) {
    case 'pending':
      return s === 'Pending';
    case 'upcoming':
      return s === 'Confirmed' && r.b.startDate >= today;
    case 'inuse':
      return s === 'CheckedIn' || (s === 'Confirmed' && r.b.startDate < today);
    case 'done':
      return s === 'Completed' || s === 'CheckedOut';
    case 'closed':
      return s === 'Cancelled' || s === 'Rejected' || s === 'NoShow';
    case 'attention':
      return s === 'Pending' || r.view.payment === 'verifying' || r.b.changeRequest?.status === 'pending' || r.b.paymentStatus === 'RefundPending';
    default:
      return true;
  }
}

export function useScopedBookings(scope: Scope) {
  const pid = scope.kind === 'partner' ? scope.partnerId : null;
  return useLive(async () => {
    const [bookings, payments] = await Promise.all([pid ? db.bookings.where('partnerId').equals(pid).toArray() : db.bookings.toArray(), db.payments.toArray()]);
    const byBooking = new Map<string, typeof payments>();
    for (const p of payments) byBooking.set(p.bookingId, [...(byBooking.get(p.bookingId) ?? []), p]);
    return bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((b) => ({ b, view: deriveBookingView(b, byBooking.get(b.id) ?? []) }));
  }, [pid]);
}

function StatusBadges({ b }: { b: Booking }) {
  return (
    <span className="flex flex-col items-start gap-1 max-md:contents">
      <Badge tone={BOOKING_STATUS_TONE[b.status]}>{BOOKING_STATUS_LABEL[b.status]}</Badge>
      {b.changeRequest?.status === 'pending' && <Badge tone="warning">Xin đổi lịch</Badge>}
    </span>
  );
}

/* ============================== DANH SÁCH ĐƠN ============================== */
export function BookingsListPage({ scope }: { scope: Scope }) {
  const rows = useScopedBookings(scope);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const bucket = (params.get('loc') as Bucket) || 'attention';
  const kind = (params.get('loai') as ServiceKind | 'all') || 'all';
  const today = todayISO();
  const filtered = useMemo(() => (rows ?? []).filter((r) => inBucket(r, bucket, today) && (kind === 'all' || r.b.kind === kind)), [rows, bucket, kind, today]);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    next.set(k, v);
    setParams(next, { replace: true });
  };
  const columns = useMemo<ColumnDef<Row, unknown>[]>(
    () => [
      {
        id: 'service',
        header: 'Dịch vụ',
        accessorFn: (r) => r.b.serviceSnapshot.name,
        cell: ({ row: { original: r } }) => (
          <div className="flex items-center gap-4">
            <Thumb src={r.b.serviceSnapshot.image} />
            <div className="min-w-0 max-w-[250px]">
              <p className="line-clamp-2 text-[15px] font-bold leading-snug text-navy">{r.b.serviceSnapshot.name}</p>
              <p className="mt-0.5 truncate text-[14px] text-muted">
                {SERVICE_KIND_LABEL[r.b.kind]}
                {r.b.serviceSnapshot.option ? ` · ${r.b.serviceSnapshot.option}` : ''}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: 'code',
        header: 'Mã đơn',
        accessorFn: (r) => r.b.code,
        cell: ({ row: { original: r } }) => (
          <div className="whitespace-nowrap">
            <Link to={`${base(scope)}/${r.b.code}`} onClick={(e) => e.stopPropagation()} className="font-bold text-teal hover:underline">
              {r.b.code}
            </Link>
            <p className="text-[13.5px] text-muted">{formatDateTime(r.b.createdAt)}</p>
          </div>
        ),
      },
      {
        id: 'guest',
        header: 'Khách',
        accessorFn: (r) => r.b.guest.fullName,
        cell: ({ row: { original: r } }) => (
          <div>
            <p className="font-semibold">{r.b.guest.fullName}</p>
            <p className="text-[14px] text-muted">{r.b.guest.phone}</p>
          </div>
        ),
      },
      {
        id: 'date',
        header: 'Ngày sử dụng',
        accessorFn: (r) => r.b.startDate,
        cell: ({ row: { original: r } }) => (
          <div className="whitespace-nowrap">
            <p className="font-semibold">{formatDate(r.b.startDate)}</p>
            {r.b.endDate !== r.b.startDate && <p className="text-[14px] text-muted">đến {formatDate(r.b.endDate)}</p>}
          </div>
        ),
      },
      {
        id: 'total',
        header: 'Thanh toán',
        accessorFn: (r) => r.b.price.total,
        cell: ({ row: { original: r } }) => (
          <div className="flex flex-col items-start gap-1 whitespace-nowrap">
            <span className="font-bold text-navy tabular">{formatVND(r.b.price.total)}</span>
            <Badge tone={PAYMENT_STATE[r.view.payment].tone}>{PAYMENT_STATE[r.view.payment].label}</Badge>
          </div>
        ),
      },
      {
        id: 'status',
        header: 'Trạng thái',
        accessorFn: (r) => r.b.status,
        cell: ({ row: { original: r } }) => <StatusBadges b={r.b} />,
      },
    ],
    [scope],
  );
  if (!rows) return <PageSkeleton />;
  const exportCsv = () => {
    const head = ['Mã đơn', 'Ngày đặt', 'Dịch vụ', 'Loại', 'Khách', 'Điện thoại', 'Email', 'Ngày sử dụng', 'Tổng tiền', 'Đã thanh toán', 'Trạng thái'];
    const lines = filtered.map((r) => [r.b.code, formatDateTime(r.b.createdAt), r.b.serviceSnapshot.name, SERVICE_KIND_LABEL[r.b.kind], r.b.guest.fullName, r.b.guest.phone, r.b.guest.email, formatDate(r.b.startDate), r.b.price.total, r.b.paidAmount, BOOKING_STATUS_LABEL[r.b.status]]);
    const csv = [head, ...lines].map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `don-hang-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <PageHeader
        title="Đơn đặt dịch vụ"
        description={scope.kind === 'admin' ? 'Xác nhận, theo dõi thanh toán và xử lý yêu cầu của khách.' : 'Đơn khách đặt dịch vụ của bạn.'}
        actions={
          <Button variant="outline" onClick={exportCsv}>
            <Download className="size-4" /> Xuất CSV
          </Button>
        }
      />
      <Tabs className="mb-5" ariaLabel="Nhóm đơn" value={bucket} onChange={(v) => set('loc', v)} items={BUCKETS.map((b) => ({ value: b.value, label: b.label, count: rows.filter((r) => inBucket(r, b.value, today)).length }))} />
      <DataTable
        data={filtered}
        columns={columns}
        searchText={(r) => `${r.b.code} ${r.b.guest.fullName} ${r.b.guest.phone} ${r.b.guest.email} ${r.b.serviceSnapshot.name}`}
        searchPlaceholder="Mã đơn, tên khách, SĐT, dịch vụ…"
        onRowClick={(r) => navigate(`${base(scope)}/${r.b.code}`)}
        empty="Không có đơn trong nhóm này"
        card={(r) => (
          <Link to={`${base(scope)}/${r.b.code}`} className="block">
            <span className="flex gap-3.5">
              <Thumb src={r.b.serviceSnapshot.image} />
              <span className="min-w-0">
                <span className="line-clamp-2 text-[16px] font-bold leading-snug text-navy">{r.b.serviceSnapshot.name}</span>
                <span className="mt-0.5 block text-[14px] text-muted">
                  {r.b.guest.fullName} · {r.b.code}
                </span>
              </span>
            </span>
            <span className="mt-3 flex items-center justify-between gap-3 text-[14.5px]">
              <span>
                {formatDate(r.b.startDate)}
                {r.b.endDate !== r.b.startDate && ` – ${formatDate(r.b.endDate)}`}
              </span>
              <strong className="text-navy tabular">{formatVND(r.b.price.total)}</strong>
            </span>
            <span className="mt-2 flex flex-wrap gap-2">
              <StatusBadges b={r.b} />
              <Badge tone={PAYMENT_STATE[r.view.payment].tone}>{PAYMENT_STATE[r.view.payment].label}</Badge>
            </span>
          </Link>
        )}
        toolbar={
          <FilterSelect
            label="Loại dịch vụ"
            value={kind}
            onChange={(v) => set('loai', v)}
            options={[{ value: 'all', label: 'Mọi loại dịch vụ' }, ...(Object.keys(SERVICE_KIND_LABEL) as ServiceKind[]).map((k) => ({ value: k, label: SERVICE_KIND_LABEL[k] }))]}
          />
        }
      />
    </>
  );
}

/* ============================== CHI TIẾT / XỬ LÝ ĐƠN ============================== */
const ACTION: Partial<Record<BookingStatus, { label: string; tone?: 'danger'; reason?: { label: string; required?: boolean }; confirm: string }>> = {
  Confirmed: { label: 'Xác nhận đơn', confirm: 'Xác nhận đơn và phát hành voucher cho khách?' },
  Rejected: { label: 'Từ chối', tone: 'danger', reason: { label: 'Lý do từ chối (gửi cho khách)', required: true }, confirm: 'Từ chối đơn này?' },
  CheckedIn: { label: 'Khách nhận phòng', confirm: 'Ghi nhận khách đã nhận phòng?' },
  CheckedOut: { label: 'Khách trả phòng', confirm: 'Ghi nhận khách đã trả phòng?' },
  Completed: { label: 'Hoàn thành', confirm: 'Đánh dấu dịch vụ đã hoàn thành?' },
  NoShow: { label: 'Khách không đến', tone: 'danger', reason: { label: 'Ghi chú' }, confirm: 'Ghi nhận khách không đến?' },
  Cancelled: { label: 'Huỷ đơn', tone: 'danger', reason: { label: 'Lý do huỷ', required: true }, confirm: 'Huỷ đơn? Khoản hoàn (nếu có) sẽ tính theo chính sách huỷ.' },
};

export function BookingManagePage({ scope }: { scope: Scope }) {
  const { code = '' } = useParams();
  const actor = useActor();
  const canVerify = useCan('payment:verify');
  const { run, attempt, pending } = useAsyncAction();
  const data = useLive(async () => {
    const b = await db.bookings.where('code').equals(code).first();
    if (!b) return null;
    const [payments, items, history, refunds, complaints] = await Promise.all([
      db.payments.where('bookingId').equals(b.id).toArray(),
      db.bookingItems.where('bookingId').equals(b.id).toArray(),
      db.bookingHistory.where('bookingId').equals(b.id).toArray(),
      db.refunds.where('bookingId').equals(b.id).toArray(),
      db.complaints.where('bookingId').equals(b.id).toArray(),
    ]);
    return { view: deriveBookingView(b, payments, items, history), refunds, complaints };
  }, [code]);
  const [act, setAct] = useState<BookingStatus | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [rejectPay, setRejectPay] = useState<string | null>(null);
  const [changeDecision, setChangeDecision] = useState<boolean | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (data === undefined) return <PageSkeleton />;
  if (data === null || (scope.kind === 'partner' && data.view.booking.partnerId !== scope.partnerId))
    return (
      <PageHeader title="Không tìm thấy đơn" description={`Mã ${code} không tồn tại hoặc không thuộc quyền quản lý của bạn.`} back={{ to: base(scope), label: 'Danh sách đơn' }} />
    );
  const { view, refunds, complaints } = data;
  const b = view.booking;
  const actions = allowedActions(b);
  const today = todayISO();
  const act0 = act ? ACTION[act] : null;
  const cr = b.changeRequest;

  // Việc cần làm, việc gấp đứng trước. Không còn việc thì cho biết đơn đang ở đâu
  const todo = [
    ...(b.status === 'Pending' ? ['Đơn đang chờ nhà cung cấp xác nhận.'] : []),
    ...(view.payment === 'verifying' ? ['Khách báo đã chuyển khoản, cần đối chiếu sao kê và xác nhận.'] : []),
    ...(cr?.status === 'pending' ? [`Khách xin đổi lịch sang ${formatDate(cr.newStartDate)}.`] : []),
    ...(refunds.some((r) => r.status === 'pending') ? ['Có yêu cầu hoàn tiền chờ xử lý.'] : []),
  ];
  const early = b.startDate > today && actions.some((s) => s === 'CheckedIn' || s === 'Completed' || s === 'NoShow');

  return (
    <>
      <section className="office-photo" aria-labelledby="order-title">
        <ReliefPhoto src={b.serviceSnapshot.image} priority sizes="(min-width: 1024px) 1200px, 100vw" />
        <div className="office-photo-veil" aria-hidden />
        <MotionButton className="office-motion" />
        <div className="office-photo-text">
          <Link to={base(scope)} className="mb-4 inline-flex min-h-8 items-center gap-1 text-[14.5px] font-semibold text-white/90 hover:text-white hover:underline print:hidden">
            <ChevronLeft className="size-4" aria-hidden />
            Danh sách đơn
          </Link>
          <h1 id="order-title" className="office-title">
            Đơn {b.code}
          </h1>
          <p className="mt-2 text-[17px] font-semibold text-white">
            {b.serviceSnapshot.name}
            {b.serviceSnapshot.option ? `, ${b.serviceSnapshot.option}` : ''}
          </p>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px] text-white/90">
            <Badge tone={BOOKING_STATUS_TONE[b.status]} className="text-[13.5px]">
              {BOOKING_STATUS_LABEL[b.status]}
            </Badge>
            {b.isDemo && <Badge className="text-[13.5px]">Dữ liệu mẫu</Badge>}
            <span>Đặt lúc {formatDateTime(b.createdAt)}</span>
          </p>
        </div>
      </section>
      <div className="dock office-dock">
        <div className="office-act">
          <div role="status">
            {todo.length ? (
              <ul className="space-y-1">
                {todo.map((t, i) => (
                  <li key={t} className={i === 0 ? 'text-[17.5px] font-bold leading-snug text-navy' : 'text-[15px] text-ink'}>
                    {t}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[17.5px] font-bold leading-snug text-navy">Không có việc cần xử lý.</p>
            )}
            {b.status === 'Pending' && <p className="mt-1 text-[14.5px] text-muted">Xác nhận sẽ phát hành voucher ngay nếu khách đã thanh toán (hoặc chọn trả sau).</p>}
            {early && <p className="mt-1 text-[14.5px] text-muted">Nhận phòng, hoàn thành và ghi nhận không đến mở từ ngày {formatDate(b.startDate)}.</p>}
          </div>
          <div className="office-act-buttons print:hidden">
            {actions.map((s) => {
              const a = ACTION[s];
              if (!a) return null;
              const soon = (s === 'CheckedIn' || s === 'Completed' || s === 'NoShow') && b.startDate > today;
              return (
                <Button key={s} variant={a.tone === 'danger' ? 'outline' : s === 'Confirmed' ? 'cta' : 'secondary'} className={a.tone === 'danger' ? 'text-danger' : ''} disabled={soon} title={soon ? 'Chưa đến ngày sử dụng' : undefined} onClick={() => setAct(s)}>
                  {s === 'Confirmed' ? <Check className="size-4" /> : s === 'Rejected' || s === 'Cancelled' ? <X className="size-4" /> : null}
                  {a.label}
                </Button>
              );
            })}
            <Button variant="outline" onClick={() => window.print()}>
              <FileText className="size-4" /> In phiếu
            </Button>
          </div>
        </div>
      </div>

      <Panel className="mt-6">
        <OrderProgress view={view} />
      </Panel>

      <div className="mt-5 grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          {cr?.status === 'pending' && (
            <Panel title="Yêu cầu đổi lịch">
              <KeyValues
                rows={[
                  { label: 'Lịch hiện tại', value: `${formatDate(b.startDate)}${b.endDate !== b.startDate ? ` → ${formatDate(b.endDate)}` : ''}` },
                  { label: 'Lịch mới', value: `${formatDate(cr.newStartDate)}${cr.newEndDate !== cr.newStartDate ? ` → ${formatDate(cr.newEndDate)}` : ''}${cr.newTime ? ` · ${cr.newTime}` : ''}` },
                  { label: 'Lý do', value: cr.reason },
                  { label: 'Gửi lúc', value: formatDateTime(cr.requestedAt) },
                ]}
              />
              <div className="mt-4 flex gap-2">
                <Button onClick={() => setChangeDecision(true)}>Chấp nhận đổi lịch</Button>
                <Button variant="outline" onClick={() => setChangeDecision(false)}>
                  Từ chối
                </Button>
              </div>
            </Panel>
          )}

          <Panel title="Dịch vụ đã đặt">
            <ul className="divide-y divide-line">
              {view.items.map((it) => (
                <li key={it.id} className="flex justify-between gap-4 py-2.5 text-[15px] first:pt-0 last:pb-0">
                  <span>
                    <span className="font-medium text-navy">{it.name}</span>
                    <span className="block text-[14px] text-muted">
                      SL {it.quantity}
                      {it.nights ? ` · ${it.nights} đêm` : ''}
                      {it.date ? ` · ${formatDate(it.date)}` : ''}
                      {it.time ? ` ${it.time}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 tabular">{formatVND(it.amount)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 border-t border-line pt-4">
              <PriceLines breakdown={b.price} />
            </div>
          </Panel>

          <Panel
            title="Thanh toán"
            actions={
              canVerify || scope.kind === 'partner' ? (
                view.due > 0 && (b.status === 'Pending' || b.status === 'Confirmed' || b.status === 'CheckedIn') ? (
                  <Button size="sm" variant="secondary" onClick={() => setPayOpen(true)}>
                    <CreditCard className="size-4" /> Ghi nhận thanh toán
                  </Button>
                ) : null
              ) : null
            }
          >
            <p className="mb-3 text-[14px] text-muted">
              {PAYMENT_METHOD_LABEL[b.paymentMethod]} · {b.paymentPlan === 'deposit' ? 'Đặt cọc' : 'Thanh toán đủ'} · Còn lại <strong className="text-navy">{formatVND(view.due)}</strong>
            </p>
            {view.payments.length === 0 ? (
              <p className="text-[14px] text-muted">Chưa có giao dịch.</p>
            ) : (
              <ul className="divide-y divide-line">
                {view.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-[15px]">
                    <span>
                      <span className="font-medium">{PAYMENT_METHOD_LABEL[p.method]}</span>
                      {p.isSimulated && <Badge className="ml-2">mô phỏng</Badge>}
                      <span className="block text-[14px] text-muted">
                        {formatDateTime(p.createdAt)} · Mã GD {p.reference}
                        {p.note ? ` · ${p.note}` : ''}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="tabular font-semibold">{formatVND(p.amount)}</span>
                      <Badge tone={p.status === 'success' ? 'success' : p.status === 'awaiting_verification' || p.status === 'pending' ? 'warning' : 'danger'}>
                        {{ success: 'Thành công', failed: 'Thất bại', pending: 'Đang xử lý', expired: 'Hết hạn', awaiting_verification: 'Chờ đối soát', rejected: 'Không khớp' }[p.status]}
                      </Badge>
                    </span>
                    {canVerify && (p.status === 'awaiting_verification' || p.status === 'pending') && (
                      <span className="flex w-full justify-end gap-2">
                        <Button size="sm" loading={pending} onClick={() => run(() => verifyPayment(p.id, true, actor), 'Đã xác nhận nhận tiền')}>
                          Đã nhận tiền
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setRejectPay(p.id)}>
                          Không khớp
                        </Button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {refunds.length > 0 && (
              <div className="mt-4 border-t border-line pt-4">
                <p className="mb-2 text-[15px] font-bold text-navy">Hoàn tiền</p>
                <ul className="space-y-2">
                  {refunds.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                      <span>
                        <Undo2 className="mr-1.5 inline size-4 text-muted" aria-hidden />
                        {formatVND(r.amount)} · <span className="text-muted">{r.reason}</span>
                      </span>
                      {r.status === 'pending' && canVerify ? (
                        <span className="flex gap-2">
                          <Button size="sm" loading={pending} onClick={() => run(() => processRefund(r.id, true, actor), 'Đã ghi nhận hoàn tiền')}>
                            Đã hoàn tiền
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => run(() => processRefund(r.id, false, actor), 'Đã từ chối hoàn tiền')}>
                            Từ chối
                          </Button>
                        </span>
                      ) : (
                        <Badge tone={r.status === 'completed' ? 'success' : r.status === 'pending' ? 'warning' : 'danger'}>{{ pending: 'Chờ hoàn', completed: 'Đã hoàn', rejected: 'Từ chối' }[r.status]}</Badge>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>

          <Panel title="Lịch sử xử lý">
            <ol className="space-y-3">
              {[...view.history].reverse().map((h) => (
                <li key={h.id} className="flex gap-3 text-[15px]">
                  <span className="mt-[7px] size-2 shrink-0 rounded-full bg-teal" aria-hidden />
                  <span>
                    <span className="font-medium text-navy">{BOOKING_STATUS_LABEL[h.toStatus]}</span>
                    <span className="text-muted">
                      {' '}
                      · {formatDateTime(h.createdAt)} · {h.actorName}
                    </span>
                    {h.note && <span className="block text-[14px] text-muted">{h.note}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="space-y-5 xl:sticky xl:top-24">
          <Panel title="Khách hàng">
            <KeyValues
              className="sm:grid-cols-1"
              rows={[
                { label: 'Người đặt', value: b.guest.fullName },
                { label: 'Điện thoại', value: <a href={`tel:${b.guest.phone}`} className="text-teal hover:underline">{b.guest.phone}</a> },
                { label: 'Email', value: <a href={`mailto:${b.guest.email}`} className="text-teal hover:underline">{b.guest.email}</a> },
                ...(b.bookingForOther && b.traveler ? [{ label: 'Người sử dụng dịch vụ', value: `${b.traveler.fullName}${b.traveler.phone ? ` · ${b.traveler.phone}` : ''}` }] : []),
                { label: 'Số khách', value: `${b.adults} người lớn${b.children ? `, ${b.children} trẻ em (${b.childAges.join(', ')} tuổi)` : ''}` },
                { label: 'Ngày sử dụng', value: `${formatDate(b.startDate)}${b.endDate !== b.startDate ? ` → ${formatDate(b.endDate)}` : ''}${b.time ? ` · ${b.time}` : ''}` },
                ...(b.arrivalTime ? [{ label: 'Giờ đến dự kiến', value: b.arrivalTime }] : []),
                ...(b.transfer ? [{ label: 'Đón – trả', value: `${b.transfer.pickupAddress} → ${b.transfer.dropoffAddress}${b.transfer.flightNumber ? ` · Chuyến bay ${b.transfer.flightNumber}` : ''}` }] : []),
                ...(b.specialRequest ? [{ label: 'Yêu cầu đặc biệt', value: b.specialRequest }] : []),
                ...(b.couponCode ? [{ label: 'Mã ưu đãi', value: b.couponCode }] : []),
                ...(b.cancelReason ? [{ label: 'Lý do huỷ', value: b.cancelReason }] : []),
                ...(b.rejectReason ? [{ label: 'Lý do từ chối', value: b.rejectReason }] : []),
              ]}
            />
          </Panel>
          <Panel
            title="Ghi chú nội bộ"
            actions={
              note === null ? (
                <Button size="sm" variant="ghost" onClick={() => setNote(b.internalNote ?? '')}>
                  Sửa
                </Button>
              ) : null
            }
          >
            {note === null ? (
              <p className="whitespace-pre-line text-[14px] text-muted">{b.internalNote || 'Chưa có ghi chú. Khách không nhìn thấy mục này.'}</p>
            ) : (
              <div className="space-y-2">
                <Textarea aria-label="Ghi chú nội bộ" rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setNote(null)}>
                    Huỷ
                  </Button>
                  <Button size="sm" loading={pending} onClick={async () => (await attempt(() => updateInternalNote(b.id, note, actor), 'Đã lưu ghi chú')) && setNote(null)}>
                    Lưu
                  </Button>
                </div>
              </div>
            )}
          </Panel>
          {complaints.length > 0 && (
            <Panel title="Khiếu nại">
              <ul className="space-y-2 text-[14px]">
                {complaints.map((c) => (
                  <li key={c.id}>
                    <span className="font-medium">{c.subject}</span> <Badge tone={c.status === 'resolved' ? 'success' : 'warning'}>{c.status}</Badge>
                    <p className="text-muted">{c.content}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {scope.kind === 'admin' && (
            <p className="flex items-center gap-2 text-[14px] text-muted">
              <CalendarClock className="size-4" aria-hidden />
              Khách tra cứu đơn tại{' '}
              <Link to={`/tra-cuu-don-hang?ma=${b.code}`} target="_blank" className="text-teal hover:underline">
                trang tra cứu
              </Link>
            </p>
          )}
        </div>
      </div>

      {act0 && act && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setAct(null)}
          title={act0.confirm}
          tone={act0.tone}
          confirmLabel={act0.label}
          reason={act0.reason}
          pending={pending}
          onConfirm={async (reason) => {
            const ok = await run(() => transitionBooking(b.id, act, actor, { reason: reason || undefined, note: reason || undefined }), `Đã cập nhật: ${BOOKING_STATUS_LABEL[act]}`);
            if (ok) setAct(null);
          }}
        />
      )}
      {rejectPay && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setRejectPay(null)}
          title="Giao dịch không khớp sao kê?"
          tone="danger"
          confirmLabel="Đánh dấu không khớp"
          reason={{ label: 'Ghi chú cho khách', required: true, placeholder: 'VD: chưa nhận được tiền với nội dung HL-…' }}
          pending={pending}
          onConfirm={async (reason) => {
            if ((await attempt(() => verifyPayment(rejectPay, false, actor, reason), 'Đã cập nhật giao dịch'))) setRejectPay(null);
          }}
        />
      )}
      {changeDecision !== null && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setChangeDecision(null)}
          title={changeDecision ? 'Chấp nhận đổi lịch?' : 'Từ chối đổi lịch?'}
          description={changeDecision ? 'Hệ thống kiểm tra lại chỗ trống ở ngày mới trước khi đổi.' : undefined}
          tone={changeDecision ? 'primary' : 'danger'}
          reason={{ label: 'Ghi chú cho khách', required: !changeDecision }}
          pending={pending}
          onConfirm={async (reason) => {
            if ((await attempt(() => resolveChange(b.id, changeDecision, actor, reason), changeDecision ? 'Đã đổi lịch' : 'Đã từ chối đổi lịch'))) setChangeDecision(null);
          }}
        />
      )}
      <RecordPaymentDialog open={payOpen} onOpenChange={setPayOpen} due={view.due} onSubmit={(amount, method) => attempt(() => recordPayment(b.id, amount, method, actor), 'Đã ghi nhận thanh toán')} />
    </>
  );
}

function RecordPaymentDialog({ open, onOpenChange, due, onSubmit }: { open: boolean; onOpenChange: (v: boolean) => void; due: number; onSubmit: (amount: number, method: PaymentMethod) => Promise<boolean> }) {
  const [amount, setAmount] = useState(String(due));
  const [method, setMethod] = useState<PaymentMethod>('pay_later');
  const [err, setErr] = useState('');
  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        if (v) setAmount(String(due));
        onOpenChange(v);
      }}
      size="sm"
      title="Ghi nhận thanh toán"
      description="Dùng khi khách trả tại nơi sử dụng hoặc chuyển khoản ngoài hệ thống."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button
            onClick={async () => {
              const n = Number(amount.replace(/\D/g, ''));
              if (!n || n <= 0) return setErr('Nhập số tiền');
              if (n > due) return setErr(`Tối đa ${formatVND(due)}`);
              if (await onSubmit(n, method)) onOpenChange(false);
            }}
          >
            Ghi nhận
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Số tiền (₫)" error={err} hint={`Còn phải thu ${formatVND(due)}`}>
          {(p) => <Input {...p} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />}
        </Field>
        <Field label="Hình thức">
          {(p) => (
            <Select {...p} value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
              <option value="pay_later">Thu tại nơi sử dụng</option>
              <option value="bank_transfer">Chuyển khoản ngoài hệ thống</option>
            </Select>
          )}
        </Field>
      </div>
    </Modal>
  );
}
