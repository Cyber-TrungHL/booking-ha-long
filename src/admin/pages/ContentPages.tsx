import { useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { db } from '@/database/db';
import { useAsyncAction, useLive } from '@/hooks/useData';
import { useActor } from '@/stores/authStore';
import { Tabs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Icon, ICON_NAMES } from '@/components/ui/Icon';
import { Markdown } from '@/components/content/Markdown';
import { setCms } from '@/services/core';
import { DEFAULT_CMS, type CmsKey, type CmsValue, type HomeSectionKey } from '@/data/defaults';
import { PHOTOS } from '@/data/photos';
import { VERTICAL_LABEL } from '@/constants/labels';
import type { ImageRef, Vertical } from '@/types/models';
import { formatDate, todayISO } from '@/utils/date';
import { AreaF, BoolF, ImagesF, NumF, SelectF, TextF, useDraft } from '@/backoffice/fields';
import { PageHeader, Thumb } from '@/backoffice/ui';
import '@/styles/office-content.css';

type F = ReturnType<typeof useDraft<Record<string, unknown>>>;

const TABS = [
  { value: 'hero', label: 'Ảnh bìa' },
  { value: 'khoi', label: 'Khối trang chủ' },
  { value: 'cam-ket', label: 'Cam kết & khám phá' },
  { value: 'signature', label: 'Signature' },
  { value: 'ghim', label: 'Sản phẩm ghim' },
  { value: 'lien-he', label: 'Liên hệ & công ty' },
  { value: 'gioi-thieu', label: 'Giới thiệu' },
  { value: 'faq', label: 'Câu hỏi thường gặp' },
  { value: 'chinh-sach', label: 'Chính sách' },
] as const;
type Tab = (typeof TABS)[number]['value'];

const SECTION_LABEL: Record<HomeSectionKey, string> = {
  baymap: 'Bản đồ vịnh 3D',
  trust: 'Cam kết dịch vụ',
  discover: 'Khám phá',
  offers: 'Ưu đãi',
  cruises: 'Du thuyền',
  hotels: 'Khách sạn & resort',
  signature: 'Signature Collection',
  villas: 'Villa & homestay',
  activities: 'Tour & vé',
  areas: 'Khu vực',
  reviews: 'Đánh giá',
  journal: 'Cẩm nang',
  consult: 'Form tư vấn',
};

export function HomeCmsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'hero') as Tab;
  return (
    <>
      <PageHeader
        title="Trang chủ & nội dung"
        description="Nội dung hiển thị trên website. Mỗi mục lưu riêng và áp dụng ngay sau khi lưu."
        actions={
          <Button asChild variant="outline">
            <Link to="/" target="_blank">
              Xem trang chủ <ExternalLink className="size-4" />
            </Link>
          </Button>
        }
      />
      <Tabs className="oc-tabs" ariaLabel="Mục nội dung" value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} items={TABS.map((t) => ({ ...t }))} />
      {tab === 'hero' && <CmsBlock k="hero">{(f) => <HeroForm f={f} />}</CmsBlock>}
      {tab === 'khoi' && <CmsBlock k="homeSections">{(f) => <SectionsForm f={f} />}</CmsBlock>}
      {tab === 'cam-ket' && (
        <div className="space-y-5">
          <CmsBlock k="trust" title="Cam kết dịch vụ">
            {(f) => <TrustForm f={f} />}
          </CmsBlock>
          <CmsBlock k="discover" title="Ô khám phá">
            {(f) => <DiscoverForm f={f} />}
          </CmsBlock>
        </div>
      )}
      {tab === 'signature' && <CmsBlock k="signature">{(f) => <SignatureForm f={f} />}</CmsBlock>}
      {tab === 'ghim' && <CmsBlock k="pinned">{(f) => <PinnedForm f={f} />}</CmsBlock>}
      {tab === 'lien-he' && (
        <div className="space-y-5">
          <CmsBlock k="contact" title="Liên hệ">
            {(f) => <ContactForm f={f} />}
          </CmsBlock>
          <CmsBlock k="company" title="Thông tin doanh nghiệp">
            {(f) => <CompanyForm f={f} />}
          </CmsBlock>
          <CmsBlock k="footerAbout" title="Giới thiệu ở chân trang">
            {(f) => <AreaF f={f} path="value" label="Đoạn giới thiệu" rows={3} />}
          </CmsBlock>
        </div>
      )}
      {tab === 'gioi-thieu' && <CmsBlock k="about">{(f) => <AboutForm f={f} />}</CmsBlock>}
      {tab === 'faq' && <CmsBlock k="faq">{(f) => <FaqForm f={f} />}</CmsBlock>}
      {tab === 'chinh-sach' && <CmsBlock k="policies">{(f) => <PoliciesForm f={f} />}</CmsBlock>}
    </>
  );
}

