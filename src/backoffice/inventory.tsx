import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Eraser, PencilLine } from 'lucide-react';
import { db } from '@/database/db';
import { useAsyncAction, useLive } from '@/hooks/useData';
import { DEFAULT_SETTINGS } from '@/data/defaults';
import { useActor } from '@/stores/authStore';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { EmptyState } from '@/components/ui/primitives';
import { clearInventory, upsertInventory, type InventoryPatch } from '@/services/catalogService';
import { comboAvailability, packageAvailability, unitAvailability, vehicleAvailability } from '@/services/inventoryService';
import { nightlyPrice } from '@/services/pricing';
import type { InventoryOverride, ISODate } from '@/types/models';
import { addDays, addMonths, dayOfWeek, eachDay, formatDate, todayISO } from '@/utils/date';
import { cn, formatCompactVND, formatVND } from '@/utils/format';
import { PageHeader, Panel, Thumb, Toggle } from './ui';

type Scope = { kind: 'admin' } | { kind: 'partner'; partnerId: string };

interface Target {
  key: string;
  kind: InventoryOverride['targetKind'];
  id: string;
  parentId: string;
  partnerId: string;
  group: string;
  name: string;
  slots: string[];
  image?: string;
}

interface DayCell {
  date: ISODate;
  capacity: number;
  available: number;
  booked: number;
  stopSell: boolean;
  price: number | null;
  priceLabel?: string;
  hasOverride: boolean;
}

