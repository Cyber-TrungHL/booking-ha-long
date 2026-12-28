import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { db } from '@/database/db';
import { useAsyncAction, useLive } from '@/hooks/useData';
import { useActor } from '@/stores/authStore';
import { Tabs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Icon, ICON_NAMES } from '@/components/ui/Icon';
import { Markdown } from '@/components/content/Markdown';
import { setCms } from '@/services/core';
import { DEFAULT_CMS, type CmsKey, type CmsValue, type HomeSectionKey } from '@/data/defaults';
import { PHOTOS } from '@/data/photos';
import { VERTICAL_LABEL } from '@/constants/labels';
import type { ImageRef, Vertical } from '@/types/models';
import { todayISO } from '@/utils/date';
import { cn } from '@/utils/format';
import { AreaF, BoolF, ImagesF, NumF, SectionTitle, SelectF, TextF, useDraft } from '@/backoffice/fields';
import { PageHeader, Panel } from '@/backoffice/ui';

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
      <div className="mb-5 overflow-x-auto">
        <Tabs variant="pill" ariaLabel="Mục nội dung" value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} items={TABS.map((t) => ({ ...t }))} />
      </div>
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
    <Panel>
      <SectionTitle
        actions={
          <div className="flex items-center gap-2">
            {f.dirty && <span className="text-[13px] text-warning">Chưa lưu</span>}
            <Button size="sm" variant="ghost" onClick={() => {
                f.reset({ value: structuredClone(DEFAULT_CMS[k]) });
                f.setDirty(true);
              }}>
              Khôi phục mặc định
            </Button>
            <Button size="sm" loading={pending} disabled={!f.dirty} onClick={save}>
              Lưu
            </Button>
          </div>
        }
      >
        {title ?? TABS.find((t) => t.value === tabOf(k))?.label}
      </SectionTitle>
      {render(f)}
    </Panel>
  );
}
const tabOf = (k: CmsKey): Tab => ({ hero: 'hero', homeSections: 'khoi', signature: 'signature', pinned: 'ghim', about: 'gioi-thieu', faq: 'faq', policies: 'chinh-sach' })[k as string] as Tab;

/* ---------- ảnh theo id ---------- */
function ImageIdF({ f, path, label }: { f: F; path: string; label: string }) {
  const id = String(f.get(path) ?? '');
  return <ImagesF single label={label} value={id ? [{ src: id, alt: PHOTOS[id]?.alt ?? '' }] : []} onChange={(v: ImageRef[]) => f.set(path, v[0]?.src ?? '')} />;
}

/* ---------- danh sách có thêm / xoá / sắp xếp ---------- */
function ListF<T>({ f, path, blank, max = 20, render, addLabel = 'Thêm mục' }: { f: F; path: string; blank: T; max?: number; addLabel?: string; render: (base: string, i: number) => ReactNode }) {
  const items = (f.get(path) as T[]) ?? [];
  const move = (i: number, d: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    f.set(path, next);
  };
  return (
    <div className="space-y-3">
      {items.map((_, i) => (
        <div key={i} className="flex gap-2 rounded-[12px] border border-line bg-admin/40 p-3">
          <div className="min-w-0 flex-1">{render(`${path}.${i}`, i)}</div>
          <div className="flex flex-col">
            <button type="button" className="grid size-9 place-items-center rounded-full text-muted hover:bg-white disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Lên">
              <ArrowUp className="size-4" />
            </button>
            <button type="button" className="grid size-9 place-items-center rounded-full text-muted hover:bg-white disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Xuống">
              <ArrowDown className="size-4" />
            </button>
            <button type="button" className="grid size-9 place-items-center rounded-full text-danger hover:bg-danger-50" onClick={() => f.set(path, items.filter((_, j) => j !== i))} aria-label="Xoá">
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      ))}
      {items.length < max && (
        <Button size="sm" variant="outline" onClick={() => f.set(path, [...items, structuredClone(blank)])}>
          <Plus className="size-4" /> {addLabel}
        </Button>
      )}
    </div>
  );
}