/* ---------- khung tải / lưu một khoá CMS ---------- */
function CmsBlock<K extends CmsKey>({ k, title, children }: { k: K; title?: string; children: (f: F) => ReactNode }) {
  const stored = useLive(async () => ({ v: ((await db.cms.get(k))?.value as CmsValue<K> | undefined) ?? DEFAULT_CMS[k] }), [k]);
  if (!stored) return <PageSkeleton />;
  return <CmsForm k={k} title={title} initial={stored.v} render={children} />;
}

function CmsForm<K extends CmsKey>({ k, title, initial, render }: { k: K; title?: string; initial: CmsValue<K>; render: (f: F) => ReactNode }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  // Bọc trong { value } để dùng chung bộ trường cho cả giá trị là mảng hoặc chuỗi
  const f = useDraft<Record<string, unknown>>({ value: initial });
  const save = async () => {
    let v = f.draft.value as CmsValue<K>;
    if (k === 'policies') {
      // Cập nhật ngày sửa đổi cho chính sách có thay đổi nội dung
      const before = initial as CmsValue<'policies'>;
      const next = { ...(v as CmsValue<'policies'>) };
      for (const key of Object.keys(next) as (keyof typeof next)[]) if (next[key].body !== before[key].body || next[key].title !== before[key].title) next[key] = { ...next[key], updated: todayISO() };
      v = next as CmsValue<K>;
    }
    if (await attempt(() => setCms(actor, k, v), 'Đã lưu nội dung')) f.setDirty(false);
  };
  return (
    <section className="office-panel oc-block">
      <div className="oc-block-head">
        <h2 className="office-h2">{title ?? TABS.find((t) => t.value === tabOf(k))?.label}</h2>
        <Button
          variant="ghost"
          className="px-3 text-muted"
          onClick={() => {
            f.reset({ value: structuredClone(DEFAULT_CMS[k]) });
            f.setDirty(true);
          }}
        >
          Khôi phục mặc định
        </Button>
      </div>
      <div className="oc-block-body">{render(f)}</div>
      <div className="oc-save" data-dirty={f.dirty}>
        <p className="oc-save-note" role="status">
          {f.dirty ? <strong>Có thay đổi chưa lưu</strong> : 'Chưa có thay đổi'}
        </p>
        <Button variant={f.dirty ? 'cta' : 'outline'} loading={pending} disabled={!f.dirty} onClick={save}>
          Lưu
        </Button>
      </div>
    </section>
  );
}
const tabOf = (k: CmsKey): Tab => ({ hero: 'hero', homeSections: 'khoi', signature: 'signature', pinned: 'ghim', about: 'gioi-thieu', faq: 'faq', policies: 'chinh-sach' })[k as string] as Tab;

/* ---------- ảnh theo id ---------- */
function ImageIdF({ f, path, label, hint }: { f: F; path: string; label: string; hint?: string }) {
  const id = String(f.get(path) ?? '');
  // Chỉ lưu mã ảnh, mô tả lấy theo thư viện nên không cho sửa ở đây
  return (
    <div className="oc-cover" data-fixed>
      <ImagesF single label={label} value={id ? [{ src: id, alt: PHOTOS[id]?.alt ?? '' }] : []} onChange={(v: ImageRef[]) => f.set(path, v[0]?.src ?? '')} />
      {hint && <p className="oc-note mt-2">{hint}</p>}
    </div>
  );
}

