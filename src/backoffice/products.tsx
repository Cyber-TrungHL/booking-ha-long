import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Check, EyeOff, ExternalLink, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import { db } from '@/database/db';
import { useAsyncAction, useLive } from '@/hooks/useData';
import { useActor, useCan } from '@/stores/authStore';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/overlay';
import { Input } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { deleteEntity, moderateService, saveEntity, setServiceFeatured, type CatalogTable } from '@/services/catalogService';
import { placeName } from '@/services/bookingService';
import { AMENITIES, AMENITY_GROUP_LABEL } from '@/data/defaults';
import {
  ACTIVITY_CATEGORY_LABEL,
  CANCELLATION_LABEL,
  CRUISE_ACTIVITY_LABEL,
  CRUISE_ROUTE_LABEL,
  MODERATION_LABEL,
  PROPERTY_TYPE_LABEL,
  SERVICE_KIND_LABEL,
  type BadgeTone,
} from '@/constants/labels';
import type { Activity, Cruise, ImageRef, Itinerary, ModerationStatus, Partner, Property, ServiceKind, TicketPackage, TransferRoute, Unit, Vehicle } from '@/types/models';
import { formatVND } from '@/utils/format';
import { AreaF, BoolF, ChipsF, ImagesF, LinesF, NumF, SectionTitle, SelectF, TextF, useDraft } from './fields';
import { ConfirmDialog, DataTable, FilterSelect, PageHeader, Panel, Thumb, Toggle } from './ui';

type Scope = { kind: 'admin' } | { kind: 'partner'; partnerId: string };
const basePath = (s: Scope) => (s.kind === 'admin' ? '/quan-tri/san-pham' : '/doi-tac/san-pham');
const TABLE: Record<ServiceKind, CatalogTable> = { stay: 'properties', cruise: 'cruises', activity: 'activities', combo: 'combos', transfer: 'vehicles' };
const dbTable = (k: ServiceKind) => db.table(TABLE[k]);
const MOD_TONE: Record<ModerationStatus, BadgeTone> = { approved: 'success', pending: 'warning', rejected: 'danger', hidden: 'neutral', draft: 'neutral' };
const opts = <K extends string>(rec: Record<K, string>) => (Object.keys(rec) as K[]).map((k) => ({ value: k, label: rec[k] }));

export interface ProductRow {
  id: string;
  kind: ServiceKind;
  name: string;
  image?: string;
  href: string;
  partnerId: string;
  partnerName: string;
  moderation: ModerationStatus;
  status: string;
  featured: boolean;
  rating: number;
  reviews: number;
  updatedAt: string;
}

export function useProductRows(partnerId: string | null) {
  return useLive(async () => {
    const own = <T extends { partnerId: string }>(rows: T[]) => (partnerId ? rows.filter((r) => r.partnerId === partnerId) : rows);
    const [props, cruises, acts, combos, vehicles, partners] = await Promise.all([db.properties.toArray(), db.cruises.toArray(), db.activities.toArray(), db.combos.toArray(), db.vehicles.toArray(), db.partners.toArray()]);
    const pn = new Map(partners.map((p) => [p.id, p.businessName]));
    const common = (x: { id: string; name: string; partnerId: string; moderation: ModerationStatus; status: string; updatedAt: string; images: ImageRef[] }) => ({ id: x.id, name: x.name, image: x.images[0]?.src, partnerId: x.partnerId, partnerName: pn.get(x.partnerId) ?? '—', moderation: x.moderation, status: x.status, updatedAt: x.updatedAt });
    const rows: ProductRow[] = [
      ...own(props).map((p) => ({ ...common(p), kind: 'stay' as const, href: `/${p.vertical === 'villa' ? 'villa' : 'khach-san'}/${p.slug}`, featured: p.featured, rating: p.ratingAvg, reviews: p.ratingCount })),
      ...own(cruises).map((p) => ({ ...common(p), kind: 'cruise' as const, href: `/du-thuyen/${p.slug}`, featured: p.featured, rating: p.ratingAvg, reviews: p.ratingCount })),
      ...own(acts).map((p) => ({ ...common(p), kind: 'activity' as const, href: `/${p.type === 'ticket' ? 've-vui-choi' : 'tour'}/${p.slug}`, featured: p.featured, rating: p.ratingAvg, reviews: p.ratingCount })),
      ...own(combos).map((p) => ({ ...common(p), kind: 'combo' as const, href: `/combo/${p.slug}`, featured: p.featured, rating: p.ratingAvg, reviews: p.ratingCount })),
      ...own(vehicles).map((p) => ({ ...common(p), kind: 'transfer' as const, href: '/xe-dua-don', featured: false, rating: 0, reviews: 0 })),
    ];
    return rows.sort((a, b) => (a.moderation === 'pending' ? -1 : 0) - (b.moderation === 'pending' ? -1 : 0) || b.updatedAt.localeCompare(a.updatedAt));
  }, [partnerId]);
}

