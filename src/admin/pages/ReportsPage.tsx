import { useMemo, useState, type CSSProperties } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Button } from '@/components/ui/button';
import { isGross, isRevenue, revenueByMonth } from '@/services/financeService';
import { commissionFor } from '@/services/pricing';
import { SERVICE_KIND_LABEL } from '@/constants/labels';
import type { Booking, ServiceKind } from '@/types/models';
import { addMonths, formatMonthKey, monthKey, todayISO } from '@/utils/date';
import { exportCSV, formatNumber, formatPercent, formatVND } from '@/utils/format';
import { Figures, FilterSelect, PageHeader, Panel, Thumb } from '@/backoffice/ui';
import '@/styles/office-content.css';

const TEAL = '#075E60';
const short = (v: number) => v.toFixed(1).replace(/\.0$/, '').replace('.', ',');
const compact = (v: number) => (v >= 1e9 ? `${short(v / 1e9)} tỷ` : v >= 1e6 ? `${short(v / 1e6)} tr` : v >= 1e3 ? `${Math.round(v / 1e3)} N` : String(v));
type Measure = 'gross' | 'revenue' | 'commission';
const MEASURE_LABEL: Record<Measure, string> = { gross: 'Giá trị đặt', revenue: 'Doanh thu hoàn thành', commission: 'Hoa hồng nền tảng' };

function Tip({ active, payload, measure }: { active?: boolean; payload?: { value: number; payload: { key: string; bookings: number } }[]; measure: Measure }) {
  if (!active || !payload?.length) return null;
  const { key, bookings } = payload[0].payload;
  return (
    <div className="rounded-[12px] bg-white px-3.5 py-2.5 text-[14px] shadow-float">
      <p className="text-[15px] font-bold tabular text-navy">{formatVND(payload[0].value)}</p>
      <p className="text-muted">
        {MEASURE_LABEL[measure]}, tháng {Number(key.slice(5))}/{key.slice(0, 4)}
      </p>
      <p className="text-muted">{bookings} đơn</p>
    </div>
  );
}

interface Agg {
  key: string;
  label: string;
  image?: string;
  bookings: number;
  gross: number;
  revenue: number;
  commission: number;
  cancelled: number;
}

