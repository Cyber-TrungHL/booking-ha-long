import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { ExternalLink, Plus } from 'lucide-react';
import { db } from '@/database/db';
import { useAsyncAction, useLive } from '@/hooks/useData';
import { useActor } from '@/stores/authStore';
import { Badge, Tabs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/overlay';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Img } from '@/components/media/Img';
import { deleteEntity, saveEntity } from '@/services/catalogService';
import { SERVICE_KIND_LABEL, VERTICAL_LABEL } from '@/constants/labels';
import type { Coupon, ImageRef, Promotion, Vertical } from '@/types/models';
import { addDays, formatDate, todayISO } from '@/utils/date';
import { formatPercent, formatVND } from '@/utils/format';
import { AreaF, BoolF, ChipsF, ImagesF, LinesF, NumF, SelectF, TextF, useDraft } from './fields';
import { ConfirmDialog, DataTable, PageHeader } from './ui';

type Scope = { kind: 'admin' } | { kind: 'partner'; partnerId: string };
const opts = <K extends string>(rec: Record<K, string>) => (Object.keys(rec) as K[]).map((k) => ({ value: k, label: rec[k] }));

const couponState = (c: Coupon, today: string): { label: string; tone: 'success' | 'warning' | 'neutral' | 'danger' } =>
  !c.active ? { label: 'Đã tắt', tone: 'neutral' } : c.endDate < today ? { label: 'Hết hạn', tone: 'neutral' } : c.startDate > today ? { label: 'Sắp diễn ra', tone: 'warning' } : c.usedCount >= c.usageLimit ? { label: 'Hết lượt', tone: 'danger' } : { label: 'Đang chạy', tone: 'success' };

export function PromotionsAdminPage({ scope }: { scope: Scope }) {
  const [params, setParams] = useSearchParams();
  const tab = scope.kind === 'partner' ? 'ma' : params.get('tab') === 'chuong-trinh' ? 'chuong-trinh' : 'ma';
  return (
    <>
      <PageHeader
        title={scope.kind === 'admin' ? 'Khuyến mãi & mã giảm' : 'Mã giảm giá'}
        description={scope.kind === 'admin' ? 'Mã giảm áp dụng khi thanh toán; chương trình hiển thị ở trang Khuyến mãi và trang chủ.' : 'Mã giảm chỉ áp dụng cho sản phẩm của bạn. Phần giảm trừ vào doanh thu của bạn khi đối soát.'}
      />
      {scope.kind === 'admin' && (
        <Tabs
          variant="pill"
          className="mb-4"
          ariaLabel="Loại khuyến mãi"
          value={tab}
          onChange={(v) => setParams(v === 'ma' ? {} : { tab: v }, { replace: true })}
          items={[
            { value: 'ma', label: 'Mã giảm giá' },
            { value: 'chuong-trinh', label: 'Chương trình' },
          ]}
        />
      )}
      {tab === 'ma' ? <CouponsTab scope={scope} /> : <PromosTab />}
    </>
  );
}

/* ============================== MÃ GIẢM ============================== */
function CouponsTab({ scope }: { scope: Scope }) {
  const today = todayISO();
  const pid = scope.kind === 'partner' ? scope.partnerId : null;
  const data = useLive(async () => {
    const [coupons, partners] = await Promise.all([db.coupons.toArray(), db.partners.toArray()]);
    return { coupons: (pid ? coupons.filter((c) => c.partnerId === pid) : coupons).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), partners };
  }, [pid]);
  const [edit, setEdit] = useState<Partial<Coupon> | null>(null);
  const columns = useMemo<ColumnDef<Coupon, unknown>[]>(
    () => [
      {
        id: 'code',
        header: 'Mã',
        accessorFn: (c) => c.code,
        cell: ({ row: { original: c } }) => (
          <div>
            <p className="font-semibold tabular tracking-wide text-navy">{c.code}</p>
            <p className="text-[12.5px] text-muted">{c.name}</p>
          </div>
        ),
      },
      { id: 'v', header: 'Giảm', accessorFn: (c) => c.value, cell: ({ row: { original: c } }) => (c.discountType === 'percent' ? `${c.value}%${c.maxDiscount ? ` (tối đa ${formatVND(c.maxDiscount)})` : ''}` : formatVND(c.value)) },
      { id: 'min', header: 'Đơn tối thiểu', accessorFn: (c) => c.minOrder, cell: ({ row }) => (row.original.minOrder ? formatVND(row.original.minOrder) : '—') },
      ...(scope.kind === 'admin' ? [{ id: 'owner', header: 'Áp dụng', accessorFn: (c: Coupon) => c.partnerId ?? '', cell: ({ row }: { row: { original: Coupon } }) => (row.original.partnerId ? (data?.partners.find((p) => p.id === row.original.partnerId)?.businessName ?? '—') : 'Toàn nền tảng') } as ColumnDef<Coupon, unknown>] : []),
      { id: 'use', header: 'Đã dùng', accessorFn: (c) => c.usedCount, cell: ({ row: { original: c } }) => <span className="tabular">{c.usedCount}/{c.usageLimit}</span> },
      { id: 'time', header: 'Thời gian', accessorFn: (c) => c.endDate, cell: ({ row: { original: c } }) => <span className="whitespace-nowrap text-[13.5px]">{formatDate(c.startDate)} – {formatDate(c.endDate)}</span> },
      {
        id: 'st',
        header: 'Trạng thái',
        accessorFn: (c) => couponState(c, today).label,
        cell: ({ row: { original: c } }) => {
          const s = couponState(c, today);
          return (
            <span className="inline-flex items-center gap-1.5">
              <Badge tone={s.tone}>{s.label}</Badge>
              {c.public && <Badge tone="info">Công khai</Badge>}
            </span>
          );
        },
      },
    ],
    [scope.kind, data, today],
  );
  if (!data) return <PageSkeleton />;
  const blank: Partial<Coupon> = { code: '', name: '', description: '', partnerId: pid, discountType: 'percent', value: 10, maxDiscount: null, minOrder: 0, startDate: today, endDate: addDays(today, 30), usageLimit: 100, usedCount: 0, appliesTo: [], public: false, active: true };
  return (
    <>
      <DataTable
        data={data.coupons}
        columns={columns}
        searchText={(c) => `${c.code} ${c.name}`}
        searchPlaceholder="Mã, tên chương trình…"
        onRowClick={setEdit}
        empty="Chưa có mã giảm giá"
        toolbar={
          <Button onClick={() => setEdit(blank)}>
            <Plus className="size-4" /> Tạo mã
          </Button>
        }
      />
      {edit && <CouponDialog key={edit.id ?? 'new'} coupon={edit} scope={scope} partners={data.partners.filter((p) => p.status === 'approved')} onClose={() => setEdit(null)} />}
    </>
  );
}

