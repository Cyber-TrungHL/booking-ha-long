import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCheck, Plus, Star } from 'lucide-react';
import { db } from '@/database/db';
import { useAsyncAction, useLive, useNotifications } from '@/hooks/useData';
import { useActor, useAuthStore } from '@/stores/authStore';
import { Badge, Tabs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/overlay';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { markNotificationsRead } from '@/services/core';
import { moderateReview, replyReview, reportReview } from '@/services/catalogService';
import { advanceSettlement, createSettlement } from '@/services/financeService';
import { SERVICE_KIND_LABEL, TRAVELER_TYPE_LABEL } from '@/constants/labels';
import type { Review, Settlement } from '@/types/models';
import { addDays, addMonths, formatDate, formatDateTime, isoDateTimeToLocalDate, todayISO } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';
import { ConfirmDialog, DataTable, Figures, PageHeader, Thumb } from './ui';

type Scope = { kind: 'admin' } | { kind: 'partner'; partnerId: string };

/* ============================== ĐÁNH GIÁ ============================== */
export function ReviewsManagePage({ scope }: { scope: Scope }) {
  const actor = useActor();
  const { run, attempt, pending } = useAsyncAction();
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
    const services = new Map([...props, ...cruises, ...acts, ...combos].map((x) => [x.id, { name: x.name, image: x.images[0]?.src }]));
    return { reviews: reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt)), replies: new Map(replies.map((r) => [r.reviewId, r])), services };
  }, [pid]);
  const [tab, setTab] = useState<'all' | 'unreplied' | 'reported' | 'hidden' | 'low'>(scope.kind === 'admin' ? 'reported' : 'unreplied');
  const [replying, setReplying] = useState<Review | null>(null);
  const [reporting, setReporting] = useState<Review | null>(null);
  if (!data) return <PageSkeleton />;
  const inTab = (r: Review, t: typeof tab) =>
    t === 'unreplied' ? !data.replies.has(r.id) && r.status === 'published' : t === 'reported' ? r.status === 'reported' : t === 'hidden' ? r.status === 'hidden' : t === 'low' ? r.rating <= 3 : true;
  const list = data.reviews.filter((r) => inTab(r, tab));
  const stars = [5, 4, 3, 2, 1].map((n) => ({ n, count: data.reviews.filter((r) => Math.round(r.rating) === n).length }));
  const avg = data.reviews.length ? data.reviews.reduce((s, r) => s + r.rating, 0) / data.reviews.length : 0;
  const replied = data.reviews.filter((r) => data.replies.has(r.id)).length;
  return (
    <>
      <PageHeader title="Đánh giá của khách" description={scope.kind === 'admin' ? 'Kiểm duyệt đánh giá bị báo cáo. Đánh giá chỉ được viết sau khi khách hoàn thành dịch vụ.' : 'Phản hồi đánh giá để khách sau thấy bạn lắng nghe.'} />
      <div className="office-panel office-rate mb-6">
        <p>
          <span className="block font-serif text-[56px] font-medium leading-none text-navy">{avg ? avg.toFixed(1).replace('.', ',') : '—'}</span>
          <span className="mt-2 block text-[14.5px] text-muted">trên 5, từ {data.reviews.length} đánh giá</span>
        </p>
        <ul className="space-y-1.5" aria-label="Số đánh giá theo mức sao">
          {stars.map((s) => (
            <li key={s.n} className="office-rate-row">
              <span className="text-muted">{s.n} sao</span>
              <span className="office-rate-track" aria-hidden>
                <span style={{ width: `${data.reviews.length ? (s.count / data.reviews.length) * 100 : 0}%` }} />
              </span>
              <span className="text-right font-bold text-navy tabular">{s.count}</span>
            </li>
          ))}
        </ul>
        <dl className="flex gap-10 sm:justify-end">
          <div>
            <dt className="text-[14.5px] text-muted">Đã phản hồi</dt>
            <dd className="office-num mt-0.5">
              {replied}/{data.reviews.length}
            </dd>
          </div>
          <div>
            <dt className="text-[14.5px] text-muted">Bị báo cáo</dt>
            <dd className="office-num mt-0.5">{data.reviews.filter((r) => r.status === 'reported').length}</dd>
          </div>
        </dl>
      </div>
      <Tabs
        className="mb-5"
        ariaLabel="Lọc đánh giá"
        value={tab}
        onChange={setTab}
        items={(
          [
            { value: 'unreplied', label: 'Chưa phản hồi' },
            { value: 'reported', label: 'Bị báo cáo' },
            { value: 'low', label: 'Từ 3 sao trở xuống' },
            { value: 'hidden', label: 'Đã ẩn' },
            { value: 'all', label: 'Tất cả' },
          ] as const
        ).map((t) => ({ ...t, count: data.reviews.filter((r) => inTab(r, t.value)).length }))}
      />
      {list.length === 0 ? (
        <p className="office-panel px-6 py-14 text-center text-[15px] text-muted">{tab === 'reported' ? 'Không có đánh giá nào bị báo cáo.' : tab === 'unreplied' ? 'Bạn đã phản hồi hết các đánh giá.' : 'Không có đánh giá trong mục này.'}</p>
      ) : (
        <ul className="space-y-4">
          {list.map((r) => {
            const reply = data.replies.get(r.id);
            return (
              <li key={r.id} className="office-panel office-review">
                <Thumb src={data.services.get(r.serviceId)?.image} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[17px] font-bold leading-snug text-navy">{r.title || `Đánh giá của ${r.authorName}`}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14.5px] text-muted">
                        <span className="inline-flex items-center gap-1 font-bold text-navy">
                          <Star className="size-4 fill-gold text-gold" aria-hidden />
                          {r.rating}/5
                        </span>
                        <span className="font-semibold text-ink">{r.authorName}</span>
                        <span>
                          {TRAVELER_TYPE_LABEL[r.travelerType]}, {formatDate(r.stayDate)}
                        </span>
                        {r.isDemo && <Badge>Đánh giá mẫu</Badge>}
                        {r.status !== 'published' && <Badge tone={r.status === 'reported' ? 'warning' : 'neutral'}>{r.status === 'reported' ? 'Bị báo cáo' : 'Đã ẩn'}</Badge>}
                      </p>
                      <p className="mt-0.5 text-[14.5px] text-muted">
                        {SERVICE_KIND_LABEL[r.serviceKind]} · {data.services.get(r.serviceId)?.name ?? r.serviceId}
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
                  <p className="mt-3 max-w-[75ch] text-[15.5px] leading-relaxed">{r.content}</p>
                  {r.reportReason && <p className="mt-3 rounded-[12px] bg-warning-50 px-4 py-2.5 text-[14.5px]">Lý do báo cáo: {r.reportReason}</p>}
                  {reply && (
                    <div className="mt-4 rounded-[14px] bg-mist px-4 py-3 text-[15px]">
                      <p className="text-[14px] font-bold text-teal">Cơ sở phản hồi ngày {formatDate(reply.updatedAt.slice(0, 10))}</p>
                      <p className="mt-0.5">{reply.content}</p>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <ReplyDialog review={replying} initial={replying ? (data.replies.get(replying.id)?.content ?? '') : ''} onClose={() => setReplying(null)} onSubmit={(text) => attempt(() => replyReview(replying!.id, text, actor), 'Đã đăng phản hồi')} />
      {reporting && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setReporting(null)}
          title="Báo cáo đánh giá vi phạm?"
          description="Quản trị viên sẽ xem xét. Đánh giá không bị ẩn chỉ vì điểm thấp."
          reason={{ label: 'Lý do (nội dung sai sự thật, xúc phạm, lộ thông tin cá nhân…)', required: true }}
          pending={pending}
          onConfirm={async (reason) => {
            if ((await attempt(() => reportReview(reporting.id, reason, actor), 'Đã gửi báo cáo'))) setReporting(null);
          }}
        />
      )}
    </>
  );
}

function ReplyDialog({ review, initial, onClose, onSubmit }: { review: Review | null; initial: string; onClose: () => void; onSubmit: (text: string) => Promise<boolean> }) {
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
              if (await onSubmit(text.trim())) onClose();
            }}
          >
            Đăng phản hồi
          </Button>
        </div>
      }
    >
      {review && <p className="mb-4 rounded-[12px] bg-admin p-3 text-[14.5px]">{review.content}</p>}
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
  const { attempt, pending } = useAsyncAction();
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
      { id: 'period', header: 'Kỳ', accessorFn: (s) => s.periodStart, cell: ({ row: { original: s } }) => <span className="whitespace-nowrap font-semibold text-navy">{formatDate(s.periodStart)} – {formatDate(s.periodEnd)}</span> },
      ...(scope.kind === 'admin' ? [{ id: 'partner', header: 'Đối tác', accessorFn: (s: Settlement) => data?.partners.get(s.partnerId)?.businessName ?? '', cell: ({ row }: { row: { original: Settlement } }) => data?.partners.get(row.original.partnerId)?.businessName ?? '—' } as ColumnDef<Settlement, unknown>] : []),
      { id: 'n', header: 'Số đơn', accessorFn: (s) => s.bookingIds.length },
      { id: 'gross', header: 'Doanh thu', accessorFn: (s) => s.grossAmount, cell: ({ row }) => <span className="tabular">{formatVND(row.original.grossAmount)}</span> },
      { id: 'cm', header: 'Hoa hồng', accessorFn: (s) => s.commissionAmount, cell: ({ row }) => <span className="tabular text-muted">−{formatVND(row.original.commissionAmount)}</span> },
      { id: 'rf', header: 'Hoàn tiền', accessorFn: (s) => s.refundAmount, cell: ({ row }) => <span className="tabular text-muted">{row.original.refundAmount ? `−${formatVND(row.original.refundAmount)}` : '0 ₫'}</span> },
      { id: 'net', header: 'Thực nhận', accessorFn: (s) => s.netPayable, cell: ({ row }) => <span className="whitespace-nowrap font-bold tabular text-navy">{formatVND(row.original.netPayable)}</span> },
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
      <Figures
        className="mb-6"
        items={[
          { label: 'Đơn hoàn thành chưa đối soát', value: formatVND(unsettledGross), hint: `${accrued.length} khoản hoa hồng tạm tính` },
          { label: 'Chờ chi trả', value: formatVND(waiting), hint: 'Các kỳ đã tạo, chưa chuyển tiền' },
          { label: 'Đã chi trả', value: formatVND(paidOut), hint: 'Tổng các kỳ đã chuyển tiền' },
        ]}
      />
      <DataTable
        data={data.settlements}
        columns={columns}
        empty={scope.kind === 'admin' ? 'Chưa có kỳ đối soát. Tạo kỳ đầu tiên để chốt số liệu với đối tác.' : 'Chưa có kỳ đối soát. Booking Hạ Long tạo kỳ sau mỗi tháng.'}
        card={(s) => (
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[16px] font-bold text-navy">
                  {formatDate(s.periodStart)} – {formatDate(s.periodEnd)}
                </p>
                <p className="text-[14.5px] text-muted">
                  {scope.kind === 'admin' ? `${data.partners.get(s.partnerId)?.businessName ?? '—'}, ` : ''}
                  {s.bookingIds.length} đơn
                </p>
              </div>
              <Badge tone={ST_LABEL[s.status].tone}>{ST_LABEL[s.status].label}</Badge>
            </div>
            <dl className="mt-3 space-y-1 text-[14.5px]">
              {[
                ['Doanh thu', formatVND(s.grossAmount)],
                ['Hoa hồng', `−${formatVND(s.commissionAmount)}`],
                ['Hoàn tiền', s.refundAmount ? `−${formatVND(s.refundAmount)}` : '0 ₫'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between text-muted">
                  <dt>{k}</dt>
                  <dd className="tabular">{v}</dd>
                </div>
              ))}
              <div className="flex justify-between pt-1 text-[16px] font-bold text-navy">
                <dt>Thực nhận</dt>
                <dd className="tabular">{formatVND(s.netPayable)}</dd>
              </div>
            </dl>
            {scope.kind === 'admin' && s.status !== 'paid' && (
              <Button variant="secondary" block className="mt-3" onClick={() => setAdvancing(s)}>
                {s.status === 'draft' ? 'Chốt kỳ' : 'Đã chi trả'}
              </Button>
            )}
          </div>
        )}
        searchText={scope.kind === 'admin' ? (s) => data.partners.get(s.partnerId)?.businessName ?? '' : undefined} searchPlaceholder="Tên đối tác…" />
      {scope.kind === 'admin' && <CreateSettlementDialog open={creating} onOpenChange={setCreating} partners={[...data.partners.values()].filter((p) => p.status === 'approved')} onSubmit={(pid2, from, to) => attempt(() => createSettlement(pid2, from, to, actor), 'Đã tạo kỳ đối soát')} />}
      {advancing && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setAdvancing(null)}
          title={advancing.status === 'draft' ? 'Chốt số liệu kỳ đối soát?' : `Xác nhận đã chuyển ${formatVND(advancing.netPayable)} cho đối tác?`}
          description={advancing.status === 'draft' ? 'Sau khi chốt, đối tác nhìn thấy số liệu chính thức.' : 'Chỉ xác nhận sau khi đã chuyển khoản.'}
          pending={pending}
          onConfirm={async () => {
            if ((await attempt(() => advanceSettlement(advancing.id, actor), 'Đã cập nhật kỳ đối soát'))) setAdvancing(null);
          }}
        />
      )}
    </>
  );
}