export default function ReportsPage() {
  const today = todayISO();
  const [months, setMonths] = useState<'3' | '6' | '12'>('12');
  const [measure, setMeasure] = useState<Measure>('gross');
  const [table, setTable] = useState(false);
  const data = useLive(async () => {
    const [bookings, partners, commissions] = await Promise.all([db.bookings.toArray(), db.partners.toArray(), db.commissions.toArray()]);
    return { bookings, partners, commissions };
  }, []);

  const stats = useMemo(() => {
    if (!data) return null;
    const n = Number(months);
    const from = `${monthKey(addMonths(`${today.slice(0, 7)}-01`, -(n - 1)))}-01`;
    const inRange = data.bookings.filter((b) => b.startDate >= from && b.startDate.slice(0, 7) <= today.slice(0, 7));
    const partnerRate = new Map(data.partners.map((p) => [p.id, p.commissionRate]));
    const bookedRate = new Map(data.commissions.map((c) => [c.bookingId, c.rate]));
    const rate = (b: Booking) => bookedRate.get(b.id) ?? partnerRate.get(b.partnerId) ?? 0.12;
    const series = revenueByMonth(data.bookings, rate, n, today).map((m) => ({ ...m, label: formatMonthKey(m.key) }));
    const group = (keyOf: (b: Booking) => string, labelOf: (k: string) => string) => {
      const map = new Map<string, Agg>();
      for (const b of inRange) {
        const k = keyOf(b);
        const a = map.get(k) ?? { key: k, label: labelOf(k), bookings: 0, gross: 0, revenue: 0, commission: 0, cancelled: 0 };
        if (isGross(b)) {
          a.bookings += 1;
          a.gross += b.price.total;
        } else a.cancelled += 1;
        if (isRevenue(b)) {
          a.revenue += b.price.total;
          a.commission += commissionFor(b.price.total, rate(b));
        }
        map.set(k, a);
      }
      return [...map.values()].sort((x, y) => y.gross - x.gross);
    };
    const byKind = group((b) => b.kind, (k) => SERVICE_KIND_LABEL[k as ServiceKind]);
    const byPartner = group((b) => b.partnerId, (k) => data.partners.find((p) => p.id === k)?.businessName ?? k);
    const byProduct = group((b) => b.serviceId, (k) => inRange.find((b) => b.serviceId === k)?.serviceSnapshot.name ?? k)
      .slice(0, 10)
      .map((a) => ({ ...a, image: inRange.find((b) => b.serviceId === a.key)?.serviceSnapshot.image }));
    const total = byKind.reduce((s, a) => ({ bookings: s.bookings + a.bookings, gross: s.gross + a.gross, revenue: s.revenue + a.revenue, commission: s.commission + a.commission, cancelled: s.cancelled + a.cancelled }), { bookings: 0, gross: 0, revenue: 0, commission: 0, cancelled: 0 });
    return { series, byKind, byPartner, byProduct, total, from };
  }, [data, months, today]);

  if (!stats) return <PageSkeleton />;
  const { total } = stats;
  const cancelRate = total.bookings + total.cancelled ? total.cancelled / (total.bookings + total.cancelled) : 0;
  const csv = () =>
    exportCSV(
      `bao-cao-doanh-thu-${today}.csv`,
      stats.byPartner.map((a) => ({ 'Đối tác': a.label, 'Số đơn': a.bookings, 'Giá trị đặt': a.gross, 'Doanh thu hoàn thành': a.revenue, 'Hoa hồng': a.commission, 'Đơn huỷ/từ chối': a.cancelled })),
    );

  const peak = stats.series.reduce((best, m, i) => (m[measure] > stats.series[best][measure] ? i : best), 0);

  return (
    <>
      <PageHeader
        title="Báo cáo doanh thu"
        description="Giá trị đặt gồm mọi đơn chưa huỷ; doanh thu và hoa hồng chỉ tính đơn đã hoàn thành. Tính theo ngày sử dụng dịch vụ."
        actions={
          <>
            <FilterSelect
              label="Khoảng thời gian"
              value={months}
              onChange={setMonths}
              options={[
                { value: '3', label: '3 tháng gần nhất' },
                { value: '6', label: '6 tháng gần nhất' },
                { value: '12', label: '12 tháng gần nhất' },
              ]}
            />
            <Button variant="outline" onClick={csv}>
              <Download className="size-4" /> Xuất CSV theo đối tác
            </Button>
          </>
        }
      />
      <Figures
        className="oc-figures"
        items={[
          { label: 'Giá trị đặt', value: formatVND(total.gross), hint: `${total.bookings} đơn` },
          { label: 'Doanh thu hoàn thành', value: formatVND(total.revenue), hint: total.gross ? `${formatPercent(total.revenue / total.gross)} giá trị đặt` : undefined },
          { label: 'Hoa hồng nền tảng', value: formatVND(total.commission), hint: total.revenue ? `${formatPercent(total.commission / total.revenue, 1)} doanh thu` : undefined },
          { label: 'Tỷ lệ huỷ / từ chối', value: formatPercent(cancelRate, 1), hint: `${total.cancelled} đơn` },
        ]}
      />

      <Panel
        className="mt-5"
        title={`${MEASURE_LABEL[measure]} theo tháng`}
        actions={
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button type="button" onClick={() => setTable((v) => !v)} className="min-h-11 text-[14.5px] font-bold text-teal hover:underline" aria-expanded={table}>
              {table ? (
                'Xem biểu đồ'
              ) : (
                <>
                  Xem bảng<span className="max-sm:hidden"> số liệu</span>
                </>
              )}
            </button>
            <FilterSelect label="Chỉ số" value={measure} onChange={setMeasure} options={(Object.keys(MEASURE_LABEL) as Measure[]).map((m) => ({ value: m, label: MEASURE_LABEL[m] }))} />
          </div>
        }
      >
        {table ? (
          <>
            <table className="oc-figures-table">
              <caption className="mb-1 text-left text-[14px] text-muted">Đơn vị: đồng</caption>
              <thead>
                <tr>
                  <th scope="col">Tháng</th>
                  <th scope="col" className="max-sm:hidden">
                    Số đơn
                  </th>
                  <th scope="col">Giá trị đặt</th>
                  <th scope="col">Doanh thu</th>
                  <th scope="col">Hoa hồng</th>
                </tr>
              </thead>
              <tbody>
                {stats.series.map((m) => (
                  <tr key={m.key}>
                    <th scope="row">
                      {m.label}
                      <span className="block font-normal text-muted sm:hidden">{m.bookings} đơn</span>
                    </th>
                    <td className="max-sm:hidden">{m.bookings}</td>
                    <td>{formatNumber(m.gross)}</td>
                    <td>{formatNumber(m.revenue)}</td>
                    <td>{formatNumber(m.commission)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <div className="h-[320px]" role="img" aria-label={`Biểu đồ cột ${MEASURE_LABEL[measure].toLowerCase()} theo tháng, cao nhất ${formatVND(stats.series[peak][measure])} ở ${stats.series[peak].label}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.series} margin={{ top: 26, right: 24, left: 0, bottom: 0 }} barCategoryGap="24%">
                <CartesianGrid vertical={false} stroke="#E3E9E9" />
                <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#CFD9D9' }} tick={{ fontSize: 13, fill: '#66777D' }} tickMargin={6} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: '#66777D' }} width={52} />
                <Tooltip cursor={{ fill: '#EAF5F3', stroke: 'none' }} content={<Tip measure={measure} />} />
                <Bar dataKey={measure} fill={TEAL} radius={[4, 4, 0, 0]} maxBarSize={28}>
                  <LabelList position="top" fontSize={14} fontWeight={700} fill="#112D38" stroke="#fff" strokeWidth={5} paintOrder="stroke" valueAccessor={(_, i) => (i === peak && stats.series[i][measure] ? compact(stats.series[i][measure]).replace(' ', '\u00a0') : '')} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Ranking title="Theo loại dịch vụ" rows={stats.byKind} total={total.gross} />
        <Ranking title="Theo đối tác" rows={stats.byPartner} total={total.gross} />
      </div>
      <Ranking className="mt-5" photo title="10 sản phẩm có giá trị đặt cao nhất" rows={stats.byProduct} total={total.gross} />
    </>
  );
}

/** Xếp hạng theo giá trị đặt: thanh so với dòng cao nhất, số và tỷ trọng ghi ngay cạnh */
function Ranking({ title, rows, total, photo, className }: { title: string; rows: Agg[]; total: number; photo?: boolean; className?: string }) {
  const top = Math.max(1, ...rows.map((r) => r.gross));
  const half = Math.ceil(rows.length / 2);
  return (
    <Panel title={title} padded={false} className={className}>
      {rows.length === 0 ? (
        <p className="px-4 pb-6 text-[15px] text-muted sm:px-6">Chưa có đơn trong khoảng thời gian này.</p>
      ) : (
        <ol className="oc-rank" data-split={photo && rows.length > 5 ? '' : undefined} style={photo ? ({ '--half': half } as CSSProperties) : undefined}>
          {rows.map((r, i) => (
            <li key={r.key} className="oc-rank-row" data-second={i === half ? '' : undefined} data-photo={photo ? '' : undefined}>
              {photo && <Thumb src={r.image} />}
              <span className="oc-rank-name">
                {photo && <span className="font-normal text-muted">{i + 1}. </span>}
                {r.label}
              </span>
              <span className="oc-rank-sum">{formatVND(r.gross)}</span>
              <span className="oc-rank-bar" style={{ width: `${(r.gross / top) * 100}%` }} aria-hidden />
              <span className="oc-rank-sub">
                <span>
                  {r.bookings} đơn, hoa hồng {formatVND(r.commission)}
                </span>
                <span>{formatPercent(total ? r.gross / total : 0)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
