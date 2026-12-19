import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertCircle, ArrowRight, CalendarCheck, ClipboardList, Coins, Handshake, MessageSquareText, Receipt, Star, TrendingUp } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { useAuthStore } from '@/stores/authStore';
import { Badge } from '@/components/ui/primitives';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { isGross, revenueByMonth } from '@/services/financeService';
import { BOOKING_STATUS_LABEL, BOOKING_STATUS_TONE, SERVICE_KIND_LABEL } from '@/constants/labels';
import type { ServiceKind } from '@/types/models';
import { addDays, formatDate, todayISO } from '@/utils/date';
import { formatVND } from '@/utils/format';
import { PageHeader, Panel, StatCard } from '@/backoffice/ui';

const TEAL = '#075E60';
const compact = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(1).replace('.', ',')} tỷ` : v >= 1e6 ? `${Math.round(v / 1e6)} tr` : v >= 1e3 ? `${Math.round(v / 1e3)} N` : String(v));

function ChartTip({ active, payload, label, unit }: { active?: boolean; payload?: { value: number }[]; label?: string; unit: 'money' | 'count' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[10px] border border-line bg-white px-3 py-2 text-[13px] shadow-soft">
      <p className="text-muted">{label}</p>
      <p className="font-semibold text-navy tabular">{unit === 'money' ? formatVND(payload[0].value) : `${payload[0].value} đơn`}</p>
    </div>
  );
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const today = todayISO();
  const data = useLive(async () => {
    const [bookings, payments, refunds, leads, partners, reviews, complaints] = await Promise.all([
      db.bookings.toArray(),
      db.payments.where('status').equals('awaiting_verification').toArray(),
      db.refunds.where('status').equals('pending').toArray(),
      db.leads.where('status').equals('new').toArray(),
      db.partners.toArray(),
      db.reviews.where('status').equals('reported').count(),
      db.complaints.toArray(),
    ]);
    return { bookings, payments, refunds, leads, partners, reviews, complaints: complaints.filter((c) => c.status === 'open' || c.status === 'in_progress').length };
  }, []);
  const [showTable, setShowTable] = useState(false);

  const stats = useMemo(() => {
    if (!data) return null;
    const rate = new Map(data.partners.map((p) => [p.id, p.commissionRate]));
    const months = revenueByMonth(data.bookings, (b) => rate.get(b.partnerId) ?? 0.12, 12, today);
    const month = today.slice(0, 7);
    const thisMonth = data.bookings.filter((b) => b.createdAt.slice(0, 7) === month && isGross(b));
    const week = addDays(today, 7);
    const upcoming = data.bookings.filter((b) => (b.status === 'Confirmed' || b.status === 'Pending') && b.startDate >= today && b.startDate <= week).sort((a, b) => a.startDate.localeCompare(b.startDate));
    const kinds = (Object.keys(SERVICE_KIND_LABEL) as ServiceKind[]).map((k) => ({ label: SERVICE_KIND_LABEL[k], value: data.bookings.filter((b) => b.kind === k && isGross(b)).length })).sort((a, b) => b.value - a.value);
    return {
      months: months.map((m) => ({ ...m, label: `${m.key.slice(5)}/${m.key.slice(2, 4)}` })),
      monthGross: thisMonth.reduce((s, b) => s + b.price.total, 0),
      monthCount: thisMonth.length,
      pending: data.bookings.filter((b) => b.status === 'Pending'),
      changes: data.bookings.filter((b) => b.changeRequest?.status === 'pending'),
      upcoming,
      kinds,
      collected: data.bookings.reduce((s, b) => s + b.paidAmount, 0),
    };
  }, [data, today]);

  if (!data || !stats) return <PageSkeleton />;
  const todo = [
    { n: stats.pending.length, label: 'đơn chờ xác nhận', to: '/quan-tri/don-hang?loc=pending', icon: ClipboardList },
    { n: data.payments.length, label: 'chuyển khoản chờ đối soát', to: '/quan-tri/thanh-toan', icon: Receipt },
    { n: data.refunds.length, label: 'yêu cầu hoàn tiền', to: '/quan-tri/thanh-toan?tab=hoan-tien', icon: Coins },
    { n: stats.changes.length, label: 'yêu cầu đổi lịch', to: '/quan-tri/don-hang?loc=attention', icon: CalendarCheck },
    { n: data.leads.length, label: 'yêu cầu tư vấn mới', to: '/quan-tri/tu-van', icon: MessageSquareText },
    { n: data.partners.filter((p) => p.status === 'pending').length, label: 'đối tác chờ duyệt', to: '/quan-tri/doi-tac', icon: Handshake },
    { n: data.reviews, label: 'đánh giá bị báo cáo', to: '/quan-tri/danh-gia', icon: Star },
    { n: data.complaints, label: 'khiếu nại đang mở', to: '/quan-tri/don-hang?loc=attention', icon: AlertCircle },
  ].filter((t) => t.n > 0);

  return (
    <>
      <PageHeader title={`Xin chào, ${user?.fullName ?? ''}`} description={`Hôm nay ${formatDate(today)} · số liệu tính trên dữ liệu đang lưu trong hệ thống.`} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={TrendingUp} label="Giá trị đặt trong tháng" value={formatVND(stats.monthGross)} hint={`${stats.monthCount} đơn mới`} />
        <StatCard icon={Coins} tone="gold" label="Đã thu (luỹ kế)" value={formatVND(stats.collected)} hint="Gồm cọc và thanh toán đủ" />
        <StatCard icon={ClipboardList} tone="warning" label="Chờ xác nhận" value={stats.pending.length} to="/quan-tri/don-hang?loc=pending" hint="Đơn chờ nhà cung cấp" />
        <StatCard icon={Receipt} tone="info" label="Chờ đối soát" value={data.payments.length} to="/quan-tri/thanh-toan" hint="Chuyển khoản khách đã báo" />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel
          title="Giá trị đặt dịch vụ 12 tháng"
          actions={
            <button type="button" onClick={() => setShowTable((v) => !v)} className="text-[13.5px] font-medium text-teal hover:underline" aria-expanded={showTable}>
              {showTable ? 'Xem biểu đồ' : 'Xem bảng số liệu'}
            </button>
          }
        >
          {showTable ? (
            <div className="max-h-[300px] overflow-auto">
              <table className="w-full text-[14px]">
                <thead className="text-left text-[12.5px] text-muted">
                  <tr>
                    <th className="py-1.5 font-medium">Tháng</th>
                    <th className="py-1.5 text-right font-medium">Số đơn</th>
                    <th className="py-1.5 text-right font-medium">Giá trị đặt</th>
                    <th className="py-1.5 text-right font-medium">Hoa hồng (đã hoàn thành)</th>
                  </tr>
                </thead>
                <tbody className="tabular">
                  {stats.months.map((m) => (
                    <tr key={m.key} className="border-t border-line">
                      <td className="py-1.5">{m.label}</td>
                      <td className="py-1.5 text-right">{m.bookings}</td>
                      <td className="py-1.5 text-right">{formatVND(m.gross)}</td>
                      <td className="py-1.5 text-right">{formatVND(m.commission)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="h-[280px]" role="img" aria-label={`Biểu đồ cột giá trị đặt dịch vụ theo tháng, cao nhất ${formatVND(Math.max(...stats.months.map((m) => m.gross)))}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.months} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="28%">
                  <CartesianGrid vertical={false} stroke="#E3E9E9" />
                  <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#CFD9D9' }} tick={{ fontSize: 12, fill: '#66777D' }} />
                  <YAxis tickFormatter={compact} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#66777D' }} width={52} />
                  <Tooltip cursor={{ fill: '#EAF5F3' }} content={<ChartTip unit="money" />} />
                  <Bar dataKey="gross" fill={TEAL} radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="mt-2 text-[12.5px] text-muted">Tính theo ngày sử dụng dịch vụ, không gồm đơn huỷ / từ chối.</p>
        </Panel>

        <Panel title="Việc cần làm">
          {todo.length === 0 ? (
            <p className="py-6 text-center text-[14px] text-muted">Không có việc tồn đọng.</p>
          ) : (
            <ul className="divide-y divide-line">
              {todo.map((t) => (
                <li key={t.label}>
                  <Link to={t.to} className="group flex items-center gap-3 py-3 text-[14.5px]">
                    <t.icon className="size-5 text-muted" aria-hidden />
                    <span className="flex-1">
                      <strong className="tabular text-navy">{t.n}</strong> {t.label}
                    </span>
                    <ArrowRight className="size-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-teal" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Khách đến trong 7 ngày tới" actions={<Link to="/quan-tri/don-hang?loc=upcoming" className="text-[13.5px] font-medium text-teal hover:underline">Tất cả</Link>} padded={false}>
          {stats.upcoming.length === 0 ? (
            <p className="p-5 text-[14px] text-muted">Không có lịch trong 7 ngày tới.</p>
          ) : (
            <ul className="divide-y divide-line">
              {stats.upcoming.slice(0, 8).map((b) => (
                <li key={b.id}>
                  <Link to={`/quan-tri/don-hang/${b.code}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-[14px] hover:bg-admin/60 sm:px-5">
                    <span className="w-[86px] shrink-0 font-semibold tabular text-navy">{formatDate(b.startDate).slice(0, 5)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{b.serviceSnapshot.name}</span>
                      <span className="block truncate text-[12.5px] text-muted">
                        {b.code} · {b.guest.fullName}
                      </span>
                    </span>
                    <Badge tone={BOOKING_STATUS_TONE[b.status]}>{BOOKING_STATUS_LABEL[b.status]}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Đơn theo loại dịch vụ">
          <div className="h-[240px]" role="img" aria-label={`Số đơn theo loại dịch vụ: ${stats.kinds.map((k) => `${k.label} ${k.value}`).join(', ')}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.kinds} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }} barCategoryGap="30%">
                <XAxis type="number" hide allowDecimals={false} />
                <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12.5, fill: '#172B32' }} width={96} />
                <Tooltip cursor={{ fill: '#EAF5F3' }} content={<ChartTip unit="count" />} />
                <Bar dataKey="value" fill={TEAL} radius={[0, 4, 4, 0]} maxBarSize={22} label={{ position: 'right', fontSize: 12, fill: '#66777D' }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </>
  );
}
