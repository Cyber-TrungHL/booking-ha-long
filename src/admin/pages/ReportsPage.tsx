import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Ban, CheckCircle2, Coins, Download, Percent } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Button } from '@/components/ui/button';
import { isGross, isRevenue, revenueByMonth } from '@/services/financeService';
import { commissionFor } from '@/services/pricing';
import { SERVICE_KIND_LABEL } from '@/constants/labels';
import type { Booking, ServiceKind } from '@/types/models';
import { addMonths, formatMonthKey, monthKey, todayISO } from '@/utils/date';
import { exportCSV, formatPercent, formatVND } from '@/utils/format';
import { FilterSelect, PageHeader, Panel, StatCard } from '@/backoffice/ui';

const TEAL = '#075E60';
const compact = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(1).replace('.', ',')} tỷ` : v >= 1e6 ? `${Math.round(v / 1e6)} tr` : v >= 1e3 ? `${Math.round(v / 1e3)} N` : String(v));
type Measure = 'gross' | 'revenue' | 'commission';
const MEASURE_LABEL: Record<Measure, string> = { gross: 'Giá trị đặt', revenue: 'Doanh thu hoàn thành', commission: 'Hoa hồng nền tảng' };

function Tip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[12px] border border-line bg-white px-3 py-2 text-[14px] shadow-soft">
      <p className="text-muted">{label}</p>
      <p className="font-semibold tabular text-navy">{formatVND(payload[0].value)}</p>
    </div>
  );
}

interface Agg {
  key: string;
  label: string;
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
    const byProduct = group((b) => b.serviceId, (k) => inRange.find((b) => b.serviceId === k)?.serviceSnapshot.name ?? k).slice(0, 10);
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

  return (
    <>
      <PageHeader
        title="Báo cáo doanh thu"
        description="Giá trị đặt gồm mọi đơn chưa huỷ; doanh thu và hoa hồng chỉ tính đơn đã hoàn thành. Tính theo ngày sử dụng dịch vụ."
        actions={
          <div className="flex flex-wrap gap-2">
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
          </div>
        }
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Coins} label="Giá trị đặt" value={formatVND(total.gross)} hint={`${total.bookings} đơn`} />
        <StatCard icon={CheckCircle2} tone="info" label="Doanh thu hoàn thành" value={formatVND(total.revenue)} />
        <StatCard icon={Percent} tone="gold" label="Hoa hồng nền tảng" value={formatVND(total.commission)} hint={total.revenue ? `${formatPercent(total.commission / total.revenue, 1)} doanh thu` : undefined} />
        <StatCard icon={Ban} tone="warning" label="Tỷ lệ huỷ / từ chối" value={formatPercent(cancelRate, 1)} hint={`${total.cancelled} đơn`} />
      </div>

      <Panel
        className="mt-5"
        title={`${MEASURE_LABEL[measure]} theo tháng`}
        actions={
          <div className="flex items-center gap-3">
            <FilterSelect label="Chỉ số" value={measure} onChange={setMeasure} options={(Object.keys(MEASURE_LABEL) as Measure[]).map((m) => ({ value: m, label: MEASURE_LABEL[m] }))} />
            <button type="button" onClick={() => setTable((v) => !v)} className="text-[14px] font-medium text-teal hover:underline" aria-expanded={table}>
              {table ? 'Xem biểu đồ' : 'Xem bảng số liệu'}
            </button>
          </div>
        }
      >
        {table ? (
          <div className="max-h-[320px] overflow-auto">
            <table className="w-full text-[14.5px]">
              <thead className="text-left text-[13.5px] text-muted">
                <tr>
                  <th className="py-1.5 font-medium">Tháng</th>
                  <th className="py-1.5 text-right font-medium">Số đơn</th>
                  <th className="py-1.5 text-right font-medium">Giá trị đặt</th>
                  <th className="py-1.5 text-right font-medium">Doanh thu</th>
                  <th className="py-1.5 text-right font-medium">Hoa hồng</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {stats.series.map((m) => (
                  <tr key={m.key} className="border-t border-line">
                    <td className="py-1.5">{m.label}</td>
                    <td className="py-1.5 text-right">{m.bookings}</td>
                    <td className="py-1.5 text-right">{formatVND(m.gross)}</td>
                    <td className="py-1.5 text-right">{formatVND(m.revenue)}</td>
                    <td className="py-1.5 text-right">{formatVND(m.commission)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="h-[300px]" role="img" aria-label={`Biểu đồ cột ${MEASURE_LABEL[measure].toLowerCase()} theo tháng`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.series} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke="#E3E9E9" />
                <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#CFD9D9' }} tick={{ fontSize: 12, fill: '#66777D' }} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#66777D' }} width={52} />
                <Tooltip cursor={{ fill: '#EAF5F3' }} content={<Tip />} />
                <Bar dataKey={measure} fill={TEAL} radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <AggTable title="Theo loại dịch vụ" rows={stats.byKind} total={total.gross} />
        <AggTable title="Theo đối tác" rows={stats.byPartner} total={total.gross} />
      </div>
      <div className="mt-5">
        <AggTable title="10 sản phẩm có giá trị đặt cao nhất" rows={stats.byProduct} total={total.gross} />
      </div>
    </>
  );
}

function AggTable({ title, rows, total }: { title: string; rows: Agg[]; total: number }) {
  return (
    <Panel title={title} padded={false}>
      {rows.length === 0 ? (
        <p className="p-5 text-[14.5px] text-muted">Chưa có đơn trong khoảng thời gian này.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-[14.5px]">
            <thead className="bg-admin/60 text-left text-[13.5px] text-muted">
              <tr>
                <th className="px-5 py-2.5 font-medium">Tên</th>
                <th className="px-3 py-2.5 text-right font-medium">Đơn</th>
                <th className="px-3 py-2.5 text-right font-medium">Giá trị đặt</th>
                <th className="px-3 py-2.5 font-medium">Tỷ trọng</th>
                <th className="px-5 py-2.5 text-right font-medium">Hoa hồng</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {rows.map((r) => {
                const share = total ? r.gross / total : 0;
                return (
                  <tr key={r.key} className="border-t border-line">
                    <td className="max-w-[240px] truncate px-5 py-2.5 font-sans">{r.label}</td>
                    <td className="px-3 py-2.5 text-right">{r.bookings}</td>
                    <td className="px-3 py-2.5 text-right">{formatVND(r.gross)}</td>
                    <td className="px-3 py-2.5">
                      <span className="flex items-center gap-2">
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-mist">
                          <span className="block h-full rounded-full bg-teal" style={{ width: `${Math.round(share * 100)}%` }} />
                        </span>
                        <span className="text-[13.5px] text-muted">{formatPercent(share)}</span>
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-right">{formatVND(r.commission)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
