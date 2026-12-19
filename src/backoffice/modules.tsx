import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Bell, CheckCheck, Flag, MessageSquareReply, Plus, Star } from 'lucide-react';
import { db } from '@/database/db';
import { useAsyncAction, useLive, useNotifications } from '@/hooks/useData';
import { useActor, useAuthStore } from '@/stores/authStore';
import { Badge, EmptyState, Tabs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/overlay';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { markNotificationsRead } from '@/services/core';
import { moderateReview, replyReview, reportReview } from '@/services/catalogService';
import { advanceSettlement, createSettlement } from '@/services/financeService';
import { SERVICE_KIND_LABEL, TRAVELER_TYPE_LABEL } from '@/constants/labels';
import type { Review, Settlement } from '@/types/models';
import { addDays, addMonths, formatDate, formatDateTime, todayISO } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';
import { ConfirmDialog, DataTable, FilterSelect, PageHeader, Panel, StatCard } from './ui';

type Scope = { kind: 'admin' } | { kind: 'partner'; partnerId: string };

/* ============================== ĐÁNH GIÁ ============================== */
export function ReviewsManagePage({ scope }: { scope: Scope }) {
  const actor = useActor();
  const { run, pending } = useAsyncAction();
  const pid = scope.kind === 'partner' ? scope.partnerId : null;
  const data = useLive(async () => {
    const [reviews, replies, props, cruises, acts, combos] = await Promise.all([
      pid ? db.reviews.where('partnerId').equals(pid).toArray() : db.reviews.toArray(),
      db.reviewReplies.toArray(),
      db.properties.toArray(),
      db.cruises.toArray(),
      db.activities.toArray(),
      db.combos.toArray(),
    ]);
    const names = new Map<string, string>([...props, ...cruises, ...acts, ...combos].map((x) => [x.id, x.name]));
    return { reviews: reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt)), replies: new Map(replies.map((r) => [r.reviewId, r])), names };
  }, [pid]);
  const [tab, setTab] = useState<'all' | 'unreplied' | 'reported' | 'hidden' | 'low'>(scope.kind === 'admin' ? 'reported' : 'unreplied');
  const [replying, setReplying] = useState<Review | null>(null);
  const [reporting, setReporting] = useState<Review | null>(null);
  if (!data) return <PageSkeleton />;
  const list = data.reviews.filter((r) =>
    tab === 'unreplied' ? !data.replies.has(r.id) && r.status === 'published' : tab === 'reported' ? r.status === 'reported' : tab === 'hidden' ? r.status === 'hidden' : tab === 'low' ? r.rating <= 3 : true,
  );
  const avg = data.reviews.length ? data.reviews.reduce((s, r) => s + r.rating, 0) / data.reviews.length : 0;
  const replied = data.reviews.filter((r) => data.replies.has(r.id)).length;
  return (
    <>
      <PageHeader title="Đánh giá của khách" description={scope.kind === 'admin' ? 'Kiểm duyệt đánh giá bị báo cáo. Đánh giá chỉ được viết sau khi khách hoàn thành dịch vụ.' : 'Phản hồi đánh giá để khách sau thấy bạn lắng nghe.'} />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard icon={Star} tone="gold" label="Điểm trung bình" value={avg ? avg.toFixed(1).replace('.', ',') : '—'} hint={`${data.reviews.length} đánh giá`} />
        <StatCard icon={MessageSquareReply} label="Đã phản hồi" value={data.reviews.length ? `${Math.round((replied / data.reviews.length) * 100)}%` : '—'} hint={`${replied}/${data.reviews.length}`} />
        <StatCard icon={Flag} tone="warning" label="Bị báo cáo" value={data.reviews.filter((r) => r.status === 'reported').length} hint="Chờ quản trị viên xem xét" />
      </div>
      <Tabs
        variant="pill"
        className="mb-4"
        ariaLabel="Lọc đánh giá"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'unreplied', label: 'Chưa phản hồi' },
          { value: 'reported', label: 'Bị báo cáo' },
          { value: 'low', label: 'Từ 3 sao trở xuống' },
          { value: 'hidden', label: 'Đã ẩn' },
          { value: 'all', label: 'Tất cả' },
        ]}
      />
      {list.length === 0 ? (
        <EmptyState title="Không có đánh giá trong mục này" />
      ) : (
        <ul className="space-y-3">
          {list.map((r) => {
            const reply = data.replies.get(r.id);
            return (
              <li key={r.id} className="rounded-card border border-line bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[14px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-navy">
                        <Star className="size-4 fill-gold text-gold" aria-hidden />
                        {r.rating}/5
                      </span>
                      <span className="font-medium">{r.authorName}</span>
                      <span className="text-muted">
                        · {TRAVELER_TYPE_LABEL[r.travelerType]} · {formatDate(r.stayDate)}
                      </span>
                      {r.isDemo && <Badge>Đánh giá mẫu</Badge>}
                      {r.status !== 'published' && <Badge tone={r.status === 'reported' ? 'warning' : 'neutral'}>{r.status === 'reported' ? 'Bị báo cáo' : 'Đã ẩn'}</Badge>}
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted">
                      {SERVICE_KIND_LABEL[r.serviceKind]} · {data.names.get(r.serviceId) ?? r.serviceId}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {scope.kind === 'partner' && r.status === 'published' && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => setReplying(r)}>
                          {reply ? 'Sửa phản hồi' : 'Phản hồi'}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setReporting(r)}>
                          Báo cáo
                        </Button>
                      </>
                    )}
                    {scope.kind === 'admin' &&
                      (r.status === 'published' ? (
                        <Button size="sm" variant="outline" loading={pending} onClick={() => run(() => moderateReview(r.id, 'hidden', actor), 'Đã ẩn đánh giá')}>
                          Ẩn
                        </Button>
                      ) : (
                        <>
                          <Button size="sm" loading={pending} onClick={() => run(() => moderateReview(r.id, 'published', actor), 'Đã hiển thị lại')}>
                            {r.status === 'reported' ? 'Giữ đánh giá' : 'Hiển thị lại'}
                          </Button>
                          {r.status === 'reported' && (
                            <Button size="sm" variant="outline" loading={pending} onClick={() => run(() => moderateReview(r.id, 'hidden', actor), 'Đã ẩn đánh giá')}>
                              Ẩn đánh giá
                            </Button>
                          )}
                        </>
                      ))}
                  </div>
                </div>
                {r.title && <p className="mt-3 font-semibold text-navy">{r.title}</p>}
                <p className="mt-1 text-[14.5px] leading-relaxed">{r.content}</p>
                {r.reportReason && <p className="mt-2 rounded-[10px] bg-warning-50 px-3 py-2 text-[13.5px]">Lý do báo cáo: {r.reportReason}</p>}
                {reply && (
                  <div className="mt-3 rounded-[10px] border-l-2 border-teal bg-mist/60 px-4 py-2.5 text-[14px]">
                    <p className="text-[12.5px] font-semibold text-teal">Phản hồi của cơ sở · {formatDate(reply.updatedAt.slice(0, 10))}</p>
                    <p className="mt-0.5">{reply.content}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <ReplyDialog review={replying} initial={replying ? (data.replies.get(replying.id)?.content ?? '') : ''} onClose={() => setReplying(null)} onSubmit={(text) => run(() => replyReview(replying!.id, text, actor), 'Đã đăng phản hồi')} />
      {reporting && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setReporting(null)}
          title="Báo cáo đánh giá vi phạm?"
          description="Quản trị viên sẽ xem xét. Đánh giá không bị ẩn chỉ vì điểm thấp."
          reason={{ label: 'Lý do (nội dung sai sự thật, xúc phạm, lộ thông tin cá nhân…)', required: true }}
          pending={pending}
          onConfirm={async (reason) => {
            if ((await run(() => reportReview(reporting.id, reason, actor), 'Đã gửi báo cáo')) !== undefined) setReporting(null);
          }}
        />
      )}
    </>
  );
}

function ReplyDialog({ review, initial, onClose, onSubmit }: { review: Review | null; initial: string; onClose: () => void; onSubmit: (text: string) => Promise<unknown> }) {
  const [text, setText] = useState(initial);
  const [err, setErr] = useState('');
  return (
    <Modal
      open={!!review}
      onOpenChange={(v) => {
        if (v) setText(initial);
        else onClose();
      }}
      title="Phản hồi đánh giá"
      description={review ? `${review.authorName} · ${review.rating}/5` : undefined}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button
            onClick={async () => {
              if (text.trim().length < 5) return setErr('Phản hồi tối thiểu 5 ký tự');
              if ((await onSubmit(text.trim())) !== undefined) onClose();
            }}
          >
            Đăng phản hồi
          </Button>
        </div>
      }
    >
      {review && <p className="mb-4 rounded-[10px] bg-admin p-3 text-[14px]">{review.content}</p>}
      <Field label="Nội dung phản hồi" hint="Hiển thị công khai dưới đánh giá" error={err}>
        {(p) => <Textarea {...p} rows={5} value={text} onChange={(e) => setText(e.target.value)} />}
      </Field>
    </Modal>
  );
}