function CouponDialog({ coupon, scope, partners, onClose }: { coupon: Partial<Coupon>; scope: Scope; partners: { id: string; businessName: string }[]; onClose: () => void }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const f = useDraft({ ...coupon, partnerId: coupon.partnerId ?? '' } as Record<string, unknown>);
  const [err, setErr] = useState('');
  const [del, setDel] = useState(false);
  const d = f.draft as Partial<Coupon> & { partnerId: string };
  const submit = async () => {
    const code = String(d.code ?? '')
      .trim()
      .toUpperCase();
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return setErr('Mã gồm 3–20 ký tự: chữ không dấu, số, gạch ngang');
    if (!d.name?.trim()) return setErr('Nhập tên chương trình');
    if (d.discountType === 'percent' && (!d.value || d.value < 1 || d.value > 100)) return setErr('Phần trăm giảm từ 1 đến 100');
    if (d.discountType === 'amount' && (!d.value || d.value <= 0)) return setErr('Số tiền giảm phải lớn hơn 0');
    if (!d.startDate || !d.endDate || d.endDate < d.startDate) return setErr('Ngày kết thúc phải sau ngày bắt đầu');
    if (!d.usageLimit || d.usageLimit < (d.usedCount ?? 0)) return setErr('Giới hạn lượt dùng không nhỏ hơn số lượt đã dùng');
    setErr('');
    if (await attempt(() => saveEntity('coupons', { ...d, code, partnerId: d.partnerId || null }, actor), 'Đã lưu mã giảm')) onClose();
  };
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="lg"
      title={coupon.id ? `Mã ${coupon.code}` : 'Tạo mã giảm giá'}
      description={coupon.id ? `Đã dùng ${coupon.usedCount}/${coupon.usageLimit} lượt` : undefined}
      footer={
        <div className="flex items-center justify-end gap-2">
          {err && (
            <p className="mr-auto text-[13.5px] text-danger" role="alert">
              {err}
            </p>
          )}
          {coupon.id && !coupon.usedCount && (
            <Button variant="ghost" className="mr-auto text-danger" onClick={() => setDel(true)}>
              Xoá mã
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button loading={pending} onClick={submit}>
            Lưu
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TextF f={f} path="code" label="Mã" required hint="Khách nhập khi thanh toán" />
        <TextF f={f} path="name" label="Tên chương trình" required className="sm:col-span-2" />
        <AreaF f={f} path="description" label="Mô tả cho khách" rows={2} className="sm:col-span-3" />
        <SelectF
          f={f}
          path="discountType"
          label="Kiểu giảm"
          options={[
            { value: 'percent', label: 'Theo %' },
            { value: 'amount', label: 'Số tiền cố định' },
          ]}
        />
        <NumF f={f} path="value" label={d.discountType === 'percent' ? 'Giảm (%)' : 'Giảm (₫)'} step={d.discountType === 'percent' ? 1 : 10000} required />
        {d.discountType === 'percent' ? <NumF f={f} path="maxDiscount" label="Giảm tối đa" suffix="₫" step={10000} nullable hint="Trống = không giới hạn" /> : <div />}
        <NumF f={f} path="minOrder" label="Đơn tối thiểu" suffix="₫" step={100000} />
        <TextF f={f} path="startDate" label="Từ ngày" type="date" required />
        <TextF f={f} path="endDate" label="Đến ngày" type="date" required />
        <NumF f={f} path="usageLimit" label="Tổng lượt dùng" min={1} />
        {scope.kind === 'admin' && <SelectF f={f} path="partnerId" label="Áp dụng cho" className="sm:col-span-2" options={[{ value: '', label: 'Toàn nền tảng' }, ...partners.map((p) => ({ value: p.id, label: `Chỉ ${p.businessName}` }))]} />}
      </div>
      <div className="mt-5">
        <ChipsF f={f} path="appliesTo" label="Loại dịch vụ" options={opts(SERVICE_KIND_LABEL)} hint="Không chọn = áp dụng mọi loại" />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <BoolF f={f} path="active" label="Đang bật" />
        <BoolF f={f} path="public" label="Hiển thị công khai" description="Khách thấy mã trong trang Khuyến mãi và Ưu đãi của tôi" />
      </div>
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title={`Xoá mã ${coupon.code}?`}
        tone="danger"
        pending={pending}
        onConfirm={async () => {
          if (await attempt(() => deleteEntity('coupons', coupon.id!, actor), 'Đã xoá mã')) onClose();
        }}
      />
    </Modal>
  );
}

/* ============================== CHƯƠNG TRÌNH ============================== */
function PromosTab() {
  const today = todayISO();
  const data = useLive(async () => {
    const [promos, coupons] = await Promise.all([db.promotions.toArray(), db.coupons.toArray()]);
    return { promos: promos.sort((a, b) => a.sortOrder - b.sortOrder), coupons: coupons.filter((c) => !c.partnerId) };
  }, []);
  const [edit, setEdit] = useState<Partial<Promotion> | null>(null);
  if (!data) return <PageSkeleton />;
  const blank: Partial<Promotion> = { slug: '', title: '', subtitle: '', description: '', terms: [], image: { src: 'hero-bay', alt: '' }, theme: 'image', couponCode: null, verticals: [], ctaLabel: 'Xem ưu đãi', ctaLink: '/du-thuyen', startDate: today, endDate: addDays(today, 30), showOnHome: true, sortOrder: data.promos.length + 1, active: true };
  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setEdit(blank)}>
          <Plus className="size-4" /> Tạo chương trình
        </Button>
      </div>
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.promos.map((p) => {
          const live = p.active && p.startDate <= today && p.endDate >= today;
          return (
            <li key={p.id} className="overflow-hidden rounded-card border border-line bg-white">
              <button type="button" onClick={() => setEdit(p)} className="block w-full text-left">
                <div className="relative aspect-[16/7] bg-mist">
                  <Img src={p.image.src} alt="" sizes="400px" className="absolute inset-0 size-full" />
                </div>
                <div className="p-4">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={live ? 'success' : p.endDate < today ? 'neutral' : 'warning'}>{!p.active ? 'Đã tắt' : live ? 'Đang chạy' : p.endDate < today ? 'Đã kết thúc' : 'Sắp diễn ra'}</Badge>
                    {p.showOnHome && <Badge tone="info">Trang chủ</Badge>}
                    {p.couponCode && <Badge tone="gold">{p.couponCode}</Badge>}
                  </div>
                  <p className="mt-2 font-semibold text-navy">{p.title}</p>
                  <p className="text-[13px] text-muted">
                    {formatDate(p.startDate)} – {formatDate(p.endDate)}
                  </p>
                </div>
              </button>
              <div className="border-t border-line px-4 py-2.5">
                <Link to={`/khuyen-mai/${p.slug}`} target="_blank" className="inline-flex items-center gap-1 text-[13px] font-medium text-teal hover:underline">
                  Xem trang <ExternalLink className="size-3.5" />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      {edit && <PromoDialog key={edit.id ?? 'new'} promo={edit} coupons={data.coupons} onClose={() => setEdit(null)} />}
    </>
  );
}

function PromoDialog({ promo, coupons, onClose }: { promo: Partial<Promotion>; coupons: Coupon[]; onClose: () => void }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const f = useDraft({ ...promo, couponCode: promo.couponCode ?? '' } as Record<string, unknown>);
  const [err, setErr] = useState('');
  const d = f.draft as Partial<Promotion>;
  const submit = async () => {
    if (!d.title?.trim()) return setErr('Nhập tiêu đề');
    if (!d.image?.src) return setErr('Chọn ảnh');
    if (!d.image.alt?.trim()) return setErr('Nhập mô tả ảnh');
    if (!d.ctaLink?.startsWith('/')) return setErr('Liên kết nút phải là đường dẫn nội bộ, bắt đầu bằng /');
    if (!d.startDate || !d.endDate || d.endDate < d.startDate) return setErr('Ngày kết thúc phải sau ngày bắt đầu');
    setErr('');
    if (await attempt(() => saveEntity('promotions', { ...d, couponCode: d.couponCode || null }, actor), 'Đã lưu chương trình')) onClose();
  };
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="lg"
      title={promo.id ? promo.title : 'Tạo chương trình'}
      footer={
        <div className="flex items-center justify-end gap-2">
          {err && (
            <p className="mr-auto text-[13.5px] text-danger" role="alert">
              {err}
            </p>
          )}
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button loading={pending} onClick={submit}>
            Lưu
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextF f={f} path="title" label="Tiêu đề" required className="sm:col-span-2" />
        <TextF f={f} path="subtitle" label="Phụ đề" className="sm:col-span-2" />
        <AreaF f={f} path="description" label="Nội dung" rows={4} className="sm:col-span-2" />
        <LinesF f={f} path="terms" label="Điều kiện áp dụng" className="sm:col-span-2" />
        <SelectF f={f} path="couponCode" label="Mã đi kèm" options={[{ value: '', label: 'Không có' }, ...coupons.map((c) => ({ value: c.code, label: `${c.code} – ${c.discountType === 'percent' ? formatPercent(c.value / 100) : formatVND(c.value)}` }))]} />
        <SelectF
          f={f}
          path="theme"
          label="Kiểu thẻ"
          options={[
            { value: 'image', label: 'Ảnh nền' },
            { value: 'navy', label: 'Nền xanh đậm' },
            { value: 'ivory', label: 'Nền sáng' },
          ]}
        />
        <TextF f={f} path="ctaLabel" label="Chữ trên nút" />
        <TextF f={f} path="ctaLink" label="Liên kết nút" placeholder="/du-thuyen?loai=ngu-dem" />
        <TextF f={f} path="startDate" label="Từ ngày" type="date" />
        <TextF f={f} path="endDate" label="Đến ngày" type="date" />
        <TextF f={f} path="slug" label="Đường dẫn" hint="Bỏ trống để tạo từ tiêu đề" />
        <NumF f={f} path="sortOrder" label="Thứ tự" min={0} />
      </div>
      <div className="mt-5">
        <ChipsF f={f} path="verticals" label="Nhóm dịch vụ" options={opts(VERTICAL_LABEL) as { value: Vertical; label: string }[]} />
      </div>
      <div className="mt-5">
        <ImagesF single value={d.image?.src ? [d.image] : []} onChange={(v) => f.set('image', (v[0] as ImageRef | undefined) ?? { src: '', alt: '' })} label="Ảnh chương trình" />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <BoolF f={f} path="active" label="Đang bật" />
        <BoolF f={f} path="showOnHome" label="Hiển thị trên trang chủ" />
      </div>
    </Modal>
  );
}