function CreateSettlementDialog({ open, onOpenChange, partners, onSubmit }: { open: boolean; onOpenChange: (v: boolean) => void; partners: { id: string; businessName: string }[]; onSubmit: (pid: string, from: string, to: string) => Promise<boolean> }) {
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
          <Button disabled={!pid} onClick={async () => (await onSubmit(pid, from, to)) && onOpenChange(false)}>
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
  const today = todayISO();
  const days = [...new Set(list.map((n) => isoDateTimeToLocalDate(n.createdAt)))];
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
      <Tabs
        className="mb-5"
        ariaLabel="Lọc thông báo"
        value={filter}
        onChange={setFilter}
        items={[
          { value: 'unread', label: 'Chưa đọc', count: unread.length },
          { value: 'all', label: 'Tất cả', count: notes.length },
        ]}
      />
      {list.length === 0 ? (
        <p className="office-panel px-6 py-14 text-center text-[15px] text-muted">{filter === 'unread' ? 'Bạn đã đọc hết thông báo.' : 'Chưa có thông báo. Đơn mới, thanh toán và đánh giá sẽ được báo ở đây.'}</p>
      ) : (
        <div className="max-w-[920px] space-y-6">
          {days.map((day) => (
            <section key={day} aria-labelledby={`tb-${day}`}>
              <h2 id={`tb-${day}`} className="office-h2 mb-3">
                {day === today ? 'Hôm nay' : day === addDays(today, -1) ? 'Hôm qua' : formatDate(day)}
              </h2>
              <ul className="office-panel divide-y divide-line overflow-hidden">
                {list
                  .filter((n) => isoDateTimeToLocalDate(n.createdAt) === day)
                  .map((n) => {
                    const cls = 'flex min-h-16 w-full items-start gap-4 px-4 py-4 text-left transition-colors hover:bg-mist/60 sm:px-6';
                    const body = (
                      <>
                        <span className={cn('mt-2 size-2.5 shrink-0 rounded-full', n.read ? 'bg-line-strong' : 'bg-sail')} aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className={cn('block text-[16px]', n.read ? 'text-ink' : 'font-bold text-navy')}>
                            {n.title}
                            {!n.read && <span className="sr-only"> (chưa đọc)</span>}
                          </span>
                          <span className="block text-[15px] text-muted">{n.message}</span>
                        </span>
                        <span className="shrink-0 pt-0.5 text-[14px] text-muted tabular">{formatDateTime(n.createdAt).slice(0, 5)}</span>
                      </>
                    );
                    return (
                      <li key={n.id}>
                        {n.link ? (
                          <Link to={n.link} onClick={() => !n.read && markNotificationsRead([n.id])} className={cls}>
                            {body}
                          </Link>
                        ) : (
                          <button type="button" onClick={() => !n.read && markNotificationsRead([n.id])} className={cls}>
                            {body}
                          </button>
                        )}
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