/* ============================== ĐỐI SOÁT ============================== */
const ST_LABEL: Record<Settlement['status'], { label: string; tone: 'warning' | 'info' | 'success' }> = {
  draft: { label: 'Bản nháp', tone: 'warning' },
  confirmed: { label: 'Đã chốt, chờ chi', tone: 'info' },
  paid: { label: 'Đã thanh toán', tone: 'success' },
};

export function SettlementsPage({ scope }: { scope: Scope }) {
  const actor = useActor();
  const { run, pending } = useAsyncAction();
  const pid = scope.kind === 'partner' ? scope.partnerId : null;
  const data = useLive(async () => {
    const [settlements, partners, commissions, bookings] = await Promise.all([
      pid ? db.settlements.where('partnerId').equals(pid).toArray() : db.settlements.toArray(),
      db.partners.toArray(),
      pid ? db.commissions.where('partnerId').equals(pid).toArray() : db.commissions.toArray(),
      pid ? db.bookings.where('partnerId').equals(pid).toArray() : db.bookings.toArray(),
    ]);
    return { settlements: settlements.sort((a, b) => b.createdAt.localeCompare(a.createdAt)), partners: new Map(partners.map((p) => [p.id, p])), commissions, bookings };
  }, [pid]);
  const [creating, setCreating] = useState(false);
  const [advancing, setAdvancing] = useState<Settlement | null>(null);
  const columns = useMemo<ColumnDef<Settlement, unknown>[]>(
    () => [
      { id: 'period', header: 'Kỳ', accessorFn: (s) => s.periodStart, cell: ({ row: { original: s } }) => <span className="whitespace-nowrap">{formatDate(s.periodStart)} → {formatDate(s.periodEnd)}</span> },
      ...(scope.kind === 'admin' ? [{ id: 'partner', header: 'Đối tác', accessorFn: (s: Settlement) => data?.partners.get(s.partnerId)?.businessName ?? '', cell: ({ row }: { row: { original: Settlement } }) => data?.partners.get(row.original.partnerId)?.businessName ?? '—' } as ColumnDef<Settlement, unknown>] : []),
      { id: 'n', header: 'Số đơn', accessorFn: (s) => s.bookingIds.length },
      { id: 'gross', header: 'Doanh thu', accessorFn: (s) => s.grossAmount, cell: ({ row }) => <span className="tabular">{formatVND(row.original.grossAmount)}</span> },
      { id: 'cm', header: 'Hoa hồng', accessorFn: (s) => s.commissionAmount, cell: ({ row }) => <span className="tabular text-muted">−{formatVND(row.original.commissionAmount)}</span> },
      { id: 'rf', header: 'Hoàn tiền', accessorFn: (s) => s.refundAmount, cell: ({ row }) => <span className="tabular text-muted">{row.original.refundAmount ? `−${formatVND(row.original.refundAmount)}` : '0 ₫'}</span> },
      { id: 'net', header: 'Thực nhận', accessorFn: (s) => s.netPayable, cell: ({ row }) => <span className="font-semibold tabular text-navy">{formatVND(row.original.netPayable)}</span> },
      {
        id: 'st',
        header: 'Trạng thái',
        accessorFn: (s) => s.status,
        cell: ({ row: { original: s } }) => (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={ST_LABEL[s.status].tone}>{ST_LABEL[s.status].label}</Badge>
            {scope.kind === 'admin' && s.status !== 'paid' && (
              <Button size="sm" variant="secondary" onClick={() => setAdvancing(s)}>
                {s.status === 'draft' ? 'Chốt kỳ' : 'Đã chi trả'}
              </Button>
            )}
          </div>
        ),
      },
    ],
    [scope.kind, data],
  );
  if (!data) return <PageSkeleton />;
  const accrued = data.commissions.filter((c) => c.status === 'accrued');
  const unsettledGross = data.bookings.filter((b) => (b.status === 'Completed' || b.status === 'CheckedOut') && !b.settlementId).reduce((s, b) => s + b.price.total, 0);
  const paidOut = data.settlements.filter((s) => s.status === 'paid').reduce((s, x) => s + x.netPayable, 0);
  const waiting = data.settlements.filter((s) => s.status !== 'paid').reduce((s, x) => s + x.netPayable, 0);
  return (
    <>
      <PageHeader
        title="Đối soát & thanh toán đối tác"
        description="Doanh thu tính trên đơn đã hoàn thành. Thực nhận = doanh thu − hoa hồng nền tảng − khoản đã hoàn cho khách."
        actions={
          scope.kind === 'admin' ? (
            <Button onClick={() => setCreating(true)}>
              <Plus className="size-4" /> Tạo kỳ đối soát
            </Button>
          ) : undefined
        }
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard icon={Star} label="Đơn hoàn thành chưa đối soát" value={formatVND(unsettledGross)} hint={`${accrued.length} khoản hoa hồng tạm tính`} />
        <StatCard icon={Bell} tone="info" label="Chờ chi trả" value={formatVND(waiting)} />
        <StatCard icon={CheckCheck} tone="gold" label="Đã chi trả" value={formatVND(paidOut)} />
      </div>
      <DataTable data={data.settlements} columns={columns} empty="Chưa có kỳ đối soát" searchText={scope.kind === 'admin' ? (s) => data.partners.get(s.partnerId)?.businessName ?? '' : undefined} searchPlaceholder="Tên đối tác…" />
      {scope.kind === 'admin' && <CreateSettlementDialog open={creating} onOpenChange={setCreating} partners={[...data.partners.values()].filter((p) => p.status === 'approved')} onSubmit={(pid2, from, to) => run(() => createSettlement(pid2, from, to, actor), 'Đã tạo kỳ đối soát')} />}
      {advancing && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setAdvancing(null)}
          title={advancing.status === 'draft' ? 'Chốt số liệu kỳ đối soát?' : `Xác nhận đã chuyển ${formatVND(advancing.netPayable)} cho đối tác?`}
          description={advancing.status === 'draft' ? 'Sau khi chốt, đối tác nhìn thấy số liệu chính thức.' : 'Chỉ xác nhận sau khi đã chuyển khoản.'}
          pending={pending}
          onConfirm={async () => {
            if ((await run(() => advanceSettlement(advancing.id, actor), 'Đã cập nhật kỳ đối soát')) !== undefined) setAdvancing(null);
          }}
        />
      )}
    </>
  );
}