/* ---------- các biểu mẫu ---------- */
function HeroForm({ f }: { f: F }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <TextF f={f} path="value.eyebrow" label="Dòng nhỏ phía trên" />
        <AreaF f={f} path="value.title" label="Tiêu đề lớn" rows={2} hint="Xuống dòng để ngắt tiêu đề" />
        <AreaF f={f} path="value.subtitle" label="Mô tả" rows={2} />
      </div>
      <ImageIdF f={f} path="value.image" label="Ảnh nền (chọn ảnh khác ảnh mặc định sẽ thay cảnh 3D bằng ảnh này)" />
    </div>
  );
}

function SectionsForm({ f }: { f: F }) {
  const items = (f.get('value') as { key: HomeSectionKey; enabled: boolean }[]) ?? [];
  const move = (i: number, d: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    f.set('value', next);
  };
  return (
    <>
      <p className="mb-4 text-[14px] text-muted">Bật / tắt và sắp xếp thứ tự các khối dưới ảnh bìa. Khối không có dữ liệu (ví dụ chưa có đánh giá) sẽ tự ẩn. Khi bật cả hai, villa hiển thị chung trong khối khách sạn và cam kết dịch vụ nằm cạnh form tư vấn.</p>
      <ul className="space-y-3">
        {items.map((s, i) => (
          <li key={s.key} className={cn('rounded-[12px] border border-line p-4', !s.enabled && 'bg-admin/60')}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid size-8 place-items-center rounded-full bg-mist text-[13px] font-semibold text-teal">{i + 1}</span>
              <p className="flex-1 font-semibold text-navy">{SECTION_LABEL[s.key]}</p>
              <div className="w-[140px]">
                <BoolF f={f} path={`value.${i}.enabled`} label="Hiển thị" />
              </div>
              <button type="button" className="grid size-10 place-items-center rounded-full text-muted hover:bg-admin disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Đưa ${SECTION_LABEL[s.key]} lên`}>
                <ArrowUp className="size-4" />
              </button>
              <button type="button" className="grid size-10 place-items-center rounded-full text-muted hover:bg-admin disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Đưa ${SECTION_LABEL[s.key]} xuống`}>
                <ArrowDown className="size-4" />
              </button>
            </div>
            {s.enabled && s.key !== 'trust' && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[180px_1fr]">
                <TextF f={f} path={`value.${i}.eyebrow`} label="Nhãn nhỏ" />
                <TextF f={f} path={`value.${i}.title`} label="Tiêu đề" />
                <AreaF f={f} path={`value.${i}.subtitle`} label="Mô tả" rows={2} className="sm:col-span-2" />
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function IconPick({ f, path }: { f: F; path: string }) {
  const v = String(f.get(path) ?? '');
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13.5px] font-medium text-navy">Biểu tượng</span>
      <span className="flex items-center gap-2">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-mist text-teal">
          <Icon name={v} className="size-5" />
        </span>
        <Select value={v} onChange={(e) => f.set(path, e.target.value)}>
          {ICON_NAMES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
      </span>
    </label>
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[220px_1fr_1fr]">
          <IconPick f={f} path={`${b}.icon`} />
          <TextF f={f} path={`${b}.title`} label="Tiêu đề" />
          <TextF f={f} path={`${b}.text`} label="Mô tả" />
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
      render={(b) => (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_260px]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <TextF f={f} path="value.eyebrow" label="Nhãn nhỏ" />
        <TextF f={f} path="value.title" label="Tiêu đề" />
        <AreaF f={f} path="value.text" label="Nội dung" rows={4} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextF f={f} path="value.ctaLabel" label="Chữ trên nút" />
          <TextF f={f} path="value.ctaLink" label="Liên kết nút" />
        </div>
      </div>
      <ImageIdF f={f} path="value.image" label="Ảnh (chọn ảnh khác ảnh mặc định sẽ thay cảnh 3D bằng ảnh này)" />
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
    } as Record<string, { id: string; name: string }[]>;
  }, []);
  if (!products) return <PageSkeleton />;
  return (
    <>
      <p className="mb-4 text-[14px] text-muted">Chọn sản phẩm theo thứ tự muốn hiển thị. Bỏ trống = tự động chọn sản phẩm được đánh dấu nổi bật và có đánh giá tốt.</p>
      <div className="space-y-5">
        {PIN_VERTICALS.map((v) => {
          const sel = (f.get(`value.${v}`) as string[] | undefined) ?? [];
          return (
            <fieldset key={v}>
              <legend className="mb-2 text-[14px] font-semibold text-navy">{VERTICAL_LABEL[v]}</legend>
              <div className="flex flex-wrap gap-2">
                {products[v].map((p) => {
                  const idx = sel.indexOf(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={idx >= 0}
                      onClick={() => f.set(`value.${v}`, idx >= 0 ? sel.filter((x) => x !== p.id) : [...sel, p.id])}
                      className={cn('inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 text-[13.5px]', idx >= 0 ? 'border-teal bg-teal text-white' : 'border-line bg-white hover:border-teal')}
                    >
                      {idx >= 0 && <span className="grid size-5 place-items-center rounded-full bg-white/25 text-[11.5px] font-semibold">{idx + 1}</span>}
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>
    </>
  );
}

function ContactForm({ f }: { f: F }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextF f={f} path="value.legalName" label="Tên doanh nghiệp" className="sm:col-span-2" />
        <TextF f={f} path="value.taxCode" label="Mã số thuế" />
        <TextF f={f} path="value.license" label="Giấy phép kinh doanh lữ hành" />
        <TextF f={f} path="value.address" label="Địa chỉ đăng ký" className="sm:col-span-2" />
      </div>
      <div>
        <p className="mb-2 text-[14px] font-medium">Mạng xã hội</p>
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
      <p className="rounded-[10px] bg-admin px-3 py-2 text-[13px] text-muted">Chỉ thêm logo chứng nhận khi đã được cấp thật. Để trống, website sẽ không hiển thị khối chứng nhận.</p>
    </div>
  );
}

function AboutForm({ f }: { f: F }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <TextF f={f} path="value.title" label="Tiêu đề" />
          <AreaF f={f} path="value.intro" label="Giới thiệu" rows={5} />
        </div>
        <ImageIdF f={f} path="value.heroImage" label="Ảnh bìa" />
      </div>
      <div>
        <p className="mb-2 text-[14px] font-semibold text-navy">Câu chuyện</p>
        <ListF
          f={f}
          path="value.story"
          max={5}
          blank={{ title: '', text: '', image: 'hero-bay' }}
          render={(b) => (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_240px]">
              <div className="space-y-3">
                <TextF f={f} path={`${b}.title`} label="Tiêu đề" />
                <AreaF f={f} path={`${b}.text`} label="Nội dung" rows={3} />
              </div>
              <ImageIdF f={f} path={`${b}.image`} label="Ảnh" />
            </div>
          )}
        />
      </div>
      <div>
        <p className="mb-2 text-[14px] font-semibold text-navy">Giá trị</p>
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
      render={(b) => (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[200px_1fr]">
          <TextF f={f} path={`${b}.group`} label="Nhóm" />
          <TextF f={f} path={`${b}.q`} label="Câu hỏi" />
          <AreaF f={f} path={`${b}.a`} label="Trả lời" rows={2} className="sm:col-span-2" />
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
        className="mb-4"
        ariaLabel="Chính sách"
        value={k}
        onChange={setK}
        items={POLICY_KEYS.map((x) => ({ value: x, label: String(f.get(`value.${x}.title`) ?? x) }))}
      />
      <TextF f={f} path={`value.${k}.title`} label="Tiêu đề" />
      <p className="mt-2 text-[13px] text-muted">Cập nhật lần cuối: {String(f.get(`value.${k}.updated`) ?? '')} – tự cập nhật khi lưu thay đổi.</p>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AreaF key={k} f={f} path={`value.${k}.body`} label="Nội dung" rows={20} hint="## Tiêu đề mục, - gạch đầu dòng, **in đậm**, [liên kết](/duong-dan)" />
        <div>
          <p className="mb-1.5 text-[13.5px] font-medium text-navy">Xem trước</p>
          <div className="max-h-[520px] overflow-y-auto rounded-[12px] border border-line bg-white p-5">
            <Markdown source={body} className="prose-hl" />
          </div>
        </div>
      </div>
    </>
  );
}
