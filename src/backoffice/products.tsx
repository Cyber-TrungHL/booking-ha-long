import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Check, ChevronDown, ChevronLeft, EyeOff, ExternalLink, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import { db } from '@/database/db';
import { useAsyncAction, useLive, useMediaQuery } from '@/hooks/useData';
import { useActor, useCan } from '@/stores/authStore';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/overlay';
import { Field, Input, Textarea } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { deleteEntity, moderateService, saveEntity, setServiceFeatured, type CatalogTable } from '@/services/catalogService';
import { placeName } from '@/services/bookingService';
import { MotionButton } from '@/features/scene/PageHero';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { AMENITIES } from '@/data/defaults';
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
import { formatDateTime } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';
import { AreaF, BoolF, ChipsF, growFrom, ImagesF, LinesF, NumF, SelectF, TextF, useDraft } from './fields';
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
  // Giữ ở đây vì Editor được tạo lại sau mỗi lần lưu sản phẩm, giá tuyến đang nhập dở sẽ mất
  const [routeVals, setRouteVals] = useState<Record<string, string>>({});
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
  return <Editor key={String(data.row?.updatedAt ?? 'new')} scope={scope} kind={kind} initial={initial} isNew={isNew} areas={data.areas} partners={data.partners} routeVals={routeVals} setRouteVals={setRouteVals} />;
}