/* ---------- danh sách có thêm / xoá / sắp xếp ---------- */
interface Summary {
  title: string;
  sub?: string;
  image?: string;
}

/** Nút lên / xuống của một dòng; `last` = dòng cuối */
function MoveButtons({ i, last, name, onMove }: { i: number; last: boolean; name: string; onMove: (d: -1 | 1) => void }) {
  return (
    <>
      <button type="button" data-move="-1" disabled={i === 0} onClick={() => onMove(-1)} aria-label={`Đưa ${name} lên`} title="Đưa lên">
        <ArrowUp className="size-[18px]" />
      </button>
      <button type="button" data-move="1" disabled={last} onClick={() => onMove(1)} aria-label={`Đưa ${name} xuống`} title="Đưa xuống">
        <ArrowDown className="size-[18px]" />
      </button>
    </>
  );
}

/** Đổi chỗ hai dòng liền nhau, giữ dòng đang mở và đưa con trỏ bàn phím theo dòng vừa chuyển. */
function useRows<T>(f: F, path: string) {
  const items = (f.get(path) as T[]) ?? [];
  const list = useRef<HTMLOListElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [moved, setMoved] = useState<number | null>(null);
  const move = (i: number, d: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    f.set(path, next);
    setOpen((o) => (o === i ? i + d : o === i + d ? i : o));
    setMoved(i + d);
    requestAnimationFrame(() => {
      const row = list.current?.children[i + d];
      (row?.querySelector<HTMLElement>(`[data-move="${d}"]:not(:disabled)`) ?? row?.querySelector<HTMLElement>('[data-move]:not(:disabled)'))?.focus();
    });
  };
  const add = (item: T) => {
    f.set(path, [...items, structuredClone(item)]);
    setOpen(items.length);
  };
  const remove = (i: number) => {
    f.set(path, items.filter((_, j) => j !== i));
    setOpen((o) => (o === null || o === i ? null : o > i ? o - 1 : o));
    setMoved(null);
  };
  return { items, list, open, setOpen, moved, move, add, remove };
}

/** Có `summary`: mỗi mục là một dòng gọn, bấm để mở phần sửa. Không có: ô nhập hiện ngay trên dòng. */
function ListF<T>({ f, path, blank, max = 20, render, summary, addLabel = 'Thêm mục' }: { f: F; path: string; blank: T; max?: number; addLabel?: string; render: (base: string, i: number) => ReactNode; summary?: (item: T) => Summary }) {
  const { items, list, open, setOpen, moved, move, add, remove } = useRows<T>(f, path);
  return (
    <>
      {items.length === 0 && <p className="oc-note">Chưa có mục nào.</p>}
      <ol ref={list} className="oc-list" data-flat={!summary}>
        {items.map((item, i) => {
          const s = summary?.(item);
          const name = s?.title || `mục ${i + 1}`;
          const on = !!s && open === i;
          return (
            <li key={i} className="oc-item" data-open={on} data-moved={moved === i ? '' : undefined}>
              <div className="oc-item-head">
                {s ? (
                  <button type="button" className="oc-item-main" aria-expanded={on} onClick={() => setOpen(on ? null : i)}>
                    {s.image !== undefined && <Thumb src={s.image} />}
                    <span className="min-w-0 flex-1">
                      <span className="oc-item-name">{s.title || 'Chưa có tiêu đề'}</span>
                      {s.sub && <span className="oc-item-sub line-clamp-1">{s.sub}</span>}
                    </span>
                    <ChevronDown className="size-[18px]" aria-hidden />
                  </button>
                ) : (
                  <div className="oc-item-main">{render(`${path}.${i}`, i)}</div>
                )}
                <div className="oc-item-tools">
                  <MoveButtons i={i} last={i === items.length - 1} name={name} onMove={(d) => move(i, d)} />
                  <button type="button" className="oc-item-del" onClick={() => remove(i)} aria-label={`Xoá ${name}`} title="Xoá">
                    <Trash2 className="size-[18px]" />
                  </button>
                </div>
              </div>
              {on && <div className="oc-item-body">{render(`${path}.${i}`, i)}</div>}
            </li>
          );
        })}
      </ol>
      {items.length < max && (
        <Button variant="outline" className="mt-3" onClick={() => add(blank)}>
          <Plus className="size-4" /> {addLabel}
        </Button>
      )}
    </>
  );
}