function CreateSettlementDialog({ open, onOpenChange, partners, onSubmit }: { open: boolean; onOpenChange: (v: boolean) => void; partners: { id: string; businessName: string }[]; onSubmit: (pid: string, from: string, to: string) => Promise<unknown> }) {
  const today = todayISO();
  const [pid, setPid] = useState(partners[0]?.id ?? '');
  // Mặc định: trọn tháng trước
  const [from, setFrom] = useState(addMonths(`${today.slice(0, 7)}-01`, -1));
  const [to, setTo] = useState(addDays(`${today.slice(0, 7)}-01`, -1));
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="Tạo kỳ đối soát"
      description="Gom các đơn đã hoàn thành trong kỳ và chưa thuộc kỳ đối soát nào."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button disabled={!pid} onClick={async () => (await onSubmit(pid, from, to)) !== undefined && onOpenChange(false)}>
            Tạo kỳ
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Đối tác">
          {(p) => (
            <Select {...p} value={pid} onChange={(e) => setPid(e.target.value)}>
              {partners.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.businessName}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Từ ngày">{(p) => <Input {...p} type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />}</Field>
          <Field label="Đến ngày">{(p) => <Input {...p} type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} />}</Field>
        </div>
      </div>
    </Modal>
  );
}

/* ============================== THÔNG BÁO ============================== */
export function NotificationsPage({ audience }: { audience: 'admin' | 'partner' }) {
  const notes = useNotifications(audience);
  const user = useAuthStore((s) => s.user);
  const [filter, setFilter] = useState<'all' | 'unread'>('unread');
  const list = notes.filter((n) => filter === 'all' || !n.read);
  const unread = notes.filter((n) => !n.read);
  return (
    <>
      <PageHeader
        title="Thông báo"
        description={user ? `${unread.length} thông báo chưa đọc` : undefined}
        actions={
          unread.length > 0 ? (
            <Button variant="outline" onClick={() => markNotificationsRead(unread.map((n) => n.id))}>
              <CheckCheck className="size-4" /> Đánh dấu đã đọc tất cả
            </Button>
          ) : undefined
        }
      />
      <div className="mb-4">
        <FilterSelect
          label="Lọc"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'unread', label: 'Chưa đọc' },
            { value: 'all', label: 'Tất cả' },
          ]}
        />
      </div>
      <Panel padded={false}>
        {list.length === 0 ? (
          <p className="p-8 text-center text-[14px] text-muted">Không có thông báo{filter === 'unread' ? ' chưa đọc' : ''}.</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((n) => {
              const body = (
                <>
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-promo')} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-[14.5px]', n.read ? 'text-ink' : 'font-semibold text-navy')}>{n.title}</span>
                    <span className="block text-[13.5px] text-muted">{n.message}</span>
                  </span>
                  <span className="shrink-0 text-[12.5px] text-muted">{formatDateTime(n.createdAt)}</span>
                </>
              );
              return (
                <li key={n.id}>
                  {n.link ? (
                    <Link to={n.link} onClick={() => !n.read && markNotificationsRead([n.id])} className="flex gap-3 px-4 py-3 hover:bg-admin/60 sm:px-5">
                      {body}
                    </Link>
                  ) : (
                    <button type="button" onClick={() => !n.read && markNotificationsRead([n.id])} className="flex w-full gap-3 px-4 py-3 text-left hover:bg-admin/60 sm:px-5">
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}