function SaleState({ on }: { on: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap font-semibold ${on ? 'text-success' : 'text-muted'}`}>
      <span className="size-2 rounded-full bg-current" aria-hidden />
      {on ? 'Đang bán' : 'Ngừng bán'}
    </span>
  );
}

/* ============================== DANH SÁCH ============================== */
export function ProductsPage({ scope }: { scope: Scope }) {
  const actor = useActor();
  const navigate = useNavigate();
  const { attempt } = useAsyncAction();
  const rows = useProductRows(scope.kind === 'partner' ? scope.partnerId : null);
  const [mod, setMod] = useState<ModerationStatus | 'all'>('all');
  const [kind, setKind] = useState<ServiceKind | 'all'>('all');
  const [adding, setAdding] = useState(false);
  const admin = scope.kind === 'admin';
  const canEditAll = useCan('catalog:manage:all');
  const canFeature = useCan('content:manage');
  const columns = useMemo<ColumnDef<ProductRow, unknown>[]>(
    () => [
      {
        id: 'name',
        header: 'Sản phẩm',
        accessorFn: (r) => r.name,
        cell: ({ row: { original: r } }) => (
          <div className="flex items-center gap-4">
            <Thumb src={r.image} className="h-[76px] w-[114px]" />
            <div className="min-w-0 max-w-[420px]">
              <p className="line-clamp-2 text-[16px] font-bold leading-snug text-navy">{r.name}</p>
              <p className="mt-0.5 text-[14px] text-muted">
                {SERVICE_KIND_LABEL[r.kind]}
                {admin ? ` · ${r.partnerName}` : ''}
              </p>
            </div>
          </div>
        ),
      },
      { id: 'mod', header: 'Kiểm duyệt', accessorFn: (r) => r.moderation, cell: ({ row }) => <Badge tone={MOD_TONE[row.original.moderation]}>{MODERATION_LABEL[row.original.moderation]}</Badge> },
      { id: 'st', header: 'Bán', accessorFn: (r) => r.status, cell: ({ row }) => <SaleState on={row.original.status === 'active'} /> },
      { id: 'rt', header: 'Đánh giá', accessorFn: (r) => r.rating, cell: ({ row: { original: r } }) => (r.reviews ? `${r.rating.toFixed(1).replace('.', ',')} ★ (${r.reviews})` : '—') },
      ...(admin && canFeature
        ? [
            {
              id: 'ft',
              header: 'Nổi bật',
              accessorFn: (r: ProductRow) => (r.featured ? 1 : 0),
              cell: ({ row: { original: r } }: { row: { original: ProductRow } }) =>
                r.kind === 'transfer' ? (
                  '—'
                ) : (
                  <button
                    type="button"
                    aria-pressed={r.featured}
                    aria-label={r.featured ? `Bỏ nổi bật ${r.name}` : `Đánh dấu nổi bật ${r.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      attempt(() => setServiceFeatured(r.kind, r.id, !r.featured, actor), r.featured ? 'Đã bỏ nổi bật' : 'Đã đánh dấu nổi bật');
                    }}
                    className="grid size-10 place-items-center rounded-full hover:bg-admin"
                  >
                    <Star className={r.featured ? 'size-5 fill-gold text-gold' : 'size-5 text-line-strong'} />
                  </button>
                ),
            } as ColumnDef<ProductRow, unknown>,
          ]
        : []),
    ],
    [admin, canFeature, actor, attempt],
  );
  if (!rows) return <PageSkeleton />;
  const list = rows.filter((r) => (mod === 'all' || r.moderation === mod) && (kind === 'all' || r.kind === kind));
  const pending = rows.filter((r) => r.moderation === 'pending').length;
  return (
    <>
      <PageHeader
        title={admin ? 'Sản phẩm' : 'Sản phẩm của bạn'}
        description={admin ? `${pending ? `${pending} sản phẩm đang chờ duyệt. ` : ''}Duyệt nội dung đối tác gửi lên, đánh dấu nổi bật cho trang chủ.` : 'Sản phẩm mới hoặc vừa chỉnh sửa cần Booking Hạ Long duyệt trước khi hiển thị với khách.'}
        actions={
          (!admin || canEditAll) && (
            <Button onClick={() => setAdding(true)}>
              <Plus className="size-4" /> Thêm sản phẩm
            </Button>
          )
        }
      />
      {rows.length === 0 ? (
        <EmptyState title="Chưa có sản phẩm" description="Thêm sản phẩm đầu tiên để bắt đầu nhận đặt chỗ." />
      ) : (
        <DataTable
          data={list}
          columns={columns}
          searchText={(r) => `${r.name} ${r.partnerName}`}
          searchPlaceholder="Tên sản phẩm, đối tác…"
          onRowClick={(r) => navigate(`${basePath(scope)}/${r.kind}/${r.id}`)}
          card={(r) => (
            <Link to={`${basePath(scope)}/${r.kind}/${r.id}`} className="flex gap-3.5">
              <Thumb src={r.image} />
              <span className="min-w-0">
                <span className="line-clamp-2 text-[16px] font-bold leading-snug text-navy">{r.name}</span>
                <span className="mt-0.5 block text-[14px] text-muted">{admin ? r.partnerName : SERVICE_KIND_LABEL[r.kind]}</span>
                <span className="mt-2 flex flex-wrap items-center gap-3 text-[14px]">
                  <Badge tone={MOD_TONE[r.moderation]}>{MODERATION_LABEL[r.moderation]}</Badge>
                  <SaleState on={r.status === 'active'} />
                </span>
              </span>
            </Link>
          )}
          toolbar={
            <>
              <FilterSelect label="Loại" value={kind} onChange={setKind} options={[{ value: 'all' as const, label: 'Mọi loại' }, ...opts(SERVICE_KIND_LABEL)]} />
              <FilterSelect label="Kiểm duyệt" value={mod} onChange={setMod} options={[{ value: 'all' as const, label: 'Mọi trạng thái' }, ...opts(MODERATION_LABEL)]} />
            </>
          }
        />
      )}
      <Modal open={adding} onOpenChange={setAdding} size="sm" title="Thêm sản phẩm" description="Chọn loại sản phẩm. Combo được Booking Hạ Long thiết kế từ các sản phẩm sẵn có.">
        <ul className="grid gap-2">
          {(['stay', 'cruise', 'activity', 'transfer'] as ServiceKind[]).map((k) => (
            <li key={k}>
              <Link to={`${basePath(scope)}/${k}/moi`} className="flex min-h-[48px] items-center justify-between rounded-[12px] border border-line px-4 font-medium text-navy hover:border-teal">
                {SERVICE_KIND_LABEL[k]} <Plus className="size-4 text-teal" />
              </Link>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}

/* ============================== MẶC ĐỊNH SẢN PHẨM MỚI ============================== */
function newProduct(kind: ServiceKind, partnerId: string, areaId: string): Record<string, unknown> {
  const listing = {
    partnerId,
    slug: '',
    name: '',
    shortDescription: '',
    description: '',
    highlights: [],
    images: [],
    areaId,
    address: '',
    location: { lat: 20.955, lng: 107.045, approximate: true },
    cancellationPolicy: 'moderate' as const,
    faq: [],
    status: 'active' as const,
    moderation: 'pending' as const,
    featured: false,
    ratingAvg: 0,
    ratingCount: 0,
    isDemo: false,
  };
  if (kind === 'stay')
    return {
      ...listing,
      vertical: 'hotel',
      type: 'hotel',
      stars: 3,
      amenityCodes: [],
      seaView: false,
      familyFriendly: false,
      nearAttractions: false,
      checkInTime: '14:00',
      checkOutTime: '12:00',
      policies: { children: 'Trẻ dưới 5 tuổi ở miễn phí khi ngủ chung giường với bố mẹ.', extraBed: 'Giường phụ có tính phí.', pets: 'Không nhận thú cưng.', smoking: 'Không hút thuốc trong phòng.', rules: ['Xuất trình CCCD/hộ chiếu khi nhận phòng'] },
      nearby: [],
    } satisfies Omit<Property, 'id' | 'createdAt' | 'updatedAt'>;
  if (kind === 'cruise')
    return {
      ...listing,
      type: 'overnight',
      stars: 4,
      route: 'ha-long',
      port: 'Cảng tàu khách quốc tế Tuần Châu',
      capacity: 20,
      privateCharter: false,
      amenityCodes: [],
      activities: [],
      includes: [],
      excludes: [],
      info: { pickup: '', checkIn: '', children: '', surcharge: '', weather: 'Lịch trình có thể thay đổi theo thời tiết và quy định của Ban quản lý vịnh.', notes: [] },
      itineraries: [{ code: '2d1n', label: '2 ngày 1 đêm', nights: 1, summary: '', days: [] }],
    } satisfies Omit<Cruise, 'id' | 'createdAt' | 'updatedAt'>;
  if (kind === 'activity')
    return {
      ...listing,
      type: 'tour',
      category: 'bay_tour',
      durationLabel: '4 tiếng',
      durationHours: 4,
      meetingPoint: '',
      includes: [],
      excludes: [],
      conditions: [],
      redemption: 'Xuất trình mã đặt chỗ hoặc voucher tại điểm hẹn.',
      validity: 'Chỉ dùng cho ngày và khung giờ đã chọn.',
      instantConfirm: true,
      operatingDays: [],
    } satisfies Omit<Activity, 'id' | 'createdAt' | 'updatedAt'>;
  return { partnerId, slug: '', name: '', type: 'sedan', seats: 4, luggage: 2, amenities: [], policies: [], images: [], fleetSize: 1, cancellationPolicy: 'moderate', status: 'active', moderation: 'pending', isDemo: false } satisfies Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'>;
}

/* ============================== SỬA SẢN PHẨM ============================== */
export function ProductEditorPage({ scope }: { scope: Scope }) {
  const { kind: k, id } = useParams();
  const kind = (['stay', 'cruise', 'activity', 'combo', 'transfer'] as ServiceKind[]).includes(k as ServiceKind) ? (k as ServiceKind) : null;
  const isNew = id === 'moi';
  const data = useLive(async () => {
    if (!kind) return null;
    const [row, areas, partners] = await Promise.all([isNew ? null : dbTable(kind).get(id!), db.areas.toArray(), db.partners.toArray()]);
    return { row: (row as Record<string, unknown> | undefined) ?? null, areas: areas.sort((a, b) => a.sortOrder - b.sortOrder), partners };
  }, [kind, id]);
  if (!kind || (kind === 'combo' && isNew)) return <EmptyState title="Không hỗ trợ loại sản phẩm này" action={<Button asChild variant="outline"><Link to={basePath(scope)}>Về danh sách</Link></Button>} />;
  if (!data) return <PageSkeleton />;
  if (!isNew && !data.row) return <EmptyState title="Không tìm thấy sản phẩm" action={<Button asChild variant="outline"><Link to={basePath(scope)}>Về danh sách</Link></Button>} />;
  if (scope.kind === 'partner' && data.row && data.row.partnerId !== scope.partnerId) return <EmptyState title="Sản phẩm không thuộc đối tác của bạn" />;
  const initial = data.row ?? newProduct(kind, scope.kind === 'partner' ? scope.partnerId : (data.partners.find((p) => p.status === 'approved')?.id ?? ''), data.areas[0]?.id ?? '');
  return <Editor key={String(data.row?.updatedAt ?? 'new')} scope={scope} kind={kind} initial={initial} isNew={isNew} areas={data.areas} partners={data.partners} />;
}

function Editor({ scope, kind, initial, isNew, areas, partners }: { scope: Scope; kind: ServiceKind; initial: Record<string, unknown>; isNew: boolean; areas: { id: string; name: string }[]; partners: Partner[] }) {
  const actor = useActor();
  const navigate = useNavigate();
  const { attempt, pending } = useAsyncAction();
  const f = useDraft(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [modAction, setModAction] = useState<ModerationStatus | null>(null);
  const admin = scope.kind === 'admin';
  const canEditAll = useCan('catalog:manage:all');
  const canEdit = !admin || canEditAll;
  const d = f.draft as Record<string, unknown>;
  const listing = kind !== 'transfer';
  const moderation = d.moderation as ModerationStatus;

  const validate = () => {
    const e: Record<string, string> = {};
    if (String(d.name ?? '').trim().length < 3) e.name = 'Nhập tên sản phẩm (tối thiểu 3 ký tự)';
    if (listing && String(d.shortDescription ?? '').trim().length < 10) e.shortDescription = 'Mô tả ngắn tối thiểu 10 ký tự';
    if (listing && !d.areaId) e.areaId = 'Chọn khu vực';
    if (listing && String(d.address ?? '').trim().length < 5) e.address = 'Nhập địa chỉ';
    if (!(d.images as ImageRef[]).length) e.images = 'Chọn ít nhất 1 ảnh';
    if ((d.images as ImageRef[]).some((i) => i.alt.trim().length < 3)) e.images = 'Mỗi ảnh cần mô tả (alt) để hỗ trợ người khiếm thị';
    if (admin && isNew && !d.partnerId) e.partnerId = 'Chọn đối tác cung cấp';
    if (kind === 'combo' && Number(d.pricePerAdult) <= 0) e.pricePerAdult = 'Giá phải lớn hơn 0';
    if (kind === 'transfer' && Number(d.seats) < 1) e.seats = 'Số chỗ tối thiểu 1';
    setErrors(e);
    if (Object.keys(e).length) document.getElementById('bo-main')?.scrollTo({ top: 0, behavior: 'smooth' });
    return !Object.keys(e).length;
  };

  const save = async (asDraft = false) => {
    if (!validate()) return;
    const payload = { ...d, ...(asDraft ? { moderation: 'draft' } : {}), ...(admin && isNew ? { moderation: 'approved' } : {}) };
    let savedId = '';
    const ok = await attempt(async () => {
      const r = await saveEntity(TABLE[kind], payload, actor);
      savedId = r.id;
    }, scope.kind === 'partner' && !asDraft ? 'Đã lưu và gửi duyệt' : 'Đã lưu sản phẩm');
    if (ok && isNew) navigate(`${basePath(scope)}/${kind}/${savedId}`, { replace: true });
    if (ok) f.setDirty(false);
  };

  const MOD_ACTIONS: Partial<Record<ModerationStatus, { label: string; tone: 'primary' | 'danger'; reason?: boolean }>> = {
    approved: { label: 'Duyệt & hiển thị', tone: 'primary' },
    rejected: { label: 'Từ chối', tone: 'danger', reason: true },
    hidden: { label: 'Ẩn khỏi website', tone: 'danger' },
  };
  const modOptions: ModerationStatus[] = moderation === 'approved' ? ['hidden'] : moderation === 'pending' ? ['approved', 'rejected'] : ['approved'];
  const publicHref = kind === 'stay' ? `/${d.vertical === 'villa' ? 'villa' : 'khach-san'}/${d.slug}` : kind === 'cruise' ? `/du-thuyen/${d.slug}` : kind === 'activity' ? `/${d.type === 'ticket' ? 've-vui-choi' : 'tour'}/${d.slug}` : kind === 'combo' ? `/combo/${d.slug}` : '/xe-dua-don';

  return (
    <>
      <PageHeader
        back={{ to: basePath(scope), label: 'Sản phẩm' }}
        title={isNew ? `Thêm ${SERVICE_KIND_LABEL[kind].toLowerCase()}` : String(d.name || 'Sản phẩm')}
        description={
          !isNew && (
            <span className="inline-flex flex-wrap items-center gap-2">
              {SERVICE_KIND_LABEL[kind]} <Badge tone={MOD_TONE[moderation]}>{MODERATION_LABEL[moderation]}</Badge>
              {moderation === 'approved' && d.status === 'active' && (
                <Link to={publicHref} target="_blank" className="inline-flex items-center gap-1 text-teal hover:underline">
                  Xem trên website <ExternalLink className="size-3.5" />
                </Link>
              )}
            </span>
          )
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {admin &&
              !isNew &&
              modOptions.map((m) => (
                <Button key={m} variant={MOD_ACTIONS[m]!.tone === 'danger' ? 'outline' : 'secondary'} onClick={() => setModAction(m)}>
                  {m === 'approved' ? <Check className="size-4" /> : m === 'hidden' ? <EyeOff className="size-4" /> : <X className="size-4" />}
                  {MOD_ACTIONS[m]!.label}
                </Button>
              ))}
            {scope.kind === 'partner' && (isNew || moderation === 'draft' || moderation === 'rejected') && (
              <Button variant="outline" loading={pending} onClick={() => save(true)}>
                Lưu nháp
              </Button>
            )}
            {canEdit && (
              <Button loading={pending} onClick={() => save()}>
                {scope.kind === 'partner' ? 'Lưu & gửi duyệt' : 'Lưu thay đổi'}
              </Button>
            )}
          </div>
        }
      />
      {Object.keys(errors).length > 0 && (
        <div className="mb-4 rounded-[12px] border border-danger/30 bg-danger-50 px-4 py-3 text-[14.5px]" role="alert">
          <p className="font-semibold text-danger">Vui lòng kiểm tra lại:</p>
          <ul className="mt-1 list-disc pl-5">
            {Object.values(errors).map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}
      {scope.kind === 'partner' && moderation === 'approved' && f.dirty && <p className="mb-4 rounded-[12px] bg-warning-50 px-4 py-2.5 text-[14.5px]">Sản phẩm đang hiển thị. Sau khi lưu, nội dung mới cần được duyệt lại.</p>}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Panel>
            <SectionTitle>Thông tin chung</SectionTitle>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextF f={f} path="name" label="Tên sản phẩm" required error={errors.name} className="sm:col-span-2" />
              {listing && <AreaF f={f} path="shortDescription" label="Mô tả ngắn" required error={errors.shortDescription} rows={2} className="sm:col-span-2" hint="Hiển thị trên thẻ sản phẩm, 1–2 câu" />}
              {listing && <AreaF f={f} path="description" label="Giới thiệu chi tiết" rows={6} className="sm:col-span-2" />}
              {listing && <LinesF f={f} path="highlights" label="Điểm nổi bật" rows={4} className="sm:col-span-2" />}
              <TextF f={f} path="slug" label="Đường dẫn (slug)" hint="Bỏ trống để tạo tự động từ tên" />
              <SelectF f={f} path="cancellationPolicy" label="Chính sách huỷ" options={opts(CANCELLATION_LABEL)} />
            </div>
          </Panel>

          {listing && (
            <Panel>
              <SectionTitle>Vị trí</SectionTitle>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SelectF f={f} path="areaId" label="Khu vực" required error={errors.areaId} options={areas.map((a) => ({ value: a.id, label: a.name }))} />
                <TextF f={f} path="address" label="Địa chỉ" required error={errors.address} />
                <NumF f={f} path="location.lat" label="Vĩ độ" step={0.0001} min={20} max={22} />
                <NumF f={f} path="location.lng" label="Kinh độ" step={0.0001} min={106} max={108.5} />
                <div className="sm:col-span-2">
                  <BoolF f={f} path="location.approximate" label="Toạ độ gần đúng" description="Bật nếu chưa xác minh vị trí thực tế – website sẽ ghi chú cho khách." />
                </div>
              </div>
            </Panel>
          )}

          {kind === 'stay' && <StayFields f={f} />}
          {kind === 'cruise' && <CruiseFields f={f} />}
          {kind === 'activity' && <ActivityFields f={f} />}
          {kind === 'combo' && <ComboFields f={f} />}
          {kind === 'transfer' && <VehicleFields f={f} errors={errors} />}

          <Panel>
            <SectionTitle>Hình ảnh</SectionTitle>
            <ImagesF value={(d.images as ImageRef[]) ?? []} onChange={(v) => f.set('images', v)} label={<span>Ảnh hiển thị {errors.images && <span className="ml-2 text-[14px] font-normal text-danger">{errors.images}</span>}</span>} />
          </Panel>

          {listing && (
            <Panel>
              <SectionTitle>Câu hỏi thường gặp</SectionTitle>
              <FaqEditor value={(d.faq as { q: string; a: string }[]) ?? []} onChange={(v) => f.set('faq', v)} />
            </Panel>
          )}

          {!isNew && (kind === 'stay' || (kind === 'cruise' && d.type === 'overnight')) && <UnitsPanel parentKind={kind === 'stay' ? 'property' : 'cruise'} parentId={String(d.id)} partnerId={String(d.partnerId)} word={kind === 'stay' ? (d.vertical === 'villa' ? 'căn' : 'loại phòng') : 'hạng cabin'} />}
          {!isNew && (kind === 'activity' || (kind === 'cruise' && d.type === 'day')) && <PackagesPanel parentKind={kind === 'activity' ? 'activity' : 'cruise'} parentId={String(d.id)} partnerId={String(d.partnerId)} />}
          {!isNew && kind === 'transfer' && admin && <RoutePricesPanel vehicleId={String(d.id)} />}
          {isNew && kind !== 'transfer' && <p className="rounded-[12px] bg-admin px-4 py-3 text-[14.5px] text-muted">Lưu sản phẩm trước, sau đó thêm {kind === 'stay' ? 'loại phòng' : kind === 'cruise' ? 'cabin hoặc gói vé' : 'gói vé'} và giá.</p>}
        </div>

        <div className="space-y-5 xl:sticky xl:top-[88px]">
          <Panel title="Trạng thái bán">
            <Toggle checked={d.status === 'active'} onChange={(v) => f.set('status', v ? 'active' : 'inactive')} label="Đang mở bán" description="Tắt để tạm ngừng nhận đặt chỗ mà không xoá sản phẩm." />
            {admin && isNew && (
              <div className="mt-4">
                <SelectF f={f} path="partnerId" label="Đối tác cung cấp" required error={errors.partnerId} options={partners.filter((p) => p.status === 'approved').map((p) => ({ value: p.id, label: p.businessName }))} />
              </div>
            )}
            {admin && !isNew && <p className="mt-4 text-[14px] text-muted">Đối tác: {partners.find((p) => p.id === d.partnerId)?.businessName ?? '—'}</p>}
          </Panel>
          {admin && listing && (
            <Panel title="SEO">
              <div className="space-y-4">
                <TextF f={f} path="seo.title" label="Tiêu đề trang" hint="Tối đa ~60 ký tự; bỏ trống = tên sản phẩm" />
                <AreaF f={f} path="seo.description" label="Mô tả trang" rows={3} hint="Tối đa ~160 ký tự" />
                <BoolF f={f} path="seo.noindex" label="Ẩn khỏi công cụ tìm kiếm" />
              </div>
            </Panel>
          )}
        </div>
      </div>

      {modAction && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setModAction(null)}
          title={`${MOD_ACTIONS[modAction]!.label}: ${String(d.name)}?`}
          description="Đối tác sẽ nhận thông báo về quyết định này."
          tone={MOD_ACTIONS[modAction]!.tone}
          confirmLabel={MOD_ACTIONS[modAction]!.label}
          reason={MOD_ACTIONS[modAction]!.reason ? { label: 'Lý do (gửi cho đối tác)', required: true } : undefined}
          pending={pending}
          onConfirm={async (reason) => {
            if (await attempt(() => moderateService(kind, String(d.id), modAction, actor, reason || undefined), 'Đã cập nhật kiểm duyệt')) setModAction(null);
          }}
        />
      )}
    </>
  );
}

type F = ReturnType<typeof useDraft<Record<string, unknown>>>;
const amenityOpts = (groups: string[]) => AMENITIES.filter((a) => groups.includes(a.group)).map((a) => ({ value: a.code, label: a.name }));

function StayFields({ f }: { f: F }) {
  return (
    <Panel>
      <SectionTitle>Cơ sở lưu trú</SectionTitle>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SelectF f={f} path="vertical" label="Hiển thị trong" options={[{ value: 'hotel', label: 'Khách sạn & resort' }, { value: 'villa', label: 'Villa & homestay' }]} />
        <SelectF f={f} path="type" label="Loại hình" options={opts(PROPERTY_TYPE_LABEL)} />
        <NumF f={f} path="stars" label="Hạng sao" min={0} max={5} hint="0 = không xếp hạng" />
        <TextF f={f} path="checkInTime" label="Giờ nhận phòng" type="time" />
        <TextF f={f} path="checkOutTime" label="Giờ trả phòng" type="time" />
        <NumF f={f} path="depositRate" label="Tỷ lệ cọc riêng" min={0} max={1} step={0.05} nullable hint="0,3 = 30%; trống = theo cấu hình" />
      </div>
      {f.get('vertical') === 'villa' && (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <NumF f={f} path="bedrooms" label="Phòng ngủ" />
          <NumF f={f} path="bathrooms" label="Phòng tắm" />
          <NumF f={f} path="areaM2" label="Diện tích" suffix="m²" />
          <NumF f={f} path="stdGuests" label="Khách tiêu chuẩn" />
          <NumF f={f} path="maxGuests" label="Khách tối đa" />
        </div>
      )}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <BoolF f={f} path="seaView" label="Hướng biển / vịnh" />
        <BoolF f={f} path="familyFriendly" label="Phù hợp gia đình" />
        <BoolF f={f} path="nearAttractions" label="Gần điểm tham quan" />
      </div>
      <div className="mt-5">
        <ChipsF f={f} path="amenityCodes" label="Tiện ích" options={amenityOpts(['general', 'pool', 'food', 'wellness', 'service', 'outdoor', 'family'])} hint={`Nhóm: ${['general', 'pool', 'food', 'wellness', 'service'].map((g) => AMENITY_GROUP_LABEL[g as keyof typeof AMENITY_GROUP_LABEL]).join(', ')}…`} />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <AreaF f={f} path="policies.children" label="Chính sách trẻ em" rows={2} />
        <AreaF f={f} path="policies.extraBed" label="Giường phụ" rows={2} />
        <TextF f={f} path="policies.pets" label="Thú cưng" />
        <TextF f={f} path="policies.smoking" label="Hút thuốc" />
        <LinesF f={f} path="policies.rules" label="Quy định khác" rows={3} className="sm:col-span-2" />
      </div>
    </Panel>
  );
}

function CruiseFields({ f }: { f: F }) {
  const its = (f.get('itineraries') as Itinerary[]) ?? [];
  return (
    <>
      <Panel>
        <SectionTitle>Du thuyền</SectionTitle>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SelectF f={f} path="type" label="Hình thức" options={[{ value: 'overnight', label: 'Ngủ đêm' }, { value: 'day', label: 'Trong ngày' }]} />
          <SelectF f={f} path="route" label="Tuyến" options={opts(CRUISE_ROUTE_LABEL)} />
          <NumF f={f} path="stars" label="Hạng sao" min={1} max={5} />
          <TextF f={f} path="port" label="Cảng xuất phát" className="sm:col-span-2" />
          <NumF f={f} path="capacity" label="Sức chứa (khách)" min={1} />
          <NumF f={f} path="launchedYear" label="Năm hạ thuỷ" min={1990} max={2030} nullable />
          <NumF f={f} path="depositRate" label="Tỷ lệ cọc riêng" min={0} max={1} step={0.05} nullable hint="Trống = theo cấu hình" />
        </div>
        <div className="mt-4">
          <BoolF f={f} path="privateCharter" label="Thuê riêng nguyên tàu" description="Giá tính theo tàu thay vì theo cabin" />
        </div>
        <div className="mt-5 space-y-5">
          <ChipsF f={f} path="activities" label="Hoạt động trên tàu" options={opts(CRUISE_ACTIVITY_LABEL)} />
          <ChipsF f={f} path="amenityCodes" label="Tiện ích" options={amenityOpts(['cruise', 'general', 'food', 'wellness'])} />
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LinesF f={f} path="includes" label="Bao gồm" />
          <LinesF f={f} path="excludes" label="Không bao gồm" />
          <AreaF f={f} path="info.pickup" label="Đón khách" rows={2} />
          <AreaF f={f} path="info.checkIn" label="Làm thủ tục" rows={2} />
          <AreaF f={f} path="info.children" label="Trẻ em" rows={2} />
          <AreaF f={f} path="info.surcharge" label="Phụ thu" rows={2} />
          <AreaF f={f} path="info.weather" label="Thời tiết" rows={2} className="sm:col-span-2" />
        </div>
      </Panel>
      <Panel>
        <SectionTitle
          actions={
            its.length < 3 && (
              <Button size="sm" variant="outline" onClick={() => f.set('itineraries', [...its, { code: its.some((i) => i.code === '2d1n') ? '3d2n' : '2d1n', label: '', nights: its.some((i) => i.code === '2d1n') ? 2 : 1, summary: '', days: [] }])}>
                <Plus className="size-4" /> Thêm lịch trình
              </Button>
            )
          }
        >
          Lịch trình
        </SectionTitle>
        <p className="mb-4 text-[14px] text-muted">Mỗi dòng hoạt động: <code className="rounded bg-admin px-1">giờ | tiêu đề | mô tả</code>. Ví dụ: 12:15 | Ăn trưa | Hải sản trên boong.</p>
        <div className="space-y-6">
          {its.map((_, i) => (
            <ItineraryEditor key={i} f={f} index={i} onRemove={its.length > 1 ? () => f.set('itineraries', its.filter((_, j) => j !== i)) : undefined} />
          ))}
        </div>
      </Panel>
    </>
  );
}

function ItineraryEditor({ f, index, onRemove }: { f: F; index: number; onRemove?: () => void }) {
  const base = `itineraries.${index}`;
  const it = f.get(base) as Itinerary;
  const toText = (stops: Itinerary['days'][number]['stops']) => stops.map((s) => [s.time, s.title, s.description ?? ''].join(' | ').replace(/ \| $/, '')).join('\n');
  const [texts, setTexts] = useState(() => it.days.map((d) => toText(d.stops)));
  const setDays = (days: Itinerary['days']) => f.set(`${base}.days`, days);
  return (
    <div className="rounded-[14px] border border-line p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[160px_1fr_auto]">
        <SelectF
          f={f}
          path={`${base}.code`}
          label="Loại"
          options={[
            { value: 'day', label: 'Trong ngày' },
            { value: '2d1n', label: '2 ngày 1 đêm' },
            { value: '3d2n', label: '3 ngày 2 đêm' },
          ]}
        />
        <TextF f={f} path={`${base}.label`} label="Tên hiển thị" placeholder="2 ngày 1 đêm" />
        {onRemove && (
          <Button variant="ghost" className="self-end" onClick={onRemove} aria-label="Xoá lịch trình">
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>
      <AreaF f={f} path={`${base}.summary`} label="Tóm tắt" rows={2} className="mt-4" />
      {it.days.map((_, di) => (
        <div key={di} className="mt-4 rounded-[12px] bg-admin p-3">
          <div className="flex items-end gap-2">
            <TextF f={f} path={`${base}.days.${di}.title`} label={`Ngày ${di + 1}`} className="flex-1" />
            <Button
              variant="ghost"
              aria-label={`Xoá ngày ${di + 1}`}
              onClick={() => {
                setDays(it.days.filter((_, j) => j !== di));
                setTexts(texts.filter((_, j) => j !== di));
              }}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
          <textarea
            aria-label={`Hoạt động ngày ${di + 1}`}
            className="mt-2 w-full rounded-input border border-line bg-white p-3 text-[14.5px] focus:border-teal focus:outline-none"
            rows={5}
            value={texts[di] ?? ''}
            onChange={(e) => {
              const t = [...texts];
              t[di] = e.target.value;
              setTexts(t);
              const stops = e.target.value
                .split('\n')
                .map((l) => l.split('|').map((x) => x.trim()))
                .filter((p) => p[0] && p[1])
                .map(([time, title, description]) => ({ time, title, ...(description ? { description } : {}) }));
              setDays(it.days.map((d, j) => (j === di ? { ...d, stops } : d)));
            }}
          />
        </div>
      ))}
      <Button
        size="sm"
        variant="outline"
        className="mt-3"
        onClick={() => {
          setDays([...it.days, { title: '', stops: [], meals: [] }]);
          setTexts([...texts, '']);
        }}
      >
        <Plus className="size-4" /> Thêm ngày
      </Button>
    </div>
  );
}

function ActivityFields({ f }: { f: F }) {
  return (
    <Panel>
      <SectionTitle>Tour / vé tham quan</SectionTitle>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SelectF f={f} path="type" label="Loại" options={[{ value: 'tour', label: 'Tour' }, { value: 'ticket', label: 'Vé tham quan' }]} />
        <SelectF f={f} path="category" label="Nhóm" options={opts(ACTIVITY_CATEGORY_LABEL)} />
        <TextF f={f} path="durationLabel" label="Thời lượng hiển thị" placeholder="4 tiếng" />
        <NumF f={f} path="durationHours" label="Số giờ" step={0.5} />
        <TextF f={f} path="meetingPoint" label="Điểm hẹn" className="sm:col-span-2" />
      </div>
      <div className="mt-4">
        <BoolF f={f} path="instantConfirm" label="Xác nhận ngay" description="Khách nhận voucher ngay khi thanh toán, không chờ đối tác xác nhận" />
      </div>
      <div className="mt-5">
        <ChipsF
          f={f}
          path="operatingDays"
          label="Ngày hoạt động"
          hint="Không chọn ngày nào = mở hằng ngày"
          options={[1, 2, 3, 4, 5, 6, 0].map((n) => ({ value: n, label: n === 0 ? 'Chủ nhật' : `Thứ ${n + 1}` }))}
        />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <LinesF f={f} path="includes" label="Bao gồm" />
        <LinesF f={f} path="excludes" label="Không bao gồm" />
        <LinesF f={f} path="conditions" label="Điều kiện" />
        <div className="space-y-4">
          <AreaF f={f} path="redemption" label="Cách sử dụng vé" rows={2} />
          <AreaF f={f} path="validity" label="Hiệu lực" rows={2} />
        </div>
      </div>
    </Panel>
  );
}

function ComboFields({ f }: { f: F }) {
  const comps = (f.get('components') as { label: string; detail: string }[]) ?? [];
  return (
    <Panel>
      <SectionTitle>Combo</SectionTitle>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <NumF f={f} path="days" label="Số ngày" min={1} />
        <NumF f={f} path="nights" label="Số đêm" />
        <NumF f={f} path="dailyCapacity" label="Suất mỗi ngày" min={1} />
        <NumF f={f} path="pricePerAdult" label="Giá người lớn" suffix="₫" step={10000} />
        <NumF f={f} path="pricePerChild" label="Giá trẻ em" suffix="₫" step={10000} />
        <NumF f={f} path="weekendSurcharge" label="Phụ thu T6, T7, lễ" suffix="₫" step={10000} hint="Mỗi người lớn" />
        <TextF f={f} path="validFrom" label="Áp dụng từ" type="date" />
        <TextF f={f} path="validTo" label="Đến ngày" type="date" />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <LinesF f={f} path="includes" label="Bao gồm" />
        <LinesF f={f} path="excludes" label="Không bao gồm" />
        <LinesF f={f} path="surchargeNotes" label="Ghi chú phụ thu" className="sm:col-span-2" />
      </div>
      <div className="mt-5">
        <p className="mb-2 text-[14.5px] font-medium">Cấu phần combo</p>
        <ul className="divide-y divide-line rounded-[12px] border border-line">
          {comps.map((c, i) => (
            <li key={i} className="px-4 py-2.5 text-[14.5px]">
              <span className="font-medium text-navy">{c.label}</span> <span className="text-muted">· {c.detail}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13.5px] text-muted">Cấu phần gắn với tồn kho phòng, vé và xe; thay đổi cấu phần cần tạo combo mới để không ảnh hưởng đơn đã đặt.</p>
      </div>
    </Panel>
  );
}

function VehicleFields({ f, errors }: { f: F; errors: Record<string, string> }) {
  return (
    <Panel>
      <SectionTitle>Xe đưa đón</SectionTitle>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <SelectF
          f={f}
          path="type"
          label="Loại xe"
          options={[
            { value: 'sedan', label: 'Sedan' },
            { value: 'suv', label: 'SUV / 7 chỗ' },
            { value: 'van', label: 'Van 16 chỗ' },
            { value: 'limousine', label: 'Limousine' },
            { value: 'bus', label: 'Xe khách' },
          ]}
        />
        <NumF f={f} path="seats" label="Chỗ khách" min={1} error={errors.seats} />
        <NumF f={f} path="luggage" label="Hành lý" />
        <NumF f={f} path="fleetSize" label="Số xe" min={1} hint="Tồn mỗi ngày" />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <LinesF f={f} path="amenities" label="Tiện nghi" />
        <LinesF f={f} path="policies" label="Quy định" />
      </div>
    </Panel>
  );
}

function FaqEditor({ value, onChange }: { value: { q: string; a: string }[]; onChange: (v: { q: string; a: string }[]) => void }) {
  return (
    <div className="space-y-3">
      {value.map((x, i) => (
        <div key={i} className="grid grid-cols-1 gap-2 rounded-[12px] bg-admin p-3 sm:grid-cols-[1fr_auto]">
          <div className="space-y-2">
            <Input aria-label={`Câu hỏi ${i + 1}`} placeholder="Câu hỏi" value={x.q} onChange={(e) => onChange(value.map((y, j) => (j === i ? { ...y, q: e.target.value } : y)))} />
            <textarea aria-label={`Trả lời ${i + 1}`} placeholder="Trả lời" rows={2} className="w-full rounded-input border border-line bg-white p-3 text-[14.5px] focus:border-teal focus:outline-none" value={x.a} onChange={(e) => onChange(value.map((y, j) => (j === i ? { ...y, a: e.target.value } : y)))} />
          </div>
          <Button variant="ghost" aria-label={`Xoá câu hỏi ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <Button size="sm" variant="outline" onClick={() => onChange([...value, { q: '', a: '' }])}>
        <Plus className="size-4" /> Thêm câu hỏi
      </Button>
    </div>
  );
}

/* ============================== PHÒNG / CABIN ============================== */
function UnitsPanel({ parentKind, parentId, partnerId, word }: { parentKind: 'property' | 'cruise'; parentId: string; partnerId: string; word: string }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const units = useLive(async () => (await db.units.where('parentId').equals(parentId).toArray()).sort((a, b) => a.sortOrder - b.sortOrder), [parentId]);
  const [edit, setEdit] = useState<Partial<Unit> | null>(null);
  const [off, setOff] = useState<Unit | null>(null);
  const blank: Partial<Unit> = {
    parentKind,
    parentId,
    partnerId,
    name: '',
    description: '',
    areaM2: 25,
    bedType: '1 giường đôi',
    view: '',
    balcony: false,
    stdAdults: 2,
    maxAdults: 3,
    maxChildren: 1,
    extraAdultFee: 0,
    extraChildFee: 0,
    amenityCodes: [],
    images: [],
    totalUnits: 1,
    basePrice: 0,
    weekendPrice: 0,
    holidayPrice: 0,
    peakPrice: 0,
    ratePlans: [{ id: 'room_only', name: 'Chỉ phòng', breakfast: false, cancellationPolicy: null, payment: 'prepay', priceDelta: 0 }],
    sortOrder: (units?.length ?? 0) + 1,
    status: 'active',
  };
  return (
    <Panel padded={false}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="text-[16px] font-semibold text-navy">{word[0].toUpperCase() + word.slice(1)} & giá</h2>
        <Button size="sm" variant="outline" onClick={() => setEdit(blank)}>
          <Plus className="size-4" /> Thêm {word}
        </Button>
      </div>
      {!units?.length ? (
        <p className="p-5 text-[14.5px] text-muted">Chưa có {word} nào. Thêm ít nhất một {word} để mở bán.</p>
      ) : (
        <ul className="divide-y divide-line">
          {units.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-[14.5px]">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-navy">
                  {u.name} {u.status !== 'active' && <Badge>Ngừng bán</Badge>}
                </p>
                <p className="text-[13.5px] text-muted">
                  {u.totalUnits} {word} · tối đa {u.maxAdults} NL + {u.maxChildren} TE · {u.areaM2} m²
                </p>
              </div>
              <p className="tabular text-right">
                {formatVND(u.basePrice)}
                <span className="block text-[13.5px] text-muted">cuối tuần {formatVND(u.weekendPrice)}</span>
              </p>
              <div className="flex">
                <Button size="sm" variant="ghost" onClick={() => setEdit(u)} aria-label={`Sửa ${u.name}`}>
                  <Pencil className="size-4" />
                </Button>
                {u.status === 'active' && (
                  <Button size="sm" variant="ghost" onClick={() => setOff(u)} aria-label={`Ngừng bán ${u.name}`}>
                    <EyeOff className="size-4" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {edit && <UnitDialog key={edit.id ?? 'new'} unit={edit} word={word} onClose={() => setEdit(null)} />}
      {off && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setOff(null)}
          title={`Ngừng bán ${off.name}?`}
          description="Đơn đã đặt giữ nguyên. Có thể mở bán lại bằng cách sửa và bật trạng thái."
          tone="danger"
          pending={pending}
          onConfirm={async () => {
            if (await attempt(() => deleteEntity('units', off.id, actor), 'Đã ngừng bán')) setOff(null);
          }}
        />
      )}
    </Panel>
  );
}

function UnitDialog({ unit, word, onClose }: { unit: Partial<Unit>; word: string; onClose: () => void }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const f = useDraft(unit as Record<string, unknown>);
  const [err, setErr] = useState('');
  const d = f.draft as Partial<Unit>;
  const submit = async () => {
    if (!d.name?.trim()) return setErr(`Nhập tên ${word}`);
    if (!d.basePrice || d.basePrice <= 0) return setErr('Giá ngày thường phải lớn hơn 0');
    if ((d.maxAdults ?? 0) < (d.stdAdults ?? 0)) return setErr('Số người lớn tối đa phải ≥ tiêu chuẩn');
    const fill = { ...d, weekendPrice: d.weekendPrice || d.basePrice, holidayPrice: d.holidayPrice || d.weekendPrice || d.basePrice, peakPrice: d.peakPrice || d.weekendPrice || d.basePrice };
    if (await attempt(() => saveEntity('units', fill, actor), 'Đã lưu')) onClose();
  };
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="lg"
      title={unit.id ? `Sửa ${unit.name}` : `Thêm ${word}`}
      footer={
        <div className="flex items-center justify-end gap-2">
          {err && (
            <p className="mr-auto text-[14px] text-danger" role="alert">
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TextF f={f} path="name" label="Tên" required className="sm:col-span-2" />
        <NumF f={f} path="totalUnits" label={`Số ${word}`} min={0} hint="Tồn mặc định mỗi đêm" />
        <AreaF f={f} path="description" label="Mô tả" rows={2} className="sm:col-span-3" />
        <NumF f={f} path="areaM2" label="Diện tích" suffix="m²" />
        <TextF f={f} path="bedType" label="Giường" />
        <TextF f={f} path="view" label="Hướng nhìn" />
        <NumF f={f} path="stdAdults" label="Người lớn tiêu chuẩn" min={1} />
        <NumF f={f} path="maxAdults" label="Người lớn tối đa" min={1} />
        <NumF f={f} path="maxChildren" label="Trẻ em tối đa" />
        <NumF f={f} path="basePrice" label="Giá ngày thường" suffix="₫" step={50000} required />
        <NumF f={f} path="weekendPrice" label="Giá cuối tuần" suffix="₫" step={50000} hint="Trống = giá thường" />
        <NumF f={f} path="peakPrice" label="Giá cao điểm" suffix="₫" step={50000} />
        <NumF f={f} path="holidayPrice" label="Giá ngày lễ" suffix="₫" step={50000} />
        <NumF f={f} path="extraAdultFee" label="Phụ thu người lớn / đêm" suffix="₫" step={50000} />
        <NumF f={f} path="extraChildFee" label="Phụ thu trẻ em / đêm" suffix="₫" step={50000} />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <BoolF f={f} path="balcony" label="Có ban công" />
        <Toggle checked={d.status === 'active'} onChange={(v) => f.set('status', v ? 'active' : 'inactive')} label="Đang mở bán" />
      </div>
      <div className="mt-5">
        <ImagesF value={d.images ?? []} onChange={(v) => f.set('images', v)} label="Ảnh" max={6} />
      </div>
    </Modal>
  );
}

/* ============================== GÓI VÉ ============================== */
function PackagesPanel({ parentKind, parentId, partnerId }: { parentKind: 'cruise' | 'activity'; parentId: string; partnerId: string }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const pkgs = useLive(async () => (await db.packages.where('parentId').equals(parentId).toArray()).sort((a, b) => a.sortOrder - b.sortOrder), [parentId]);
  const [edit, setEdit] = useState<Partial<TicketPackage> | null>(null);
  const [off, setOff] = useState<TicketPackage | null>(null);
  const blank: Partial<TicketPackage> = { parentKind, parentId, partnerId, name: '', description: '', benefits: [], conditions: [], priceAdult: 0, priceChild: 0, priceSenior: null, timeslots: ['08:00'], capacityPerSlot: 20, sortOrder: (pkgs?.length ?? 0) + 1, status: 'active' };
  return (
    <Panel padded={false}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="text-[16px] font-semibold text-navy">Gói vé & khung giờ</h2>
        <Button size="sm" variant="outline" onClick={() => setEdit(blank)}>
          <Plus className="size-4" /> Thêm gói
        </Button>
      </div>
      {!pkgs?.length ? (
        <p className="p-5 text-[14.5px] text-muted">Chưa có gói vé. Thêm ít nhất một gói để mở bán.</p>
      ) : (
        <ul className="divide-y divide-line">
          {pkgs.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-[14.5px]">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-navy">
                  {p.name} {p.status !== 'active' && <Badge>Ngừng bán</Badge>}
                </p>
                <p className="text-[13.5px] text-muted">
                  {p.timeslots.join(', ')} · {p.capacityPerSlot} chỗ mỗi khung giờ
                </p>
              </div>
              <p className="tabular text-right">
                {formatVND(p.priceAdult)}
                <span className="block text-[13.5px] text-muted">trẻ em {formatVND(p.priceChild)}</span>
              </p>
              <div className="flex">
                <Button size="sm" variant="ghost" onClick={() => setEdit(p)} aria-label={`Sửa ${p.name}`}>
                  <Pencil className="size-4" />
                </Button>
                {p.status === 'active' && (
                  <Button size="sm" variant="ghost" onClick={() => setOff(p)} aria-label={`Ngừng bán ${p.name}`}>
                    <EyeOff className="size-4" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {edit && <PackageDialog key={edit.id ?? 'new'} pkg={edit} onClose={() => setEdit(null)} />}
      {off && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setOff(null)}
          title={`Ngừng bán ${off.name}?`}
          tone="danger"
          pending={pending}
          onConfirm={async () => {
            if (await attempt(() => deleteEntity('packages', off.id, actor), 'Đã ngừng bán')) setOff(null);
          }}
        />
      )}
    </Panel>
  );
}

function PackageDialog({ pkg, onClose }: { pkg: Partial<TicketPackage>; onClose: () => void }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const f = useDraft(pkg as Record<string, unknown>);
  const [slots, setSlots] = useState((pkg.timeslots ?? []).join(', '));
  const [err, setErr] = useState('');
  const d = f.draft as Partial<TicketPackage>;
  const submit = async () => {
    const timeslots = slots
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!d.name?.trim()) return setErr('Nhập tên gói');
    if (!d.priceAdult || d.priceAdult <= 0) return setErr('Giá người lớn phải lớn hơn 0');
    if (!timeslots.length || timeslots.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return setErr('Khung giờ dạng HH:MM, cách nhau bởi dấu phẩy');
    if (await attempt(() => saveEntity('packages', { ...d, timeslots: [...new Set(timeslots)].sort() }, actor), 'Đã lưu gói')) onClose();
  };
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="lg"
      title={pkg.id ? `Sửa ${pkg.name}` : 'Thêm gói vé'}
      footer={
        <div className="flex items-center justify-end gap-2">
          {err && (
            <p className="mr-auto text-[14px] text-danger" role="alert">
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TextF f={f} path="name" label="Tên gói" required className="sm:col-span-2" />
        <TextF f={f} path="seatClass" label="Hạng chỗ / loại vé" />
        <AreaF f={f} path="description" label="Mô tả" rows={2} className="sm:col-span-3" />
        <NumF f={f} path="priceAdult" label="Giá người lớn" suffix="₫" step={10000} required />
        <NumF f={f} path="priceChild" label="Giá trẻ em" suffix="₫" step={10000} />
        <NumF f={f} path="priceSenior" label="Giá người cao tuổi" suffix="₫" step={10000} nullable hint="Trống = không áp dụng" />
        <label className="sm:col-span-2">
          <span className="mb-1.5 block text-[14.5px] font-medium">Khung giờ</span>
          <Input value={slots} onChange={(e) => setSlots(e.target.value)} placeholder="08:00, 13:30" />
        </label>
        <NumF f={f} path="capacityPerSlot" label="Chỗ mỗi khung giờ" min={1} />
        <LinesF f={f} path="benefits" label="Quyền lợi" rows={3} className="sm:col-span-3 lg:col-span-1" />
        <LinesF f={f} path="conditions" label="Điều kiện" rows={3} className="sm:col-span-3 lg:col-span-2" />
      </div>
      <div className="mt-4">
        <Toggle checked={d.status === 'active'} onChange={(v) => f.set('status', v ? 'active' : 'inactive')} label="Đang mở bán" />
      </div>
    </Modal>
  );
}

/* ============================== GIÁ TUYẾN XE (quản trị) ============================== */
function RoutePricesPanel({ vehicleId }: { vehicleId: string }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const routes = useLive(() => db.transferRoutes.toArray(), []);
  const [vals, setVals] = useState<Record<string, string>>({});
  if (!routes) return null;
  const changed = routes.filter((r) => vals[r.id] !== undefined && Number(vals[r.id] || 0) !== (r.prices[vehicleId] ?? 0));
  return (
    <Panel padded={false}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="text-[16px] font-semibold text-navy">Giá theo tuyến (mỗi chặng)</h2>
        <Button
          size="sm"
          disabled={!changed.length}
          loading={pending}
          onClick={async () => {
            const ok = await attempt(async () => {
              for (const r of changed) {
                const n = Number(vals[r.id] || 0);
                const prices = { ...r.prices };
                if (n > 0) prices[vehicleId] = n;
                else delete prices[vehicleId];
                await saveEntity<TransferRoute>('transferRoutes', { ...r, prices }, actor);
              }
            }, 'Đã lưu giá tuyến');
            if (ok) setVals({});
          }}
        >
          Lưu giá tuyến
        </Button>
      </div>
      <ul className="divide-y divide-line">
        {routes.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-[14.5px]">
            <span className="min-w-0 flex-1">
              {placeName(r.from)} → {placeName(r.to)} <span className="text-[13.5px] text-muted">· {r.distanceKm} km</span>
            </span>
            <Input aria-label={`Giá ${placeName(r.from)} → ${placeName(r.to)}`} type="number" min={0} step={50000} className="h-10 w-[160px]" placeholder="Không chạy" value={vals[r.id] ?? (r.prices[vehicleId] ? String(r.prices[vehicleId]) : '')} onChange={(e) => setVals({ ...vals, [r.id]: e.target.value })} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