/* ---------- các biểu mẫu ---------- */
function HeroForm({ f }: { f: F }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-2">
      <div className="space-y-5">
        <TextF f={f} path="value.eyebrow" label="Dòng nhỏ phía trên" />
        <AreaF f={f} path="value.title" label="Tiêu đề lớn" rows={2} hint="Xuống dòng để ngắt tiêu đề" />
        <AreaF f={f} path="value.subtitle" label="Mô tả" rows={2} />
      </div>
      <ImageIdF f={f} path="value.image" label="Ảnh nền" hint="Chọn ảnh khác ảnh mặc định sẽ thay cảnh 3D bằng ảnh này." />
    </div>
  );
}

function SectionsForm({ f }: { f: F }) {
  const { items, list, open, setOpen, moved, move } = useRows<{ key: HomeSectionKey; enabled: boolean; title: string }>(f, 'value');
  return (
    <>
      <p className="oc-note mb-4 max-w-[90ch]">Bật / tắt và sắp xếp thứ tự các khối dưới ảnh bìa. Khối không có dữ liệu (ví dụ chưa có đánh giá) sẽ tự ẩn. Khi bật cả hai, villa hiển thị chung trong khối khách sạn và cam kết dịch vụ nằm cạnh form tư vấn.</p>
      <ol ref={list} className="oc-list">
        {items.map((s, i) => {
          const name = SECTION_LABEL[s.key];
          const canEdit = s.enabled && s.key !== 'trust';
          const on = canEdit && open === i;
          const head = (
            <>
              <span className="oc-item-no">{i + 1}</span>
              <span className={`min-w-0 flex-1 ${s.enabled ? '' : 'opacity-60'}`}>
                <span className="oc-item-name">{name}</span>
                <span className="oc-item-sub line-clamp-1">{!s.enabled ? 'Đang ẩn khỏi trang chủ' : s.key === 'trust' ? 'Sửa nội dung ở mục Cam kết & khám phá' : s.title}</span>
              </span>
            </>
          );
          return (
            <li key={s.key} className="oc-item" data-open={on} data-moved={moved === i ? '' : undefined}>
              <div className="oc-item-head">
                {canEdit ? (
                  <button type="button" className="oc-item-main" aria-expanded={on} onClick={() => setOpen(on ? null : i)}>
                    {head}
                    <ChevronDown className="size-[18px]" aria-hidden />
                  </button>
                ) : (
                  <div className="oc-item-main">{head}</div>
                )}
                <div className="oc-item-tools">
                  <div className="px-3">
                    <BoolF f={f} path={`value.${i}.enabled`} label={<span className="sr-only">Hiển thị {name}</span>} />
                  </div>
                  <MoveButtons i={i} last={i === items.length - 1} name={name} onMove={(d) => move(i, d)} />
                </div>
              </div>
              {on && (
                <div className="oc-item-body grid grid-cols-1 gap-4 sm:grid-cols-[200px_1fr]">
                  <TextF f={f} path={`value.${i}.eyebrow`} label="Nhãn nhỏ" />
                  <TextF f={f} path={`value.${i}.title`} label="Tiêu đề" />
                  <AreaF f={f} path={`value.${i}.subtitle`} label="Mô tả" rows={2} className="sm:col-span-2" />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** Tên tiếng Việt của biểu tượng; giá trị lưu vẫn là mã gốc */
const ICON_LABEL: Record<string, string> = {
  ArrowUpDown: 'Thang máy', Bath: 'Bồn tắm', BedDouble: 'Giường đôi', BedSingle: 'Giường đơn', Blocks: 'Khu trẻ em', Bus: 'Xe đưa đón', Car: 'Ô tô', Clock: 'Đồng hồ', Coffee: 'Tách cà phê', ConciergeBell: 'Chuông lễ tân', CookingPot: 'Nồi bếp', CreditCard: 'Thẻ thanh toán', DoorOpen: 'Cửa mở',
  Dumbbell: 'Tạ tập', Flame: 'Ngọn lửa', Flower2: 'Bông hoa', Gift: 'Hộp quà', Headset: 'Tai nghe hỗ trợ', Luggage: 'Vali', MapPinned: 'Ghim bản đồ', Martini: 'Ly cocktail', Mic2: 'Micro', ReceiptText: 'Hoá đơn', Sailboat: 'Thuyền buồm', ShieldCheck: 'Khiên bảo vệ', Shirt: 'Áo',
  SquareParking: 'Chỗ đỗ xe', Sun: 'Mặt trời', ThermometerSun: 'Nhiệt kế', Trees: 'Hàng cây', Tv: 'Tivi', Umbrella: 'Ô che nắng', UtensilsCrossed: 'Dao nĩa', Waves: 'Sóng biển', WavesLadder: 'Hồ bơi', Wifi: 'Wi-Fi', Wine: 'Ly rượu', AirVent: 'Điều hoà',
};

function IconPick({ f, path }: { f: F; path: string }) {
  const v = String(f.get(path) ?? '');
  return (
    <div className="flex items-end gap-3">
      <Icon name={v} className="mb-3 size-6 shrink-0 text-navy" />
      <Field label="Biểu tượng" className="min-w-0 flex-1">
        {(p) => (
          <Select {...p} value={v} onChange={(e) => f.set(path, e.target.value)}>
            {ICON_NAMES.map((n) => (
              <option key={n} value={n}>
                {ICON_LABEL[n] ?? n}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </div>
  );
}

function TrustForm({ f }: { f: F }) {
  return (
    <ListF
      f={f}
      path="value"
      max={6}
      blank={{ icon: 'ShieldCheck', title: '', text: '' }}
      render={(b) => (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[230px_1fr_1.3fr]">
          <IconPick f={f} path={`${b}.icon`} />
          <TextF f={f} path={`${b}.title`} label="Tiêu đề" />
          <TextF f={f} path={`${b}.text`} label="Mô tả" className="sm:col-span-2 xl:col-span-1" />
        </div>
      )}
    />
  );
}

function DiscoverForm({ f }: { f: F }) {
  return (
    <ListF
      f={f}
      path="value"
      max={6}
      blank={{ title: '', text: '', image: 'hero-bay', link: '/' }}
      summary={(t) => ({ title: t.title, sub: t.text, image: t.image })}
      render={(b) => (
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 lg:grid-cols-[1fr_340px]">
          <div className="grid grid-cols-1 content-start gap-4 sm:grid-cols-2">
            <TextF f={f} path={`${b}.title`} label="Tiêu đề" />
            <TextF f={f} path={`${b}.link`} label="Liên kết" placeholder="/du-thuyen" />
            <TextF f={f} path={`${b}.text`} label="Mô tả" className="sm:col-span-2" />
          </div>
          <ImageIdF f={f} path={`${b}.image`} label="Ảnh" />
        </div>
      )}
    />
  );
}

function SignatureForm({ f }: { f: F }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-2">
      <div className="space-y-5">
        <TextF f={f} path="value.eyebrow" label="Nhãn nhỏ" />
        <TextF f={f} path="value.title" label="Tiêu đề" />
        <AreaF f={f} path="value.text" label="Nội dung" rows={4} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextF f={f} path="value.ctaLabel" label="Chữ trên nút" />
          <TextF f={f} path="value.ctaLink" label="Liên kết nút" />
        </div>
      </div>
      <ImageIdF f={f} path="value.image" label="Ảnh" hint="Chọn ảnh khác ảnh mặc định sẽ thay cảnh 3D bằng ảnh này." />
    </div>
  );
}

const PIN_VERTICALS: Vertical[] = ['cruise', 'hotel', 'villa', 'tour', 'combo'];
function PinnedForm({ f }: { f: F }) {
  const products = useLive(async () => {
    const [props, cruises, acts, combos] = await Promise.all([db.properties.toArray(), db.cruises.toArray(), db.activities.toArray(), db.combos.toArray()]);
    const ok = <T extends { moderation: string; status: string }>(r: T[]) => r.filter((x) => x.moderation === 'approved' && x.status === 'active');
    return {
      cruise: ok(cruises),
      hotel: ok(props).filter((p) => p.vertical === 'hotel'),
      villa: ok(props).filter((p) => p.vertical === 'villa'),
      tour: ok(acts),
      combo: ok(combos),
    } as Record<string, { id: string; name: string; images: ImageRef[] }[]>;
  }, []);
  if (!products) return <PageSkeleton />;
  return (
    <>
      <p className="oc-note mb-5">Chọn sản phẩm theo thứ tự muốn hiển thị. Bỏ trống = tự động chọn sản phẩm được đánh dấu nổi bật và có đánh giá tốt.</p>
      <div className="space-y-7">
        {PIN_VERTICALS.map((v) => {
          const sel = (f.get(`value.${v}`) as string[] | undefined) ?? [];
          return (
            <fieldset key={v}>
              <legend className="oc-group-title mb-2.5">
                {VERTICAL_LABEL[v]} <span className="text-[14px] font-normal text-muted">{sel.length ? `đã ghim ${sel.length}` : 'tự động chọn'}</span>
              </legend>
              <div className="oc-picks">
                {products[v].map((p) => {
                  const idx = sel.indexOf(p.id);
                  return (
                    <button key={p.id} type="button" className="oc-pick" aria-pressed={idx >= 0} onClick={() => f.set(`value.${v}`, idx >= 0 ? sel.filter((x) => x !== p.id) : [...sel, p.id])}>
                      <Thumb src={p.images[0]?.src} />
                      <span className="min-w-0">{p.name}</span>
                      {idx >= 0 && <span className="oc-pick-mark">{idx + 1}</span>}
                    </button>
                  );
                })}
              </div>
              {products[v].length === 0 && <p className="oc-note">Chưa có sản phẩm đang bán.</p>}
            </fieldset>
          );
        })}
      </div>
    </>
  );
}

function ContactForm({ f }: { f: F }) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
      <TextF f={f} path="value.hotline" label="Hotline (số gọi)" hint="Chỉ chữ số, dùng cho nút gọi" />
      <TextF f={f} path="value.hotlineDisplay" label="Hotline hiển thị" />
      <TextF f={f} path="value.email" label="Email" type="email" />
      <TextF f={f} path="value.zalo" label="Số Zalo" />
      <TextF f={f} path="value.messenger" label="Messenger (đường dẫn)" placeholder="https://m.me/…" />
      <TextF f={f} path="value.workingHours" label="Giờ làm việc" />
      <TextF f={f} path="value.address" label="Địa chỉ" className="sm:col-span-2 lg:col-span-3" />
      <NumF f={f} path="value.mapLat" label="Vĩ độ bản đồ" step={0.0001} />
      <NumF f={f} path="value.mapLng" label="Kinh độ bản đồ" step={0.0001} />
    </div>
  );
}

function CompanyForm({ f }: { f: F }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
        <TextF f={f} path="value.legalName" label="Tên doanh nghiệp" className="sm:col-span-2" />
        <TextF f={f} path="value.taxCode" label="Mã số thuế" />
        <TextF f={f} path="value.license" label="Giấy phép kinh doanh lữ hành" />
        <TextF f={f} path="value.address" label="Địa chỉ đăng ký" className="sm:col-span-2" />
      </div>
      <div>
        <h3 className="oc-group-title">Mạng xã hội</h3>
        <ListF
          f={f}
          path="value.socials"
          max={4}
          blank={{ kind: 'facebook', url: '' }}
          addLabel="Thêm mạng xã hội"
          render={(b) => (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_1fr]">
              <SelectF
                f={f}
                path={`${b}.kind`}
                label="Kênh"
                options={[
                  { value: 'facebook', label: 'Facebook' },
                  { value: 'instagram', label: 'Instagram' },
                  { value: 'youtube', label: 'YouTube' },
                  { value: 'tiktok', label: 'TikTok' },
                ]}
              />
              <TextF f={f} path={`${b}.url`} label="Đường dẫn" placeholder="https://…" />
            </div>
          )}
        />
      </div>
      <p className="oc-note">Chỉ thêm logo chứng nhận khi đã được cấp thật. Để trống, website sẽ không hiển thị khối chứng nhận.</p>
    </div>
  );
}

function AboutForm({ f }: { f: F }) {
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-2">
        <div className="space-y-5">
          <TextF f={f} path="value.title" label="Tiêu đề" />
          <AreaF f={f} path="value.intro" label="Giới thiệu" rows={8} />
        </div>
        <ImageIdF f={f} path="value.heroImage" label="Ảnh bìa" />
      </div>
      <div>
        <h3 className="oc-group-title">Câu chuyện</h3>
        <ListF
          f={f}
          path="value.story"
          max={5}
          blank={{ title: '', text: '', image: 'hero-bay' }}
          summary={(t) => ({ title: t.title, sub: t.text, image: t.image })}
          render={(b) => (
            <div className="grid grid-cols-1 gap-x-6 gap-y-5 lg:grid-cols-[1fr_340px]">
              <div className="space-y-4">
                <TextF f={f} path={`${b}.title`} label="Tiêu đề" />
                <AreaF f={f} path={`${b}.text`} label="Nội dung" rows={5} />
              </div>
              <ImageIdF f={f} path={`${b}.image`} label="Ảnh" />
            </div>
          )}
        />
      </div>
      <div>
        <h3 className="oc-group-title">Giá trị</h3>
        <ListF
          f={f}
          path="value.values"
          max={6}
          blank={{ title: '', text: '' }}
          render={(b) => (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[200px_1fr]">
              <TextF f={f} path={`${b}.title`} label="Giá trị" />
              <TextF f={f} path={`${b}.text`} label="Mô tả" />
            </div>
          )}
        />
      </div>
    </div>
  );
}

function FaqForm({ f }: { f: F }) {
  return (
    <ListF
      f={f}
      path="value"
      max={60}
      blank={{ group: 'Đặt dịch vụ', q: '', a: '' }}
      addLabel="Thêm câu hỏi"
      summary={(q) => ({ title: q.q, sub: q.group })}
      render={(b) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[200px_1fr]">
          <TextF f={f} path={`${b}.group`} label="Nhóm" />
          <TextF f={f} path={`${b}.q`} label="Câu hỏi" />
          <AreaF f={f} path={`${b}.a`} label="Trả lời" rows={4} className="sm:col-span-2" />
        </div>
      )}
    />
  );
}

const POLICY_KEYS = ['privacy', 'terms', 'payment', 'cancellation'] as const;
function PoliciesForm({ f }: { f: F }) {
  const [k, setK] = useState<(typeof POLICY_KEYS)[number]>('privacy');
  const body = String(f.get(`value.${k}.body`) ?? '');
  return (
    <>
      <Tabs
        className="mb-5"
        variant="pill"
        ariaLabel="Chính sách"
        value={k}
        onChange={setK}
        items={POLICY_KEYS.map((x) => ({ value: x, label: String(f.get(`value.${x}.title`) ?? x) }))}
      />
      <TextF f={f} path={`value.${k}.title`} label="Tiêu đề" />
      <p className="oc-note mt-2">Cập nhật lần cuối {formatDate(String(f.get(`value.${k}.updated`) ?? ''))}, tự đổi khi lưu thay đổi.</p>
      <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-2">
        <AreaF key={k} f={f} path={`value.${k}.body`} label="Nội dung" rows={20} hint="## Tiêu đề mục, - gạch đầu dòng, **in đậm**, [liên kết](/duong-dan)" />
        <div>
          <p className="mb-1.5 text-[14px] font-medium text-navy">Xem trước</p>
          <div className="oc-preview max-h-[560px]" tabIndex={0} role="region" aria-label="Xem trước nội dung">
            <Markdown source={body} className="prose-hl" />
          </div>
        </div>
      </div>
    </>
  );
}