function Editor({ scope, kind, initial, isNew, areas, partners, routeVals, setRouteVals }: { scope: Scope; kind: ServiceKind; initial: Record<string, unknown>; isNew: boolean; areas: { id: string; name: string }[]; partners: Partner[]; routeVals: Record<string, string>; setRouteVals: (v: Record<string, string>) => void }) {
  const actor = useActor();
  const navigate = useNavigate();
  const { attempt, pending } = useAsyncAction();
  const f = useDraft(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(0);
  const errorBox = useRef<HTMLDivElement>(null);
  const [modAction, setModAction] = useState<ModerationStatus | null>(null);
  const wide = useMediaQuery('(min-width: 1280px)');
  const admin = scope.kind === 'admin';
  const canEditAll = useCan('catalog:manage:all');
  const canEdit = !admin || canEditAll;
  const d = f.draft as Record<string, unknown>;
  const listing = kind !== 'transfer';
  const moderation = d.moderation as ModerationStatus;

  // Lưu không được: đưa màn hình và con trỏ tới khối báo lỗi (khối này chỉ có mặt sau khi vẽ lại)
  useEffect(() => {
    if (!failed) return;
    errorBox.current?.focus({ preventScroll: true });
    errorBox.current?.scrollIntoView({ behavior: glide(), block: 'start' });
  }, [failed]);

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
    if (Object.keys(e).length) setFailed((n) => n + 1);
    return !Object.keys(e).length;
  };

  const save = async (asDraft = false) => {
    if (!validate()) return;
    // Đối tác bấm gửi duyệt thì phải ghi rõ 'pending', nếu không bản nháp cũ vẫn là bản nháp
    const payload = { ...d, ...(asDraft ? { moderation: 'draft' } : admin ? (isNew ? { moderation: 'approved' } : {}) : { moderation: 'pending' }) };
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
  // Ảnh, đường dẫn và trạng thái đầu trang lấy theo bản đã lưu
  const publicHref = kind === 'stay' ? `/${initial.vertical === 'villa' ? 'villa' : 'khach-san'}/${initial.slug}` : kind === 'cruise' ? `/du-thuyen/${initial.slug}` : kind === 'activity' ? `/${initial.type === 'ticket' ? 've-vui-choi' : 'tour'}/${initial.slug}` : kind === 'combo' ? `/combo/${initial.slug}` : '/xe-dua-don';
  const selling = initial.status === 'active';
  const shown = !isNew && moderation === 'approved' && selling;
  const photo = isNew ? undefined : (initial.images as ImageRef[] | undefined)?.[0]?.src;
  const title = isNew ? `Thêm ${SERVICE_KIND_LABEL[kind].toLowerCase()}` : String(d.name || 'Sản phẩm');
  const state = { approved: selling ? 'Đang hiển thị trên website.' : 'Đã duyệt nhưng đang ngừng bán.', pending: admin ? 'Sản phẩm đang chờ duyệt.' : 'Đang chờ Booking Hạ Long duyệt.', rejected: 'Sản phẩm bị từ chối.', hidden: 'Đang ẩn khỏi website.', draft: 'Bản nháp, khách chưa thấy.' }[moderation];

  const unitWord = kind === 'stay' ? (d.vertical === 'villa' ? 'căn' : 'loại phòng') : 'hạng cabin';
  const unitOne = kind === 'stay' ? (d.vertical === 'villa' ? 'căn' : 'phòng') : 'cabin';
  const unitTitle = kind === 'stay' ? (d.vertical === 'villa' ? 'Căn cho thuê' : 'Loại phòng') : 'Hạng cabin';
  const hasUnits = !isNew && (kind === 'stay' || (kind === 'cruise' && d.type === 'overnight'));
  const hasPackages = !isNew && (kind === 'activity' || (kind === 'cruise' && d.type === 'day'));
  const hasRoutes = !isNew && kind === 'transfer' && admin;
  const sections = [
    { id: 'sp-thong-tin', label: 'Thông tin' },
    ...(listing ? [{ id: 'sp-vi-tri', label: 'Vị trí' }] : []),
    { id: 'sp-chi-tiet', label: { stay: 'Lưu trú', cruise: 'Du thuyền', activity: d.type === 'ticket' ? 'Vé tham quan' : 'Tour', combo: 'Combo', transfer: 'Xe' }[kind] },
    ...(kind === 'cruise' ? [{ id: 'sp-lich-trinh', label: 'Lịch trình' }] : []),
    ...(hasUnits ? [{ id: 'sp-ban', label: unitTitle }] : hasPackages ? [{ id: 'sp-ban', label: 'Gói vé' }] : hasRoutes ? [{ id: 'sp-ban', label: 'Giá theo tuyến' }] : []),
    { id: 'sp-hinh-anh', label: 'Hình ảnh' },
    ...(listing ? [{ id: 'sp-hoi-dap', label: 'Hỏi đáp' }] : []),
    // Màn rộng: phần này đứng yên ở cột phải nên không cần trong mục lục
    ...(wide ? [] : [{ id: 'sp-mo-ban', label: admin && listing ? 'Mở bán và SEO' : 'Mở bán' }]),
  ];
  const canDraft = scope.kind === 'partner' && (isNew || moderation === 'draft' || moderation === 'rejected');

  return (
    <>
      {photo ? (
        <section className="office-photo prod-photo" aria-labelledby="prod-title">
          <ReliefPhoto src={photo} priority sizes="(min-width: 1024px) 1200px, 100vw" />
          <div className="office-photo-veil" aria-hidden />
          <MotionButton className="office-motion" />
          <div className="office-photo-text">
            <Link to={basePath(scope)} className="mb-2 inline-flex min-h-11 items-center gap-1 text-[14.5px] font-semibold text-white/90 hover:text-white hover:underline sm:min-h-8">
              <ChevronLeft className="size-4" aria-hidden />
              Danh sách sản phẩm
            </Link>
            <h1 id="prod-title" className="office-title">
              {title}
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px] text-white/90">
              <Badge tone={MOD_TONE[moderation]}>{MODERATION_LABEL[moderation]}</Badge>
              <span>{SERVICE_KIND_LABEL[kind]}</span>
              {shown && (
                <Link to={publicHref} target="_blank" className="-my-2 inline-flex min-h-11 items-center gap-1.5 font-semibold text-white underline underline-offset-4">
                  Xem trên website <ExternalLink className="size-4" aria-hidden />
                </Link>
              )}
            </p>
          </div>
        </section>
      ) : (
        <PageHeader
          back={{ to: basePath(scope), label: 'Danh sách sản phẩm' }}
          title={title}
          description={
            isNew ? undefined : (
              <span className="inline-flex flex-wrap items-center gap-2.5">
                <Badge tone={MOD_TONE[moderation]}>{MODERATION_LABEL[moderation]}</Badge> {SERVICE_KIND_LABEL[kind]}
              </span>
            )
          }
        />
      )}
      {!isNew && (
        <div className={cn('dock office-dock', !photo && 'mx-0')}>
          <div className="office-act">
            <div>
              <p className="text-[17.5px] font-bold leading-snug text-navy">{state}</p>
              <p className="mt-1 text-[14.5px] text-muted">
                {admin ? `Đối tác: ${partners.find((p) => p.id === d.partnerId)?.businessName ?? '—'}.` : moderation === 'rejected' ? 'Lý do nằm trong mục Thông báo. Sửa xong hãy gửi duyệt lại.' : moderation === 'draft' ? 'Gửi duyệt khi nội dung đã đủ.' : 'Mỗi lần sửa nội dung, sản phẩm cần được duyệt lại.'}
                {admin && !canEdit && ' Tài khoản của bạn duyệt được sản phẩm nhưng không sửa được nội dung.'}
              </p>
            </div>
            {admin && (
              <div className="office-act-buttons">
                {modOptions.map((m) => (
                  <Button key={m} variant={MOD_ACTIONS[m]!.tone === 'danger' ? 'outline' : 'primary'} className={MOD_ACTIONS[m]!.tone === 'danger' ? 'text-danger' : ''} onClick={() => setModAction(m)}>
                    {m === 'approved' ? <Check /> : m === 'hidden' ? <EyeOff /> : <X />}
                    {MOD_ACTIONS[m]!.label}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div>
        <SectionNav items={sections} errorIds={new Set(Object.keys(errors).map((k) => ERROR_AT[k]))} />
        {Object.keys(errors).length > 0 && (
          <div ref={errorBox} tabIndex={-1} className="prod-errors" role="alert">
            <p className="text-[16px] font-bold text-danger">Chưa lưu được, còn {Object.keys(errors).length} mục cần sửa</p>
            <ul className="mt-1">
              {Object.entries(errors).map(([k, m]) => (
                <li key={k}>
                  <button type="button" onClick={() => goField(k)}>
                    {m}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="prod-form">
          <div className="min-w-0 space-y-5">
            <Section id="sp-thong-tin" title="Thông tin chung">
              <div className="prod-grid">
                <TextF f={f} path="name" label="Tên sản phẩm" required error={errors.name} className="prod-wide" />
                {listing && <AreaF f={f} path="shortDescription" label="Mô tả ngắn" required error={errors.shortDescription} rows={2} className="prod-wide" hint="Hiển thị trên thẻ sản phẩm, 1–2 câu" />}
                {listing && <AreaF f={f} path="description" label="Giới thiệu chi tiết" rows={5} className="prod-wide" />}
                {listing && <LinesF f={f} path="highlights" label="Điểm nổi bật" rows={3} className="prod-wide" />}
                <TextF f={f} path="slug" label="Đường dẫn (slug)" hint="Bỏ trống để tạo tự động từ tên" className="max-sm:col-span-2" />
                <SelectF f={f} path="cancellationPolicy" label="Chính sách huỷ" options={opts(CANCELLATION_LABEL)} className="max-sm:col-span-2" />
              </div>
            </Section>

            {listing && (
              <Section id="sp-vi-tri" title="Vị trí">
                <div className="prod-grid">
                  <SelectF f={f} path="areaId" label="Khu vực" required error={errors.areaId} options={areas.map((a) => ({ value: a.id, label: a.name }))} className="max-sm:col-span-2" />
                  <TextF f={f} path="address" label="Địa chỉ" required error={errors.address} className="max-sm:col-span-2" />
                  <NumF f={f} path="location.lat" label="Vĩ độ" step={0.0001} min={20} max={22} />
                  <NumF f={f} path="location.lng" label="Kinh độ" step={0.0001} min={106} max={108.5} />
                  <div className="prod-wide">
                    <BoolF f={f} path="location.approximate" label="Toạ độ gần đúng" description="Bật nếu chưa xác minh vị trí thực tế – website sẽ ghi chú cho khách." />
                  </div>
                </div>
              </Section>
            )}

            {kind === 'stay' && <StayFields f={f} />}
            {kind === 'cruise' && <CruiseFields f={f} />}
            {kind === 'activity' && <ActivityFields f={f} />}
            {kind === 'combo' && <ComboFields f={f} errors={errors} />}
            {kind === 'transfer' && <VehicleFields f={f} errors={errors} />}

            {hasUnits && <UnitsPanel parentKind={kind === 'stay' ? 'property' : 'cruise'} parentId={String(d.id)} partnerId={String(d.partnerId)} word={unitWord} one={unitOne} title={unitTitle} />}
            {hasPackages && <PackagesPanel parentKind={kind === 'activity' ? 'activity' : 'cruise'} parentId={String(d.id)} partnerId={String(d.partnerId)} />}
            {hasRoutes && <RoutePricesPanel vehicleId={String(d.id)} vals={routeVals} setVals={setRouteVals} />}
            {isNew && kind !== 'transfer' && <p className="px-1 text-[15px] text-muted">Lưu sản phẩm trước, sau đó thêm {kind === 'stay' ? 'loại phòng' : kind === 'cruise' ? 'cabin hoặc gói vé' : 'gói vé'} và giá.</p>}

            <Section id="sp-hinh-anh" title="Hình ảnh">
              <ImagesF value={(d.images as ImageRef[]) ?? []} onChange={(v) => f.set('images', v)} label="" error={errors.images} />
            </Section>

            {listing && (
              <Section id="sp-hoi-dap" title="Câu hỏi thường gặp">
                <FaqEditor value={(d.faq as { q: string; a: string }[]) ?? []} onChange={(v) => f.set('faq', v)} />
              </Section>
            )}
          </div>

          <div id="sp-mo-ban" className="prod-section prod-aside space-y-5" tabIndex={-1}>
            <Panel title="Mở bán">
              <Toggle checked={d.status === 'active'} onChange={(v) => f.set('status', v ? 'active' : 'inactive')} label="Đang mở bán" description="Tắt để tạm ngừng nhận đặt chỗ mà không xoá sản phẩm." />
              {admin && isNew && (
                <div className="mt-4">
                  <SelectF f={f} path="partnerId" label="Đối tác cung cấp" required error={errors.partnerId} options={partners.filter((p) => p.status === 'approved').map((p) => ({ value: p.id, label: p.businessName }))} />
                </div>
              )}
            </Panel>
            {admin && listing && (
              <Panel title="Trên công cụ tìm kiếm">
                <div className="space-y-4">
                  <TextF f={f} path="seo.title" label="Tiêu đề trang" hint="Tối đa ~60 ký tự; bỏ trống = tên sản phẩm" />
                  <AreaF f={f} path="seo.description" label="Mô tả trang" rows={3} hint="Tối đa ~160 ký tự" />
                  <BoolF f={f} path="seo.noindex" label="Ẩn khỏi công cụ tìm kiếm" />
                </div>
              </Panel>
            )}
          </div>
        </div>

        {canEdit && (
          <div className="prod-bar">
            <div className="prod-bar-box" data-two={canDraft}>
              <p className="prod-bar-note" role="status">
                {f.dirty ? (
                  <>
                    <span className="block font-bold text-navy">Có thay đổi chưa lưu</span>
                    {scope.kind === 'partner' && moderation === 'approved' && <span className="block text-[14px] text-muted">Lưu xong, nội dung mới cần được duyệt lại.</span>}
                  </>
                ) : (
                  <span className="text-muted">{isNew ? 'Sản phẩm chưa được lưu' : `Cập nhật ${formatDateTime(String(initial.updatedAt ?? ''))}`}</span>
                )}
              </p>
              <div className="prod-bar-buttons">
                {canDraft && (
                  <Button variant="outline" loading={pending} onClick={() => save(true)}>
                    Lưu nháp
                  </Button>
                )}
                <Button variant="cta" loading={pending} onClick={() => save()}>
                  {scope.kind === 'partner' ? 'Lưu & gửi duyệt' : 'Lưu thay đổi'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {modAction && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setModAction(null)}
          title={`${MOD_ACTIONS[modAction]!.label}: ${String(d.name)}?`}
          description={`Đối tác sẽ nhận thông báo về quyết định này.${f.dirty ? ' Thay đổi chưa lưu trên trang sẽ mất, hãy lưu trước nếu cần giữ.' : ''}`}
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

/* ---------------- Khung biểu mẫu: phần, mục lục, báo lỗi ---------------- */
const glide = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/** Một phần của biểu mẫu; id dùng cho mục lục và cho liên kết trong khối báo lỗi */
function Section({ id, title, actions, padded, children }: { id: string; title: string; actions?: ReactNode; padded?: boolean; children: ReactNode }) {
  return (
    <div id={id} className="prod-section" tabIndex={-1}>
      <Panel title={title} actions={actions} padded={padded}>
        {children}
      </Panel>
    </div>
  );
}

function goSection(id: string) {
  const el = document.getElementById(id);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ behavior: glide(), block: 'start' });
}

/** Mục lục dính dưới thanh trên. Bấm vào mục nào thì giữ đánh dấu mục đó tới khi người dùng tự cuộn. */
function SectionNav({ items, errorIds }: { items: { id: string; label: string }[]; errorIds: Set<string> }) {
  const [active, setActive] = useState(items[0].id);
  const strip = useRef<HTMLUListElement>(null);
  const held = useRef(false);
  const ids = items.map((i) => i.id).join(' ');
  useEffect(() => {
    const list = ids.split(' ');
    const read = () => {
      if (held.current) return;
      const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      const passed = list.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= 180);
      setActive(atEnd ? list[list.length - 1] : (passed[passed.length - 1] ?? list[0]));
    };
    const release = () => {
      held.current = false;
    };
    const user = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    read();
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    user.forEach((e) => window.addEventListener(e, release, { passive: true }));
    return () => {
      window.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
      user.forEach((e) => window.removeEventListener(e, release));
    };
  }, [ids]);
  useEffect(() => {
    const box = strip.current;
    const on = box?.querySelector<HTMLElement>('[aria-current="true"]')?.parentElement;
    if (box && on && box.scrollWidth > box.clientWidth) box.scrollTo({ left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: glide() });
  }, [active]);
  return (
    <nav className="prod-nav" aria-label="Các phần của sản phẩm">
      <ul ref={strip}>
        {items.map((it) => (
          <li key={it.id}>
            <button
              type="button"
              aria-current={active === it.id || undefined}
              data-error={errorIds.has(it.id)}
              onClick={() => {
                held.current = true;
                setActive(it.id);
                goSection(it.id);
              }}
            >
              {it.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const ERROR_AT: Record<string, string> = { name: 'sp-thong-tin', shortDescription: 'sp-thong-tin', areaId: 'sp-vi-tri', address: 'sp-vi-tri', images: 'sp-hinh-anh', partnerId: 'sp-mo-ban', pricePerAdult: 'sp-chi-tiet', seats: 'sp-chi-tiet' };

/** Tới đúng ô đang thiếu; phần ảnh thì tới ô mô tả còn trống đầu tiên hoặc đầu phần ảnh */
function goField(key: string) {
  const box = document.getElementById(ERROR_AT[key]);
  const el = box?.querySelector<HTMLElement>(key === 'images' ? '[aria-invalid="true"]' : `[data-path="${key}"]`);
  if (!el) return goSection(ERROR_AT[key]);
  el.focus({ preventScroll: true });
  el.scrollIntoView({ behavior: glide(), block: 'center' });
}

/** Khoá ổn định cho danh sách không có id: xoá một mục không làm lẫn ô nhập của mục khác */
function useKeys(n: number) {
  const next = useRef(n);
  const [keys, setKeys] = useState(() => Array.from({ length: n }, (_, i) => i));
  return { keys, add: () => setKeys((k) => [...k, next.current++]), drop: (i: number) => setKeys((k) => k.filter((_, j) => j !== i)) };
}

/* ---------------- Phần riêng theo loại sản phẩm ---------------- */
const amenityOpts = (groups: string[]) => AMENITIES.filter((a) => groups.includes(a.group)).map((a) => ({ value: a.code, label: a.name }));

function StayFields({ f }: { f: F }) {
  return (
    <Section id="sp-chi-tiet" title="Cơ sở lưu trú">
      <div className="prod-grid" data-cols="3">
        <SelectF f={f} path="vertical" label="Hiển thị trong" className="max-sm:col-span-2" options={[{ value: 'hotel', label: 'Khách sạn & resort' }, { value: 'villa', label: 'Villa & homestay' }]} />
        <SelectF f={f} path="type" label="Loại hình" options={opts(PROPERTY_TYPE_LABEL)} />
        <NumF f={f} path="stars" label="Hạng sao" min={0} max={5} hint="0 = không xếp hạng" />
        <TextF f={f} path="checkInTime" label="Giờ nhận phòng" type="time" />
        <TextF f={f} path="checkOutTime" label="Giờ trả phòng" type="time" />
        <NumF f={f} path="depositRate" label="Tỷ lệ cọc riêng" min={0} max={1} step={0.05} nullable hint="0,3 = 30%; trống = theo cấu hình" className="max-sm:col-span-2" />
        {f.get('vertical') === 'villa' && (
          <>
            <NumF f={f} path="bedrooms" label="Phòng ngủ" />
            <NumF f={f} path="bathrooms" label="Phòng tắm" />
            <NumF f={f} path="areaM2" label="Diện tích" suffix="m²" />
            <NumF f={f} path="stdGuests" label="Khách tiêu chuẩn" />
            <NumF f={f} path="maxGuests" label="Khách tối đa" />
          </>
        )}
      </div>
      <h3 className="prod-sub">Đặc điểm và tiện ích</h3>
      <div className="mb-5 grid grid-cols-1 gap-x-8 gap-y-2.5 sm:grid-cols-3">
        <BoolF f={f} path="seaView" label="Hướng biển / vịnh" />
        <BoolF f={f} path="familyFriendly" label="Phù hợp gia đình" />
        <BoolF f={f} path="nearAttractions" label="Gần điểm tham quan" />
      </div>
      <ChipsF f={f} path="amenityCodes" label="Tiện ích có tại cơ sở" options={amenityOpts(['general', 'pool', 'food', 'wellness', 'service', 'outdoor', 'family'])} />
      <h3 className="prod-sub">Quy định</h3>
      <div className="prod-grid">
        <AreaF f={f} path="policies.children" label="Chính sách trẻ em" rows={2} className="max-sm:col-span-2" />
        <AreaF f={f} path="policies.extraBed" label="Giường phụ" rows={2} className="max-sm:col-span-2" />
        <TextF f={f} path="policies.pets" label="Thú cưng" className="max-sm:col-span-2" />
        <TextF f={f} path="policies.smoking" label="Hút thuốc" className="max-sm:col-span-2" />
        <LinesF f={f} path="policies.rules" label="Quy định khác" rows={3} className="prod-wide" />
      </div>
    </Section>
  );
}

function CruiseFields({ f }: { f: F }) {
  const its = (f.get('itineraries') as Itinerary[]) ?? [];
  const { keys, add, drop } = useKeys(its.length);
  const has2 = its.some((i) => i.code === '2d1n');
  return (
    <>
      <Section id="sp-chi-tiet" title="Du thuyền">
        <div className="prod-grid" data-cols="3">
          <SelectF f={f} path="type" label="Hình thức" options={[{ value: 'overnight', label: 'Ngủ đêm' }, { value: 'day', label: 'Trong ngày' }]} />
          <SelectF f={f} path="route" label="Tuyến" options={opts(CRUISE_ROUTE_LABEL)} />
          <NumF f={f} path="stars" label="Hạng sao" min={1} max={5} />
          <NumF f={f} path="capacity" label="Sức chứa" min={1} suffix="khách" />
          <NumF f={f} path="launchedYear" label="Năm hạ thuỷ" min={1990} max={2030} nullable />
          <NumF f={f} path="depositRate" label="Tỷ lệ cọc riêng" min={0} max={1} step={0.05} nullable hint="Trống = theo cấu hình" />
          <TextF f={f} path="port" label="Cảng xuất phát" className="prod-wide" />
          <div className="prod-wide">
            <BoolF f={f} path="privateCharter" label="Thuê riêng nguyên tàu" description="Giá tính theo tàu thay vì theo cabin" />
          </div>
        </div>
        <h3 className="prod-sub">Hoạt động và tiện ích</h3>
        <div className="space-y-6">
          <ChipsF f={f} path="activities" label="Hoạt động trên tàu" options={opts(CRUISE_ACTIVITY_LABEL)} />
          <ChipsF f={f} path="amenityCodes" label="Tiện ích" options={amenityOpts(['cruise', 'general', 'food', 'wellness'])} />
        </div>
        <h3 className="prod-sub">Giá đã gồm những gì</h3>
        <div className="prod-grid">
          <LinesF f={f} path="includes" label="Bao gồm" className="max-sm:col-span-2" />
          <LinesF f={f} path="excludes" label="Không bao gồm" className="max-sm:col-span-2" />
        </div>
        <h3 className="prod-sub">Thông tin cho khách</h3>
        <div className="prod-grid">
          <AreaF f={f} path="info.pickup" label="Đón khách" rows={2} className="max-sm:col-span-2" />
          <AreaF f={f} path="info.checkIn" label="Làm thủ tục" rows={2} className="max-sm:col-span-2" />
          <AreaF f={f} path="info.children" label="Trẻ em" rows={2} className="max-sm:col-span-2" />
          <AreaF f={f} path="info.surcharge" label="Phụ thu" rows={2} className="max-sm:col-span-2" />
          <AreaF f={f} path="info.weather" label="Thời tiết" rows={2} className="prod-wide" />
        </div>
      </Section>
      <Section
        id="sp-lich-trinh"
        title="Lịch trình"
        actions={
          its.length < 3 && (
            <Button
              variant="outline"
              onClick={() => {
                f.set('itineraries', [...its, { code: has2 ? '3d2n' : '2d1n', label: '', nights: has2 ? 2 : 1, summary: '', days: [] }]);
                add();
              }}
            >
              <Plus /> Thêm lịch trình
            </Button>
          )
        }
      >
        {its.map((_, i) => (
          <ItineraryEditor
            key={keys[i]}
            f={f}
            index={i}
            onRemove={
              its.length > 1
                ? () => {
                    f.set('itineraries', its.filter((_, j) => j !== i));
                    drop(i);
                  }
                : undefined
            }
          />
        ))}
      </Section>
    </>
  );
}

type Day = Itinerary['days'][number];
type Stop = Day['stops'][number];

function ItineraryEditor({ f, index, onRemove }: { f: F; index: number; onRemove?: () => void }) {
  const base = `itineraries.${index}`;
  const it = f.get(base) as Itinerary;
  const { keys, add, drop } = useKeys(it.days.length);
  const setDays = (days: Day[]) => f.set(`${base}.days`, days);
  return (
    <div className={index ? 'mt-7 border-t border-line pt-6' : ''}>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h3 className="text-[17px] font-bold text-navy">{it.label || `Lịch trình ${index + 1}`}</h3>
        {onRemove && (
          <Button variant="ghost" size="icon" className="size-11 text-danger hover:bg-danger-50" onClick={onRemove} aria-label={`Xoá lịch trình ${it.label || index + 1}`} title="Xoá lịch trình">
            <Trash2 />
          </Button>
        )}
      </div>
      <div className="prod-grid mt-2.5">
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
        <AreaF f={f} path={`${base}.summary`} label="Tóm tắt" rows={2} className="prod-wide" />
      </div>
      <div className="mt-4 space-y-2.5">
        {it.days.map((day, di) => (
          <DayEditor
            key={keys[di]}
            day={day}
            n={di + 1}
            onChange={(next) => setDays(it.days.map((x, j) => (j === di ? next : x)))}
            onRemove={() => {
              setDays(it.days.filter((_, j) => j !== di));
              drop(di);
            }}
          />
        ))}
      </div>
      <Button
        variant="outline"
        className="mt-3"
        onClick={() => {
          setDays([...it.days, { title: '', stops: [], meals: [] }]);
          add();
        }}
      >
        <Plus /> Thêm ngày
      </Button>
    </div>
  );
}

const BLANK_STOP: Stop = { time: '', title: '' };

/** Một ngày trong lịch trình, thu gọn được. Dòng hoạt động chỉ được lưu khi có đủ giờ và tên. */
function DayEditor({ day, n, onChange, onRemove }: { day: Day; n: number; onChange: (d: Day) => void; onRemove: () => void }) {
  const [open, setOpen] = useState(!day.stops.length);
  const [rows, setRows] = useState<Stop[]>(() => (day.stops.length ? day.stops : [BLANK_STOP]));
  const panel = useId();
  const push = (next: Stop[]) => {
    setRows(next);
    const stops = next
      .map(({ description, ...s }) => ({ ...s, time: s.time.trim(), title: s.title.trim(), ...(description?.trim() ? { description: description.trim() } : {}) }))
      .filter((s) => s.time && s.title);
    onChange({ ...day, stops });
  };
  const patch = (i: number, p: Partial<Stop>) => push(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <div className="prod-day">
      <button type="button" className="prod-day-head" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}>
        <span className="min-w-0 flex-1">
          <span className="block text-[15.5px] font-bold text-navy">
            {open || !day.title ? `Ngày ${n}` : /^ngày\s*\d/i.test(day.title) ? day.title : `Ngày ${n}: ${day.title}`}
          </span>
          {!open && <span className="mt-0.5 block truncate text-[14px] text-muted">{day.stops.length ? day.stops.map((s) => `${s.time} ${s.title}`).join(', ') : 'Chưa có hoạt động'}</span>}
        </span>
        <span className="shrink-0 text-[14px] text-muted max-sm:hidden">{day.stops.length} hoạt động</span>
        <ChevronDown className={cn('size-5 shrink-0 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div id={panel} className="px-3.5 pb-4 sm:px-4">
          <Input aria-label={`Tên ngày ${n}`} placeholder="Tên ngày, ví dụ: Tuần Châu, hang Sửng Sốt, đảo Ti Tốp" value={day.title} onChange={(e) => onChange({ ...day, title: e.target.value })} />
          <div className="prod-stops mt-3.5">
            {rows.map((s, i) => {
              const half = !!s.time.trim() !== !!s.title.trim();
              return (
                <div key={i} className="prod-stop" role="group" aria-label={`Ngày ${n}, hoạt động ${i + 1}`}>
                  <Input aria-label="Giờ" className="h-11 px-2.5 text-center tabular" placeholder="08:00" value={s.time} aria-invalid={(half && !s.time.trim()) || undefined} onChange={(e) => patch(i, { time: e.target.value })} />
                  <Input aria-label="Hoạt động" className="h-11 font-semibold" placeholder="Hoạt động" value={s.title} aria-invalid={(half && !s.title.trim()) || undefined} onChange={(e) => patch(i, { title: e.target.value })} />
                  <Input aria-label="Mô tả hoạt động" className="h-11" placeholder="Mô tả ngắn, có thể bỏ trống" value={s.description ?? ''} onChange={(e) => patch(i, { description: e.target.value })} />
                  <button type="button" className="grid size-11 place-items-center rounded-full text-danger hover:bg-danger-50" aria-label={`Xoá hoạt động ${s.title || i + 1}`} title="Xoá hoạt động" onClick={() => push(rows.filter((_, j) => j !== i))}>
                    <Trash2 className="size-[18px]" />
                  </button>
                  {half && <p className="prod-stop-note text-[13.5px] text-danger">Điền cả giờ và tên hoạt động thì dòng này mới được lưu.</p>}
                </div>
              );
            })}
          </div>
          <div className="mt-3.5 flex flex-wrap justify-between gap-2">
            <Button variant="outline" onClick={() => setRows([...rows, BLANK_STOP])}>
              <Plus /> Thêm hoạt động
            </Button>
            <Button variant="ghost" className="text-danger hover:bg-danger-50" onClick={onRemove}>
              <Trash2 /> Xoá ngày {n}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ActivityFields({ f }: { f: F }) {
  return (
    <Section id="sp-chi-tiet" title={f.get('type') === 'ticket' ? 'Vé tham quan' : 'Tour'}>
      <div className="prod-grid" data-cols="3">
        <SelectF f={f} path="type" label="Loại" options={[{ value: 'tour', label: 'Tour' }, { value: 'ticket', label: 'Vé tham quan' }]} />
        <SelectF f={f} path="category" label="Nhóm" options={opts(ACTIVITY_CATEGORY_LABEL)} />
        <TextF f={f} path="durationLabel" label="Thời lượng hiển thị" placeholder="4 tiếng" />
        <NumF f={f} path="durationHours" label="Số giờ" step={0.5} />
        <TextF f={f} path="meetingPoint" label="Điểm hẹn" className="col-span-2" />
        <div className="prod-wide">
          <BoolF f={f} path="instantConfirm" label="Xác nhận ngay" description="Khách nhận voucher ngay khi thanh toán, không chờ đối tác xác nhận" />
        </div>
      </div>
      <h3 className="prod-sub">Lịch hoạt động</h3>
      <ChipsF
        f={f}
        path="operatingDays"
        label="Ngày hoạt động"
        hint="Không chọn ngày nào = mở hằng ngày"
        options={[1, 2, 3, 4, 5, 6, 0].map((n) => ({ value: n, label: n === 0 ? 'Chủ nhật' : `Thứ ${n + 1}` }))}
      />
      <h3 className="prod-sub">Giá đã gồm những gì</h3>
      <div className="prod-grid">
        <LinesF f={f} path="includes" label="Bao gồm" className="max-sm:col-span-2" />
        <LinesF f={f} path="excludes" label="Không bao gồm" className="max-sm:col-span-2" />
      </div>
      <h3 className="prod-sub">Cách dùng</h3>
      <div className="prod-grid">
        <AreaF f={f} path="redemption" label="Cách sử dụng vé" rows={2} className="max-sm:col-span-2" />
        <AreaF f={f} path="validity" label="Hiệu lực" rows={2} className="max-sm:col-span-2" />
        <LinesF f={f} path="conditions" label="Điều kiện" className="prod-wide" />
      </div>
    </Section>
  );
}

function ComboFields({ f, errors }: { f: F; errors: Record<string, string> }) {
  const comps = (f.get('components') as { label: string; detail: string }[]) ?? [];
  return (
    <Section id="sp-chi-tiet" title="Combo">
      <div className="prod-grid" data-cols="3">
        <NumF f={f} path="days" label="Số ngày" min={1} />
        <NumF f={f} path="nights" label="Số đêm" />
        <NumF f={f} path="dailyCapacity" label="Suất mỗi ngày" min={1} />
      </div>
      <h3 className="prod-sub">Giá bán</h3>
      <div className="prod-grid" data-cols="3">
        <NumF f={f} path="pricePerAdult" label="Giá người lớn" suffix="₫" step={10000} required error={errors.pricePerAdult} />
        <NumF f={f} path="pricePerChild" label="Giá trẻ em" suffix="₫" step={10000} />
        <NumF f={f} path="weekendSurcharge" label="Phụ thu T6, T7, lễ" suffix="₫" step={10000} hint="Mỗi người lớn" className="max-sm:col-span-2" />
        <TextF f={f} path="validFrom" label="Áp dụng từ" type="date" />
        <TextF f={f} path="validTo" label="Đến ngày" type="date" />
      </div>
      <h3 className="prod-sub">Cấu phần</h3>
      <ul className="space-y-2">
        {comps.map((c, i) => (
          <li key={i} className="prod-item text-[15px]">
            <span className="block font-bold text-navy">{c.label}</span>
            <span className="block text-[14px] text-muted">{c.detail}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[14px] text-muted">Cấu phần gắn với tồn kho phòng, vé và xe; thay đổi cấu phần cần tạo combo mới để không ảnh hưởng đơn đã đặt.</p>
      <h3 className="prod-sub">Giá đã gồm những gì</h3>
      <div className="prod-grid">
        <LinesF f={f} path="includes" label="Bao gồm" className="max-sm:col-span-2" />
        <LinesF f={f} path="excludes" label="Không bao gồm" className="max-sm:col-span-2" />
        <LinesF f={f} path="surchargeNotes" label="Ghi chú phụ thu" className="prod-wide" />
      </div>
    </Section>
  );
}

function VehicleFields({ f, errors }: { f: F; errors: Record<string, string> }) {
  return (
    <Section id="sp-chi-tiet" title="Xe đưa đón">
      <div className="prod-grid" data-cols="4">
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
      <div className="prod-grid mt-[18px]">
        <LinesF f={f} path="amenities" label="Tiện nghi" className="max-sm:col-span-2" />
        <LinesF f={f} path="policies" label="Quy định" className="max-sm:col-span-2" />
      </div>
    </Section>
  );
}

function FaqEditor({ value, onChange }: { value: { q: string; a: string }[]; onChange: (v: { q: string; a: string }[]) => void }) {
  return (
    <>
      {value.length === 0 && <p className="mb-4 text-[15px] text-muted">Chưa có câu hỏi nào. Thêm những điều khách hay hỏi trước khi đặt.</p>}
      <div className="space-y-2.5">
        {value.map((x, i) => (
          <div key={i} className="prod-item">
            <div className="flex items-center gap-1.5">
              <Input aria-label={`Câu hỏi ${i + 1}`} placeholder="Câu hỏi" className="h-11 font-semibold" value={x.q} onChange={(e) => onChange(value.map((y, j) => (j === i ? { ...y, q: e.target.value } : y)))} />
              <button type="button" className="-mr-1.5 grid size-11 shrink-0 place-items-center rounded-full text-danger hover:bg-danger-50" aria-label={`Xoá câu hỏi ${i + 1}`} title="Xoá câu hỏi" onClick={() => onChange(value.filter((_, j) => j !== i))}>
                <Trash2 className="size-[18px]" />
              </button>
            </div>
            <Textarea aria-label={`Trả lời ${i + 1}`} placeholder="Trả lời" rows={2} className="office-grow mt-2" style={growFrom(2)} value={x.a} onChange={(e) => onChange(value.map((y, j) => (j === i ? { ...y, a: e.target.value } : y)))} />
          </div>
        ))}
      </div>
      <Button variant="outline" className={value.length ? 'mt-3' : ''} onClick={() => onChange([...value, { q: '', a: '' }])}>
        <Plus /> Thêm câu hỏi
      </Button>
    </>
  );
}

/* ============================== PHÒNG / CABIN ============================== */
/** Giá và hai nút ở cuối mỗi dòng phòng / gói vé */
function RowEnd({ price, note, name, active, onEdit, onOff }: { price: number; note: string; name: string; active: boolean; onEdit: () => void; onOff: () => void }) {
  return (
    <div className="prod-row-end">
      <p className="tabular">
        <span className="block text-[16px] font-bold text-navy">{formatVND(price)}</span>
        <span className="block text-[13.5px] text-muted">{note}</span>
      </p>
      <div className="flex shrink-0 items-center gap-1">
        {active && (
          <Button variant="ghost" size="icon" className="size-11 text-muted" onClick={onOff} aria-label={`Ngừng bán ${name}`} title="Ngừng bán">
            <EyeOff />
          </Button>
        )}
        <Button variant="outline" className="px-4" onClick={onEdit} aria-label={`Sửa ${name}`}>
          <Pencil /> Sửa
        </Button>
      </div>
    </div>
  );
}

function DialogFooter({ err, pending, onClose, onSave }: { err: string; pending: boolean; onClose: () => void; onSave: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {err && (
        <p className="mr-auto text-[14.5px] font-semibold text-danger max-sm:w-full" role="alert">
          {err}
        </p>
      )}
      <Button variant="outline" onClick={onClose}>
        Huỷ
      </Button>
      <Button loading={pending} onClick={onSave}>
        Lưu
      </Button>
    </div>
  );
}

/** Báo lỗi trong hộp thoại và đưa con trỏ về ô cần sửa */
function useDialogError() {
  const [err, setErr] = useState('');
  const fail = (path: string, message: string) => {
    setErr(message);
    const el = document.querySelector<HTMLElement>(`[role="dialog"] [data-path="${path}"]`);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'center' });
  };
  return { err, fail, clear: () => setErr('') };
}

function UnitsPanel({ parentKind, parentId, partnerId, word, one, title }: { parentKind: 'property' | 'cruise'; parentId: string; partnerId: string; word: string; one: string; title: string }) {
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
    <Section
      id="sp-ban"
      title={title}
      padded={false}
      actions={
        <Button variant="outline" onClick={() => setEdit(blank)}>
          <Plus /> Thêm {word}
        </Button>
      }
    >
      {!units?.length ? (
        <p className="px-4 pb-6 text-[15px] text-muted sm:px-6">
          Chưa có {word} nào. Thêm ít nhất một {word} để mở bán.
        </p>
      ) : (
        <ul className="prod-rows">
          {units.map((u) => (
            <li key={u.id} className="prod-row" data-off={u.status !== 'active'}>
              <Thumb src={u.images?.[0]?.src} />
              <div className="min-w-0">
                <p className="text-[16px] font-bold leading-snug text-navy">{u.name}</p>
                <p className="mt-0.5 text-[14px] text-muted">
                  Tối đa {u.maxAdults} người lớn, {u.maxChildren} trẻ em, {u.areaM2} m²
                </p>
                <p className="text-[14px] text-muted">
                  {u.status === 'active' ? `${u.totalUnits} ${one} mỗi đêm` : <Badge>Ngừng bán</Badge>}
                </p>
              </div>
              <RowEnd price={u.basePrice} note={`cuối tuần ${formatVND(u.weekendPrice)}`} name={u.name} active={u.status === 'active'} onEdit={() => setEdit(u)} onOff={() => setOff(u)} />
            </li>
          ))}
        </ul>
      )}
      {edit && <UnitDialog key={edit.id ?? 'new'} unit={edit} word={word} one={one} onClose={() => setEdit(null)} />}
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
    </Section>
  );
}

function UnitDialog({ unit, word, one, onClose }: { unit: Partial<Unit>; word: string; one: string; onClose: () => void }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const f = useDraft(unit as Record<string, unknown>);
  const { err, fail, clear } = useDialogError();
  const d = f.draft as Partial<Unit>;
  const submit = async () => {
    clear();
    if (!d.name?.trim()) return fail('name', `Nhập tên ${word}`);
    if (!d.basePrice || d.basePrice <= 0) return fail('basePrice', 'Giá ngày thường phải lớn hơn 0');
    if ((d.maxAdults ?? 0) < (d.stdAdults ?? 0)) return fail('maxAdults', 'Số người lớn tối đa phải ≥ tiêu chuẩn');
    const fill = { ...d, weekendPrice: d.weekendPrice || d.basePrice, holidayPrice: d.holidayPrice || d.weekendPrice || d.basePrice, peakPrice: d.peakPrice || d.weekendPrice || d.basePrice };
    if (await attempt(() => saveEntity('units', fill, actor), 'Đã lưu')) onClose();
  };
  return (
    <Modal open onOpenChange={(v) => !v && onClose()} size="lg" title={unit.id ? `Sửa ${unit.name}` : `Thêm ${word}`} footer={<DialogFooter err={err} pending={pending} onClose={onClose} onSave={submit} />}>
      <div className="prod-grid" data-cols="3">
        <TextF f={f} path="name" label="Tên" required className="col-span-2" />
        <NumF f={f} path="totalUnits" label={`Số ${one}`} min={0} hint="Tồn mặc định mỗi đêm" className="max-sm:col-span-2" />
        <AreaF f={f} path="description" label="Mô tả" rows={2} className="prod-wide" />
        <NumF f={f} path="areaM2" label="Diện tích" suffix="m²" />
        <TextF f={f} path="bedType" label="Giường" />
        <TextF f={f} path="view" label="Hướng nhìn" className="max-sm:col-span-2" />
      </div>
      <h3 className="prod-sub">Sức chứa</h3>
      <div className="prod-grid" data-cols="3">
        <NumF f={f} path="stdAdults" label="Người lớn tiêu chuẩn" min={1} />
        <NumF f={f} path="maxAdults" label="Người lớn tối đa" min={1} />
        <NumF f={f} path="maxChildren" label="Trẻ em tối đa" />
      </div>
      <h3 className="prod-sub">Giá mỗi đêm</h3>
      <div className="prod-grid" data-cols="3">
        <NumF f={f} path="basePrice" label="Ngày thường" suffix="₫" step={50000} required />
        <NumF f={f} path="weekendPrice" label="Cuối tuần" suffix="₫" step={50000} hint="Trống = giá thường" />
        <NumF f={f} path="peakPrice" label="Cao điểm" suffix="₫" step={50000} />
        <NumF f={f} path="holidayPrice" label="Ngày lễ" suffix="₫" step={50000} />
        <NumF f={f} path="extraAdultFee" label="Phụ thu người lớn" suffix="₫" step={50000} />
        <NumF f={f} path="extraChildFee" label="Phụ thu trẻ em" suffix="₫" step={50000} />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-2.5 border-t border-line pt-5 sm:grid-cols-2">
        <BoolF f={f} path="balcony" label="Có ban công" />
        <Toggle checked={d.status === 'active'} onChange={(v) => f.set('status', v ? 'active' : 'inactive')} label="Đang mở bán" />
      </div>
      <h3 className="prod-sub">Hình ảnh</h3>
      <ImagesF value={d.images ?? []} onChange={(v) => f.set('images', v)} label="" max={6} />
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
    <Section
      id="sp-ban"
      title="Gói vé và khung giờ"
      padded={false}
      actions={
        <Button variant="outline" onClick={() => setEdit(blank)}>
          <Plus /> Thêm gói
        </Button>
      }
    >
      {!pkgs?.length ? (
        <p className="px-4 pb-6 text-[15px] text-muted sm:px-6">Chưa có gói vé. Thêm ít nhất một gói để mở bán.</p>
      ) : (
        <ul className="prod-rows">
          {pkgs.map((p) => (
            <li key={p.id} className="prod-row" data-plain="true">
              <div className="min-w-0">
                <p className="text-[16px] font-bold leading-snug text-navy">{p.name}</p>
                <p className="mt-0.5 text-[14px] text-muted">
                  {p.timeslots.join(', ')}. {p.capacityPerSlot} chỗ mỗi khung giờ
                </p>
                {p.status !== 'active' && (
                  <p className="mt-1">
                    <Badge>Ngừng bán</Badge>
                  </p>
                )}
              </div>
              <RowEnd price={p.priceAdult} note={`trẻ em ${formatVND(p.priceChild)}`} name={p.name} active={p.status === 'active'} onEdit={() => setEdit(p)} onOff={() => setOff(p)} />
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
    </Section>
  );
}

function PackageDialog({ pkg, onClose }: { pkg: Partial<TicketPackage>; onClose: () => void }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const f = useDraft(pkg as Record<string, unknown>);
  const [slots, setSlots] = useState((pkg.timeslots ?? []).join(', '));
  const { err, fail, clear } = useDialogError();
  const d = f.draft as Partial<TicketPackage>;
  const submit = async () => {
    clear();
    const timeslots = slots
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!d.name?.trim()) return fail('name', 'Nhập tên gói');
    if (!d.priceAdult || d.priceAdult <= 0) return fail('priceAdult', 'Giá người lớn phải lớn hơn 0');
    if (!timeslots.length || timeslots.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return fail('timeslots', 'Khung giờ dạng HH:MM, cách nhau bởi dấu phẩy');
    if (await attempt(() => saveEntity('packages', { ...d, timeslots: [...new Set(timeslots)].sort() }, actor), 'Đã lưu gói')) onClose();
  };
  return (
    <Modal open onOpenChange={(v) => !v && onClose()} size="lg" title={pkg.id ? `Sửa ${pkg.name}` : 'Thêm gói vé'} footer={<DialogFooter err={err} pending={pending} onClose={onClose} onSave={submit} />}>
      <div className="prod-grid" data-cols="3">
        <TextF f={f} path="name" label="Tên gói" required className="col-span-2" />
        <TextF f={f} path="seatClass" label="Hạng chỗ / loại vé" className="max-sm:col-span-2" />
        <AreaF f={f} path="description" label="Mô tả" rows={2} className="prod-wide" />
      </div>
      <h3 className="prod-sub">Giá và khung giờ</h3>
      <div className="prod-grid" data-cols="3">
        <NumF f={f} path="priceAdult" label="Giá người lớn" suffix="₫" step={10000} required />
        <NumF f={f} path="priceChild" label="Giá trẻ em" suffix="₫" step={10000} />
        <NumF f={f} path="priceSenior" label="Giá người cao tuổi" suffix="₫" step={10000} nullable hint="Trống = không áp dụng" className="max-sm:col-span-2" />
        <Field label="Khung giờ" hint="Cách nhau bởi dấu phẩy" className="col-span-2">
          {(p) => <Input {...p} data-path="timeslots" value={slots} onChange={(e) => setSlots(e.target.value)} placeholder="08:00, 13:30" />}
        </Field>
        <NumF f={f} path="capacityPerSlot" label="Chỗ mỗi khung giờ" min={1} className="max-sm:col-span-2" />
      </div>
      <h3 className="prod-sub">Nội dung vé</h3>
      <div className="prod-grid">
        <LinesF f={f} path="benefits" label="Quyền lợi" rows={3} className="max-sm:col-span-2" />
        <LinesF f={f} path="conditions" label="Điều kiện" rows={3} className="max-sm:col-span-2" />
      </div>
      <div className="mt-6 border-t border-line pt-5">
        <Toggle checked={d.status === 'active'} onChange={(v) => f.set('status', v ? 'active' : 'inactive')} label="Đang mở bán" />
      </div>
    </Modal>
  );
}

/* ============================== GIÁ TUYẾN XE (quản trị) ============================== */
function RoutePricesPanel({ vehicleId, vals, setVals }: { vehicleId: string; vals: Record<string, string>; setVals: (v: Record<string, string>) => void }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const routes = useLive(() => db.transferRoutes.toArray(), []);
  if (!routes) return null;
  const changed = routes.filter((r) => vals[r.id] !== undefined && Number(vals[r.id] || 0) !== (r.prices[vehicleId] ?? 0));
  return (
    <Section
      id="sp-ban"
      title="Giá mỗi chặng theo tuyến"
      padded={false}
      actions={
        <Button
          variant="secondary"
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
          Lưu giá tuyến{changed.length ? ` (${changed.length})` : ''}
        </Button>
      }
    >
      <ul className="prod-rows">
        {routes.map((r) => (
          <li key={r.id} className="flex items-center gap-4 border-b border-line px-4 py-3 last:border-0 sm:px-6">
            <span className="min-w-0 flex-1 text-[15px]">
              <span className="font-semibold text-navy">
                {placeName(r.from)} → {placeName(r.to)}
              </span>
              <span className="block text-[14px] text-muted">{r.distanceKm} km</span>
            </span>
            <span className="relative w-[148px] shrink-0 sm:w-[180px]">
              <Input aria-label={`Giá ${placeName(r.from)} → ${placeName(r.to)}`} type="number" min={0} step={50000} className="h-11 pr-8" placeholder="Không chạy" value={vals[r.id] ?? (r.prices[vehicleId] ? String(r.prices[vehicleId]) : '')} onChange={(e) => setVals({ ...vals, [r.id]: e.target.value })} />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[14px] text-muted" aria-hidden>
                ₫
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
