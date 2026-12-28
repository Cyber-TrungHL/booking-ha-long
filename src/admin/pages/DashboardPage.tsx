import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { useAuthStore } from '@/stores/authStore';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { isGross, revenueByMonth } from '@/services/financeService';
import { SERVICE_KIND_LABEL } from '@/constants/labels';
import { BayCanvas } from '@/features/scene/BayCanvas';
import { MotionButton } from '@/features/scene/PageHero';
import { useScene3D } from '@/features/scene/scene3d';
import type { Booking, ServiceKind } from '@/types/models';
import { addDays, formatDate, todayISO } from '@/utils/date';
import { formatVND } from '@/utils/format';
import { Panel } from '@/backoffice/ui';
import { arrivalPlaces, ArrivalRow, centerOf } from '@/backoffice/arrivals';

const TEAL = '#075E60';
const compact = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(1).replace('.', ',')} tỷ` : v >= 1e6 ? `${Math.round(v / 1e6)} tr` : v >= 1e3 ? `${Math.round(v / 1e3)} N` : String(v));

function ChartTip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[12px] bg-white px-3.5 py-2.5 text-[14px] shadow-float">
      <p className="text-muted">Tháng {label}</p>
      <p className="font-bold text-navy tabular">{formatVND(payload[0].value)}</p>
    </div>
  );
}

/** Bản đồ vịnh thật với ghim tại nơi đón khách trong 7 ngày tới. Bấm ghim để lọc danh sách, rê vào một dòng để làm nổi ghim. */
function BayToday({ name, today, arrivals }: { name: string; today: string; arrivals: Booking[] }) {
  const { on } = useScene3D();
  const places = useLive(() => arrivalPlaces(arrivals), [arrivals]);
  const [place, setPlace] = useState<string | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const center = useMemo(() => centerOf(places ?? []), [places]);
  const picked = places?.find((p) => p.id === place);
  const list = picked ? arrivals.filter((b) => picked.ids.includes(b.id)) : arrivals;
  return (
    <section className="office-bay" aria-labelledby="office-hello">
      <div className="office-bay-map">
        {places && <BayCanvas key={places.map((p) => p.name).join()} route={null} at={center} pins={places.length ? places : undefined} hot={hot} onPick={setPlace} panel poster={!on} />}
        <MotionButton className="office-motion" />
      </div>
      <div className="office-bay-panel">
        <h1 id="office-hello" className="office-title">
          <span className="block">Xin chào,</span> {name}
        </h1>
        <p className="mt-2 text-[15px] text-muted">
          {arrivals.length ? (
            <>
              <strong className="text-navy">{arrivals.length} lượt khách</strong> đến trong 7 ngày tới, tính từ hôm nay {formatDate(today)}.
            </>
          ) : (
            `Hôm nay ${formatDate(today)}. Chưa có khách đến trong 7 ngày tới.`
          )}
        </p>
        {picked && (
          <button type="button" onClick={() => setPlace(null)} className="mt-3 self-start text-[14px] font-semibold text-teal hover:underline">
            Đang xem {picked.name}. Xem tất cả
          </button>
        )}
        <ul className="office-bay-list mt-3">
          {list.slice(0, 8).map((b) => (
            <li key={b.id}>
              <ArrivalRow b={b} to={`/quan-tri/don-hang/${b.code}`} today={today} lead="service" onHot={(v) => setHot(v ? (places?.find((p) => p.ids.includes(b.id))?.id ?? null) : null)} />
            </li>
          ))}
        </ul>
        <Link to="/quan-tri/don-hang?loc=upcoming" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[14.5px] font-bold text-teal hover:underline">
          Tất cả đơn sắp diễn ra <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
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
    const kinds = (Object.keys(SERVICE_KIND_LABEL) as ServiceKind[]).map((k) => ({ kind: k, label: SERVICE_KIND_LABEL[k], value: data.bookings.filter((b) => b.kind === k && isGross(b)).length })).sort((a, b) => b.value - a.value);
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
    { n: stats.pending.length, label: 'đơn chờ xác nhận', to: '/quan-tri/don-hang?loc=pending' },
    { n: data.payments.length, label: 'chuyển khoản chờ đối soát', to: '/quan-tri/thanh-toan' },
    { n: data.refunds.length, label: 'yêu cầu hoàn tiền', to: '/quan-tri/thanh-toan?tab=hoan-tien' },
    { n: stats.changes.length, label: 'yêu cầu đổi lịch', to: '/quan-tri/don-hang?loc=attention' },
    { n: data.leads.length, label: 'yêu cầu tư vấn mới', to: '/quan-tri/tu-van' },
    { n: data.partners.filter((p) => p.status === 'pending').length, label: 'đối tác chờ duyệt', to: '/quan-tri/doi-tac' },
    { n: data.reviews, label: 'đánh giá bị báo cáo', to: '/quan-tri/danh-gia' },
    { n: data.complaints, label: 'khiếu nại đang mở', to: '/quan-tri/don-hang?loc=attention' },
  ].filter((t) => t.n > 0);
  const top = Math.max(1, ...stats.kinds.map((k) => k.value));

  return (
    <>
      <BayToday name={user?.fullName ?? ''} today={today} arrivals={stats.upcoming} />
      <nav className="dock office-dock" data-titled="true" aria-labelledby="office-todo">
        <h2 id="office-todo" className="office-dock-title">
          Việc cần làm
        </h2>
        {todo.length === 0 ? (
          <p className="px-4 py-3 text-[15px] text-muted">Không có việc tồn đọng.</p>
        ) : (
          <ul className="office-dock-row">
            {todo.map((t) => (
              <li key={t.label} className="contents">
                <Link to={t.to} className="office-dock-item">
                  <span className="office-num block">{t.n}</span>
                  <span className="mt-0.5 block text-[14.5px] text-muted">{t.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </nav>

      <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Panel
          title="Giá trị đặt dịch vụ 12 tháng"
          actions={
            <button type="button" onClick={() => setShowTable((v) => !v)} className="min-h-10 text-[14.5px] font-bold text-teal hover:underline" aria-expanded={showTable}>
              {showTable ? 'Xem biểu đồ' : 'Xem bảng số liệu'}
            </button>
          }
        >
          <dl className="mb-5 flex flex-wrap gap-x-12 gap-y-4">
            {[
              { label: 'Đặt trong tháng này', value: formatVND(stats.monthGross), sub: `${stats.monthCount} đơn mới` },
              { label: 'Đã thu từ trước đến nay', value: formatVND(stats.collected), sub: 'Gồm cọc và thanh toán đủ' },
            ].map((f) => (
              <div key={f.label}>
                <dt className="text-[14.5px] text-muted">{f.label}</dt>
                <dd>
                  <span className="office-num mt-0.5 block">{f.value}</span>
                  <span className="block text-[14px] text-muted">{f.sub}</span>
                </dd>
              </div>
            ))}
          </dl>
          {showTable ? (
            <div className="max-h-[300px] overflow-auto">
              <table className="w-full text-[14.5px]">
                <thead className="text-left text-[13.5px] text-muted">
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
                  <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#CFD9D9' }} tick={{ fontSize: 13, fill: '#66777D' }} />
                  <YAxis tickFormatter={compact} tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: '#66777D' }} width={52} />
                  <Tooltip cursor={{ fill: '#EAF5F3' }} content={<ChartTip />} />
                  <Bar dataKey="gross" fill={TEAL} radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="mt-3 text-[14px] text-muted">Biểu đồ tính theo ngày sử dụng dịch vụ, không gồm đơn huỷ / từ chối.</p>
        </Panel>

        <Panel title="Đơn theo loại dịch vụ">
          <ul>
            {stats.kinds.map((k) => (
              <li key={k.kind}>
                <Link to={`/quan-tri/don-hang?loc=all&loai=${k.kind}`} className="office-bar">
                  <span className="text-ink">{k.label}</span>
                  <span className="office-bar-fill" style={{ width: `${(k.value / top) * 100}%`, minWidth: k.value ? undefined : 0 }} aria-hidden />
                  <span className="text-right font-bold text-navy tabular">{k.value}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[14px] text-muted">Không gồm đơn huỷ hoặc bị từ chối. Bấm một dòng để xem các đơn.</p>
        </Panel>
      </div>
    </>
  );
}
