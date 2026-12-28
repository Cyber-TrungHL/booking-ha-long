import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { db } from '@/database/db';
import { useAsyncAction, useLive } from '@/hooks/useData';
import { useActor } from '@/stores/authStore';
import { Badge, Tabs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { verifyPayment } from '@/services/bookingService';
import { processRefund } from '@/services/bookingWorkflow';
import { PAYMENT_METHOD_LABEL } from '@/constants/labels';
import type { Booking, Payment, Refund } from '@/types/models';
import { formatDateTime } from '@/utils/date';
import { formatVND } from '@/utils/format';
import { ConfirmDialog, DataTable, PageHeader, Thumb } from '@/backoffice/ui';

type Tab = 'doi-soat' | 'hoan-tien' | 'giao-dich';
const PAY_STATUS: Record<Payment['status'], { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  success: { label: 'Thành công', tone: 'success' },
  awaiting_verification: { label: 'Chờ đối soát', tone: 'warning' },
  pending: { label: 'Đang xử lý', tone: 'warning' },
  failed: { label: 'Thất bại', tone: 'danger' },
  rejected: { label: 'Không khớp', tone: 'danger' },
  expired: { label: 'Hết hạn', tone: 'neutral' },
};

export default function PaymentsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'doi-soat';
  const actor = useActor();
  const { run, attempt, pending } = useAsyncAction();
  const [rejecting, setRejecting] = useState<Payment | null>(null);
  const [refundAct, setRefundAct] = useState<{ r: Refund; approve: boolean } | null>(null);
  const data = useLive(async () => {
    const [payments, refunds, bookings] = await Promise.all([db.payments.toArray(), db.refunds.toArray(), db.bookings.toArray()]);
    return { payments: payments.sort((a, b) => b.createdAt.localeCompare(a.createdAt)), refunds: refunds.sort((a, b) => b.createdAt.localeCompare(a.createdAt)), bookings: new Map(bookings.map((b) => [b.id, b])) };
  }, []);

  const bookingCell = (b: Booking | undefined) =>
    b ? (
      <div className="flex items-center gap-4">
        <Thumb src={b.serviceSnapshot.image} />
        <div className="min-w-0">
          <Link to={`/quan-tri/don-hang/${b.code}`} className="font-bold text-teal hover:underline">
            {b.code}
          </Link>
          <p className="truncate font-semibold text-navy">{b.guest.fullName}</p>
          <p className="max-w-[230px] truncate text-[14px] text-muted">{b.serviceSnapshot.name}</p>
        </div>
      </div>
    ) : (
      '—'
    );
  const payActions = (p: Payment) =>
    (p.status === 'awaiting_verification' || p.status === 'pending') && (
      <div className="flex justify-end gap-2 max-md:w-full max-md:[&>*]:h-11 max-md:[&>*]:flex-1">
        <Button size="sm" loading={pending} onClick={() => run(() => verifyPayment(p.id, true, actor), 'Đã xác nhận nhận tiền')}>
          Đã nhận tiền
        </Button>
        <Button size="sm" variant="outline" onClick={() => setRejecting(p)}>
          Không khớp
        </Button>
      </div>
    );
  const refundActions = (r: Refund) => (
    <div className="flex gap-2 max-md:w-full max-md:[&>*]:h-11 max-md:[&>*]:flex-1">
      <Button size="sm" onClick={() => setRefundAct({ r, approve: true })}>
        Đã hoàn tiền
      </Button>
      <Button size="sm" variant="outline" onClick={() => setRefundAct({ r, approve: false })}>
        Từ chối
      </Button>
    </div>
  );
  const refundBadge = (r: Refund) => <Badge tone={r.status === 'completed' ? 'success' : r.status === 'pending' ? 'warning' : 'danger'}>{{ completed: 'Đã hoàn', pending: 'Chờ hoàn', rejected: 'Từ chối' }[r.status]}</Badge>;
  /** Thẻ trên điện thoại, dùng chung cho giao dịch và hoàn tiền */
  const moneyCard = (b: Booking | undefined, amount: number, badge: ReactNode, lines: ReactNode, actions: ReactNode) => (
    <div>
      {bookingCell(b)}
      <div className="mt-3 flex items-center justify-between gap-3">
        <strong className="text-[18px] text-navy tabular">{formatVND(amount)}</strong>
        {badge}
      </div>
      <div className="mt-1 text-[14.5px] text-muted">{lines}</div>
      {actions && <div className="mt-3 flex">{actions}</div>}
    </div>
  );

  const payCols = useMemo<ColumnDef<Payment, unknown>[]>(
    () => [
      { id: 'booking', header: 'Đơn', enableSorting: false, cell: ({ row }) => bookingCell(data?.bookings.get(row.original.bookingId)) },
      { id: 'time', header: 'Thời gian', accessorFn: (p) => p.createdAt, cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.createdAt)}</span> },
      {
        id: 'method',
        header: 'Hình thức',
        enableSorting: false,
        cell: ({ row: { original: p } }) => (
          <div className="min-w-[190px]">
            {PAYMENT_METHOD_LABEL[p.method]}
            {p.isSimulated && <Badge className="ml-1.5">mô phỏng</Badge>}
            <p className="whitespace-nowrap text-[14px] text-muted">Mã {p.reference}</p>
          </div>
        ),
      },
      { id: 'amount', header: 'Số tiền', accessorFn: (p) => p.amount, cell: ({ row }) => <span className="whitespace-nowrap text-[16px] font-bold text-navy tabular">{formatVND(row.original.amount)}</span> },
      { id: 'status', header: 'Trạng thái', accessorFn: (p) => p.status, cell: ({ row }) => <Badge tone={PAY_STATUS[row.original.status].tone}>{PAY_STATUS[row.original.status].label}</Badge> },
      {
        id: 'act',
        header: '',
        enableSorting: false,
        cell: ({ row }) => payActions(row.original),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, pending],
  );

  const refundCols = useMemo<ColumnDef<Refund, unknown>[]>(
    () => [
      { id: 'booking', header: 'Đơn', enableSorting: false, cell: ({ row }) => bookingCell(data?.bookings.get(row.original.bookingId)) },
      { id: 'time', header: 'Thời gian', accessorFn: (r) => r.createdAt, cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.createdAt)}</span> },
      { id: 'reason', header: 'Lý do', enableSorting: false, cell: ({ row }) => <span className="block max-w-[280px] text-[14px]">{row.original.reason}</span> },
      { id: 'amount', header: 'Số tiền hoàn', accessorFn: (r) => r.amount, cell: ({ row }) => <span className="whitespace-nowrap text-[16px] font-bold text-navy tabular">{formatVND(row.original.amount)}</span> },
      {
        id: 'status',
        header: 'Trạng thái',
        accessorFn: (r) => r.status,
        cell: ({ row: { original: r } }) => (r.status === 'pending' ? refundActions(r) : refundBadge(r)),
      },
    ],
    [data],
  );

  if (!data) return <PageSkeleton />;
  const queue = data.payments.filter((p) => p.status === 'awaiting_verification' || p.status === 'pending');
  const search = (id: string) => {
    const b = data.bookings.get(id);
    return b ? `${b.code} ${b.guest.fullName} ${b.guest.phone} ${b.serviceSnapshot.name}` : '';
  };
  return (
    <>
      <PageHeader title="Thanh toán & hoàn tiền" description="Đối chiếu chuyển khoản với sao kê ngân hàng trước khi xác nhận. Hoàn tiền thực hiện ngoài hệ thống rồi ghi nhận tại đây." />
      <Tabs
        className="mb-5"
        ariaLabel="Loại"
        value={tab}
        onChange={(v) => setParams({ tab: v }, { replace: true })}
        items={[
          { value: 'doi-soat', label: 'Chờ đối soát', count: queue.length },
          { value: 'hoan-tien', label: 'Hoàn tiền', count: data.refunds.length },
          { value: 'giao-dich', label: 'Tất cả giao dịch', count: data.payments.length },
        ]}
      />
      {tab === 'hoan-tien' ? (
        <DataTable data={data.refunds} columns={refundCols} card={(r) => moneyCard(data.bookings.get(r.bookingId), r.amount, refundBadge(r), `${r.reason}. ${formatDateTime(r.createdAt)}`, r.status === 'pending' && refundActions(r))} searchText={(r) => search(r.bookingId)} searchPlaceholder="Mã đơn, tên khách…" empty="Chưa có yêu cầu hoàn tiền" />
      ) : (
        <DataTable data={tab === 'doi-soat' ? queue : data.payments} columns={payCols} card={(p) => moneyCard(data.bookings.get(p.bookingId), p.amount, <Badge tone={PAY_STATUS[p.status].tone}>{PAY_STATUS[p.status].label}</Badge>, `${PAYMENT_METHOD_LABEL[p.method]}${p.isSimulated ? ' (mô phỏng)' : ''}, mã ${p.reference}. ${formatDateTime(p.createdAt)}`, payActions(p))} searchText={(p) => `${p.reference} ${search(p.bookingId)}`} searchPlaceholder="Mã giao dịch, mã đơn, tên khách…" empty={tab === 'doi-soat' ? 'Không có giao dịch chờ đối soát' : 'Chưa có giao dịch'} />
      )}
      {rejecting && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setRejecting(null)}
          title="Giao dịch không khớp sao kê?"
          description={`${formatVND(rejecting.amount)} · ${rejecting.reference}`}
          tone="danger"
          confirmLabel="Đánh dấu không khớp"
          reason={{ label: 'Ghi chú cho khách', required: true }}
          pending={pending}
          onConfirm={async (note) => {
            if ((await attempt(() => verifyPayment(rejecting.id, false, actor, note), 'Đã cập nhật giao dịch'))) setRejecting(null);
          }}
        />
      )}
      {refundAct && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setRefundAct(null)}
          title={refundAct.approve ? `Xác nhận đã hoàn ${formatVND(refundAct.r.amount)}?` : 'Từ chối yêu cầu hoàn tiền?'}
          description={refundAct.approve ? 'Chỉ xác nhận sau khi đã chuyển tiền cho khách.' : undefined}
          tone={refundAct.approve ? 'primary' : 'danger'}
          reason={{ label: 'Ghi chú', required: !refundAct.approve }}
          pending={pending}
          onConfirm={async (note) => {
            if ((await attempt(() => processRefund(refundAct.r.id, refundAct.approve, actor, note), 'Đã cập nhật hoàn tiền'))) setRefundAct(null);
          }}
        />
      )}
    </>
  );
}