export function InventoryPage({ scope }: { scope: Scope }) {
  const pid = scope.kind === 'partner' ? scope.partnerId : null;
  const targets = useLive(async () => {
    const own = <T extends { partnerId: string }>(rows: T[]) => (pid ? rows.filter((r) => r.partnerId === pid) : rows);
    const [units, pkgs, combos, vehicles, props, cruises, acts] = await Promise.all([db.units.toArray(), db.packages.toArray(), db.combos.toArray(), db.vehicles.toArray(), db.properties.toArray(), db.cruises.toArray(), db.activities.toArray()]);
    const parent = new Map<string, string>([...props, ...cruises, ...acts].map((x) => [x.id, x.name]));
    const photo = new Map([...props, ...cruises, ...acts].map((x) => [x.id, x.images[0]?.src]));
    const list: Target[] = [
      ...own(units).filter((u) => u.status === 'active').map((u) => ({ key: `u:${u.id}`, kind: 'unit' as const, id: u.id, parentId: u.parentId, partnerId: u.partnerId, group: parent.get(u.parentId) ?? '—', name: u.name, slots: [], image: photo.get(u.parentId) })),
      ...own(pkgs).filter((p) => p.status === 'active').map((p) => ({ key: `p:${p.id}`, kind: 'package' as const, id: p.id, parentId: p.parentId, partnerId: p.partnerId, group: parent.get(p.parentId) ?? '—', name: p.name, slots: p.timeslots, image: photo.get(p.parentId) })),
      ...own(combos).filter((c) => c.status === 'active').map((c) => ({ key: `c:${c.id}`, kind: 'combo' as const, id: c.id, parentId: c.id, partnerId: c.partnerId, group: 'Combo', name: c.name, slots: [], image: c.images[0]?.src })),
      ...own(vehicles).filter((v) => v.status === 'active').map((v) => ({ key: `v:${v.id}`, kind: 'vehicle' as const, id: v.id, parentId: v.id, partnerId: v.partnerId, group: 'Xe đưa đón', name: v.name, slots: [], image: v.images[0]?.src })),
    ];
    const order = { unit: 0, package: 1, combo: 2, vehicle: 3 };
    return list.sort((a, b) => order[a.kind] - order[b.kind] || a.group.localeCompare(b.group, 'vi') || a.name.localeCompare(b.name, 'vi'));
  }, [pid]);
  const [key, setKey] = useState('');
  if (!targets) return <PageSkeleton />;
  if (!targets.length) return <EmptyState title="Chưa có phòng, gói vé hay xe đang mở bán" description="Thêm sản phẩm và giá trước, sau đó quay lại để điều chỉnh lịch." />;
  const target = targets.find((t) => t.key === key) ?? targets[0];
  const groups = [...new Set(targets.map((t) => t.group))];
  return (
    <>
      <PageHeader title="Lịch giá & tồn" description="Chọn một hoặc nhiều ngày để đóng bán, khoá bớt tồn hoặc đặt giá riêng. Tồn hiển thị đã trừ các đơn đang giữ chỗ." />
      <div className="office-panel mb-5 flex items-center gap-4 p-3 pr-5 sm:max-w-[640px] sm:gap-5">
        <Thumb src={target.image} className="h-[84px] w-[84px] sm:w-[126px]" />
        <Field label="Phòng / gói / xe" className="min-w-0 flex-1">
          {(p) => (
            <Select {...p} value={target.key} onChange={(e) => setKey(e.target.value)}>
              {groups.map((g) => (
                <optgroup key={g} label={g}>
                  {targets
                    .filter((t) => t.group === g)
                    .map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Calendar key={target.key} target={target} />
    </>
  );
}

function Calendar({ target }: { target: Target }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const today = todayISO();
  const [month, setMonth] = useState(`${today.slice(0, 7)}-01`);
  const [anchor, setAnchor] = useState<ISODate | null>(null);
  const [end, setEnd] = useState<ISODate | null>(null);
  const [slot, setSlot] = useState('');
  const next = addMonths(month, 1);
  const days = useLive(async (): Promise<DayCell[]> => {
    const dates = eachDay(month, addDays(next, -1));
    const overrides = await db.inventory.where('targetId').equals(target.id).toArray();
    const ovDates = new Set(overrides.filter((o) => o.date >= month && o.date < next).map((o) => o.date));
    if (target.kind === 'unit') {
      const [unit, av, rates, stored] = await Promise.all([db.units.get(target.id), unitAvailability(target.id, month, next), db.seasonRates.where('parentId').equals(target.parentId).toArray(), db.settings.get('system')]);
      const settings = { ...DEFAULT_SETTINGS, ...stored };
      return av.map((a) => {
        const np = unit ? nightlyPrice(unit, a.date, { rates, overrides, settings }) : null;
        return { date: a.date, capacity: a.capacity, available: a.available, booked: a.booked, stopSell: a.stopSell, price: np?.price ?? null, priceLabel: np?.label, hasOverride: ovDates.has(a.date) };
      });
    }
    if (target.kind === 'package') {
      const pkg = await db.packages.get(target.id);
      if (!pkg) return [];
      return Promise.all(
        dates.map(async (date) => {
          const slots = await packageAvailability(pkg, date);
          return { date, capacity: slots.reduce((s, x) => s + x.capacity, 0), available: slots.reduce((s, x) => s + x.available, 0), booked: slots.reduce((s, x) => s + x.booked, 0), stopSell: slots.length > 0 && slots.every((x) => x.stopSell), price: pkg.priceAdult, hasOverride: ovDates.has(date) };
        }),
      );
    }
    if (target.kind === 'combo') {
      const combo = await db.combos.get(target.id);
      if (!combo) return [];
      return Promise.all(
        dates.map(async (date) => {
          const ov = overrides.find((o) => o.date === date && !o.slot);
          const capacity = Math.max(0, combo.dailyCapacity + (ov?.adjustment ?? 0) - (ov?.blocked ?? 0));
          const available = await comboAvailability(combo, date);
          return { date, capacity, available, booked: ov?.stopSell ? 0 : Math.max(0, capacity - available), stopSell: !!ov?.stopSell, price: combo.pricePerAdult, hasOverride: ovDates.has(date) };
        }),
      );
    }
    const v = await db.vehicles.get(target.id);
    if (!v) return [];
    return Promise.all(
      dates.map(async (date) => {
        const ov = overrides.find((o) => o.date === date && !o.slot);
        const capacity = Math.max(0, v.fleetSize + (ov?.adjustment ?? 0) - (ov?.blocked ?? 0));
        const available = await vehicleAvailability(v.id, date);
        return { date, capacity, available, booked: ov?.stopSell ? 0 : Math.max(0, capacity - available), stopSell: !!ov?.stopSell, price: null, hasOverride: ovDates.has(date) };
      }),
    );
  }, [target.id, month]);

  const selected = useMemo(() => {
    if (!anchor) return [] as ISODate[];
    const [a, b] = end && end < anchor ? [end, anchor] : [anchor, end ?? anchor];
    return eachDay(a, b);
  }, [anchor, end]);
  const pick = (d: ISODate) => {
    if (d < today) return;
    if (!anchor || end) {
      setAnchor(d);
      setEnd(null);
    } else setEnd(d);
  };
  const lead = (dayOfWeek(month) + 6) % 7; // T2 đầu tuần
  const unitWord = target.kind === 'unit' ? 'phòng' : target.kind === 'vehicle' ? 'xe' : 'chỗ';

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Panel>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="office-title !text-[27px]">
              Tháng {Number(month.slice(5, 7))}/{month.slice(0, 4)}
            </h2>
            <p className="mt-0.5 truncate text-[14.5px] text-muted">{target.group === target.name ? target.name : `${target.group} · ${target.name}`}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" className="size-11" disabled={month <= `${today.slice(0, 7)}-01`} onClick={() => setMonth(addMonths(month, -1))} aria-label="Tháng trước">
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="icon" className="size-11" disabled={month >= addMonths(`${today.slice(0, 7)}-01`, 17)} onClick={() => setMonth(next)} aria-label="Tháng sau">
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <div className="office-cal">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((w) => (
              <div key={w} className="office-cal-head">
                {w}
              </div>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <div key={`e${i}`} />
            ))}
            {!days
              ? Array.from({ length: 30 }, (_, i) => <div key={i} className="skeleton h-[100px] rounded-[14px]" />)
              : days.map((c) => {
                  const past = c.date < today;
                  const sel = selected.includes(c.date);
                  const out = !c.stopSell && c.capacity > 0 && c.available === 0;
                  const low = !out && !c.stopSell && c.available * 4 <= c.capacity;
                  return (
                    <button
                      key={c.date}
                      type="button"
                      disabled={past}
                      onClick={() => pick(c.date)}
                      aria-pressed={sel}
                      aria-label={`${formatDate(c.date)}: ${c.stopSell ? 'đóng bán' : `còn ${c.available}/${c.capacity} ${unitWord}`}${c.price ? `, giá ${formatVND(c.price)}` : ''}${c.hasOverride ? ', có điều chỉnh' : ''}`}
                      className="office-cell"
                      data-state={past ? 'past' : c.stopSell ? 'closed' : out ? 'out' : low ? 'low' : 'open'}
                    >
                      <span className="flex w-full items-center justify-between text-[17px] font-extrabold leading-tight tabular">
                        {Number(c.date.slice(8))}
                        {c.hasOverride && <PencilLine className="size-4" aria-hidden />}
                      </span>
                      <span className="mt-1 text-[13.5px] leading-snug">
                        {c.stopSell || out ? (
                          <>
                            {c.stopSell ? 'Đóng' : 'Hết'}
                            <span className="max-sm:hidden">{c.stopSell ? ' bán' : ' chỗ'}</span>
                          </>
                        ) : (
                          <>
                            <span className="max-sm:hidden">Còn </span>
                            {c.available}
                            <span className="max-sm:hidden">/{c.capacity}</span>
                          </>
                        )}
                      </span>
                      {c.price !== null && !past && <span className={cn('mt-auto text-[13px] tabular sm:text-[14.5px]', c.priceLabel === 'Giá điều chỉnh' ? 'font-extrabold' : 'font-semibold')}>{formatCompactVND(c.price)}</span>}
                      {!past && !c.stopSell && c.capacity > 0 && (
                        <span className="office-cell-bar" aria-hidden>
                          <span style={{ width: `${Math.min(100, (c.booked / c.capacity) * 100)}%` }} />
                        </span>
                      )}
                    </button>
                  );
                })}
          </div>
        </div>
        <p className="mt-3 text-[14px] text-muted sm:hidden">Số ở giữa mỗi ô là số {unitWord} còn lại.</p>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-muted">
          <li className="inline-flex items-center gap-2">
            <span className="h-1 w-6 overflow-hidden rounded-full bg-navy/10">
              <span className="block h-full w-3 bg-teal" />
            </span>
            Phần đã đặt
          </li>
          {[
            ['low', 'Sắp hết'],
            ['out', 'Hết chỗ'],
            ['closed', 'Đóng bán'],
          ].map(([state, label]) => (
            <li key={state} className="inline-flex items-center gap-2">
              <span className="office-cell !min-h-0 !rounded-[6px] !p-0 size-5" data-state={state} />
              {label}
            </li>
          ))}
          <li className="inline-flex items-center gap-2">
            <PencilLine className="size-4 text-navy" aria-hidden /> Có điều chỉnh
          </li>
        </ul>
        {target.kind === 'unit' && <p className="mt-2 text-[14px] text-muted">Giá hiển thị theo ngày thường, cuối tuần, cao điểm hoặc lễ. Giá in đậm hơn là giá riêng của ngày đó.</p>}
      </Panel>

      <Panel className="xl:sticky xl:top-[84px]" title={selected.length ? (selected.length === 1 ? formatDate(selected[0]) : `${formatDate(selected[0])} → ${formatDate(selected[selected.length - 1])}`) : 'Chọn ngày'}>
        {!selected.length ? (
          <p className="text-[15px] text-muted">Bấm một ngày để chọn; bấm ngày thứ hai để chọn cả khoảng.</p>
        ) : (
          <EditForm
            key={selected.join()}
            target={target}
            dates={selected}
            slot={slot}
            onSlot={setSlot}
            pending={pending}
            sample={days?.find((d) => d.date === selected[0])}
            onApply={async (patch) => {
              if (await attempt(() => upsertInventory({ kind: target.kind, id: target.id, parentId: target.parentId, partnerId: target.partnerId }, selected, patch, actor, slot || null), `Đã cập nhật ${selected.length} ngày`)) {
                setAnchor(null);
                setEnd(null);
              }
            }}
            onClear={async () => {
              if (await attempt(() => clearInventory(target.id, selected, actor), 'Đã xoá điều chỉnh, trở về mặc định')) {
                setAnchor(null);
                setEnd(null);
              }
            }}
          />
        )}
      </Panel>
    </div>
  );
}

function EditForm({ target, dates, slot, onSlot, sample, pending, onApply, onClear }: { target: Target; dates: ISODate[]; slot: string; onSlot: (s: string) => void; sample?: DayCell; pending: boolean; onApply: (p: InventoryPatch) => void; onClear: () => void }) {
  const [stopSell, setStopSell] = useState(sample?.stopSell ?? false);
  const [blocked, setBlocked] = useState('');
  const [adjust, setAdjust] = useState('');
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const submit = () => {
    const patch: InventoryPatch = { stopSell };
    if (blocked !== '') {
      if (!/^\d+$/.test(blocked)) return setErr('Số khoá là số nguyên ≥ 0');
      patch.blocked = Number(blocked);
    }
    if (adjust !== '') {
      if (!/^-?\d+$/.test(adjust)) return setErr('Điều chỉnh là số nguyên (có thể âm)');
      patch.adjustment = Number(adjust);
    }
    if (price !== '') {
      const n = Number(price);
      if (!Number.isFinite(n) || n < 0) return setErr('Giá không hợp lệ');
      patch.priceOverride = n || null;
    }
    if (note.trim()) patch.note = note.trim();
    setErr('');
    onApply(patch);
  };
  return (
    <div className="space-y-4">
      {sample && (
        <p className="rounded-[12px] bg-mist px-4 py-3 text-[14.5px]">
          Ngày đầu: còn {sample.available}/{sample.capacity}, đã giữ {sample.booked}
          {sample.price !== null ? ` · ${formatVND(sample.price)}${sample.priceLabel ? ` (${sample.priceLabel.toLowerCase()})` : ''}` : ''}
        </p>
      )}
      {target.slots.length > 1 && (
        <Field label="Khung giờ">
          {(p) => (
            <Select {...p} value={slot} onChange={(e) => onSlot(e.target.value)}>
              <option value="">Cả ngày (mọi khung giờ)</option>
              {target.slots.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <Toggle checked={stopSell} onChange={setStopSell} label="Đóng bán" description="Khách không đặt được những ngày này" />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Khoá bớt" hint="Giữ lại để bán ngoài">
          {(p) => <Input {...p} inputMode="numeric" placeholder="Giữ nguyên" value={blocked} onChange={(e) => setBlocked(e.target.value)} />}
        </Field>
        <Field label="Tăng / giảm tồn" hint="VD: 2 hoặc -1">
          {(p) => <Input {...p} inputMode="numeric" placeholder="Giữ nguyên" value={adjust} onChange={(e) => setAdjust(e.target.value)} />}
        </Field>
      </div>
      {target.kind === 'unit' && (
        <Field label="Giá riêng mỗi đêm" hint="Nhập 0 để bỏ giá riêng; trống = giữ nguyên">
          {(p) => <Input {...p} type="number" min={0} step={50000} placeholder="Giữ nguyên" value={price} onChange={(e) => setPrice(e.target.value)} />}
        </Field>
      )}
      <Field label="Ghi chú">{(p) => <Input {...p} placeholder="VD: Bảo trì hồ bơi" value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      {err && (
        <p className="text-[13.5px] text-danger" role="alert">
          {err}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="cta" loading={pending} onClick={submit}>
          Áp dụng {dates.length} ngày
        </Button>
        <Button variant="outline" loading={pending} onClick={onClear}>
          <Eraser className="size-4" /> Về mặc định
        </Button>
      </div>
    </div>
  );
}
