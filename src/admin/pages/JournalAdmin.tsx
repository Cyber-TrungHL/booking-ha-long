import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Check, ExternalLink, Plus } from 'lucide-react';
import { db } from '@/database/db';
import { useAsyncAction, useLive } from '@/hooks/useData';
import { useActor, useAuthStore } from '@/stores/authStore';
import { Badge, Tabs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/overlay';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Img } from '@/components/media/Img';
import { Markdown } from '@/components/content/Markdown';
import { saveEntity } from '@/services/catalogService';
import { POST_CATEGORY_LABEL, SERVICE_KIND_LABEL } from '@/constants/labels';
import type { Area, ImageRef, Post, ServiceKind } from '@/types/models';
import { formatDate, nowISO } from '@/utils/date';
import { AreaF, BoolF, ImagesF, LinesF, NumF, SelectF, TextF, useDraft } from '@/backoffice/fields';
import { DataTable, FilterSelect, PageHeader, Thumb, Toggle } from '@/backoffice/ui';
import { PHOTOS } from '@/data/photos';
import '@/styles/office-content.css';

const POST_STATUS: Record<Post['status'], { label: string; tone: 'success' | 'neutral' | 'warning' }> = { published: { label: 'Đã đăng', tone: 'success' }, draft: { label: 'Bản nháp', tone: 'warning' }, hidden: { label: 'Đã ẩn', tone: 'neutral' } };

export function JournalAdminPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'khu-vuc' ? 'khu-vuc' : 'bai-viet';
  return (
    <>
      <PageHeader title="Cẩm nang & khu vực" description="Bài viết cẩm nang và trang giới thiệu khu vực. Ảnh chọn từ thư viện ảnh đã kiểm tra bản quyền." />
      <Tabs
        className="mb-5"
        ariaLabel="Loại nội dung"
        value={tab}
        onChange={(v) => setParams(v === 'bai-viet' ? {} : { tab: v }, { replace: true })}
        items={[
          { value: 'bai-viet', label: 'Bài viết' },
          { value: 'khu-vuc', label: 'Khu vực' },
        ]}
      />
      {tab === 'bai-viet' ? <PostsTab /> : <AreasTab />}
    </>
  );
}

/* ============================== BÀI VIẾT ============================== */
const PostState = ({ p }: { p: Post }) => (
  <span className="inline-flex flex-wrap gap-1.5">
    <Badge tone={POST_STATUS[p.status].tone}>{POST_STATUS[p.status].label}</Badge>
    {p.featured && <Badge tone="gold">Nổi bật</Badge>}
  </span>
);

function PostsTab() {
  const user = useAuthStore((s) => s.user);
  const posts = useLive(async () => (await db.posts.toArray()).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)), []);
  const [cat, setCat] = useState<Post['category'] | 'all'>('all');
  const [edit, setEdit] = useState<Partial<Post> | null>(null);
  const columns = useMemo<ColumnDef<Post, unknown>[]>(
    () => [
      {
        id: 't',
        header: 'Bài viết',
        accessorFn: (p) => p.title,
        cell: ({ row: { original: p } }) => (
          <button type="button" className="oc-post">
            <Thumb src={p.cover.src} />
            <span className="min-w-0">
              <span className="oc-post-title">{p.title}</span>
              <span className="mt-1 block text-[14px] text-muted">
                {POST_CATEGORY_LABEL[p.category]}, {p.readMinutes} phút đọc
              </span>
            </span>
          </button>
        ),
      },
      { id: 'a', header: 'Tác giả', accessorFn: (p) => p.author },
      { id: 'd', header: 'Ngày đăng', accessorFn: (p) => p.publishedAt, cell: ({ row }) => formatDate(row.original.publishedAt.slice(0, 10)) },
      {
        id: 's',
        header: 'Trạng thái',
        accessorFn: (p) => p.status,
        cell: ({ row }) => <PostState p={row.original} />,
      },
    ],
    [],
  );
  if (!posts) return <PageSkeleton />;
  const list = posts.filter((p) => cat === 'all' || p.category === cat);
  const blank: Partial<Post> = { title: '', slug: '', category: 'kinh-nghiem', excerpt: '', content: '## Mở đầu\n\n', author: user?.fullName ?? 'Booking Hạ Long', readMinutes: 3, tags: [], cover: { src: 'hero-bay', alt: '' }, related: [], featured: false, status: 'draft', publishedAt: nowISO() };
  return (
    <>
      <DataTable
        data={list}
        columns={columns}
        searchText={(p) => `${p.title} ${p.excerpt} ${p.tags.join(' ')}`}
        searchPlaceholder="Tiêu đề, thẻ…"
        onRowClick={setEdit}
        initialSort={[{ id: 'd', desc: true }]}
        empty={posts.length ? 'Chưa có bài nào thuộc chủ đề này' : 'Chưa có bài viết. Bấm “Viết bài” để bắt đầu.'}
        card={(p) => (
          <button type="button" className="oc-post-card" onClick={() => setEdit(p)}>
            <Thumb src={p.cover.src} />
            <span className="oc-post-title mt-3">{p.title}</span>
            <span className="mb-2 mt-1 block text-[14px] text-muted">
              {POST_CATEGORY_LABEL[p.category]}, {p.readMinutes} phút đọc, đăng {formatDate(p.publishedAt.slice(0, 10))}
            </span>
            <PostState p={p} />
          </button>
        )}
        toolbar={
          <>
            <FilterSelect label="Chủ đề" value={cat} onChange={setCat} options={[{ value: 'all' as const, label: 'Mọi chủ đề' }, ...(Object.keys(POST_CATEGORY_LABEL) as Post['category'][]).map((k) => ({ value: k, label: POST_CATEGORY_LABEL[k] }))]} />
            <Button variant="cta" className="sm:ml-auto" onClick={() => setEdit(blank)}>
              <Plus className="size-4" /> Viết bài
            </Button>
          </>
        }
      />
      {edit && <PostDialog key={edit.id ?? 'new'} post={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function PostDialog({ post, onClose }: { post: Partial<Post>; onClose: () => void }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const f = useDraft(post as Record<string, unknown>);
  const [err, setErr] = useState<{ at: string; msg: string } | null>(null);
  const fail = (at: string, msg: string) => setErr({ at, msg });
  const at = (k: string) => (err?.at === k ? err.msg : undefined);
  const [preview, setPreview] = useState(false);
  const d = f.draft as Partial<Post>;
  const products = useLive(async () => {
    const [p, c, a, cb] = await Promise.all([db.properties.toArray(), db.cruises.toArray(), db.activities.toArray(), db.combos.toArray()]);
    const ok = <T extends { moderation: string }>(r: T[]) => r.filter((x) => x.moderation === 'approved');
    const chosen = new Set(post.related?.map((r) => r.id));
    return [...ok(p).map((x) => ({ kind: 'stay' as ServiceKind, id: x.id, name: x.name, image: x.images[0]?.src })), ...ok(c).map((x) => ({ kind: 'cruise' as ServiceKind, id: x.id, name: x.name, image: x.images[0]?.src })), ...ok(a).map((x) => ({ kind: 'activity' as ServiceKind, id: x.id, name: x.name, image: x.images[0]?.src })), ...ok(cb).map((x) => ({ kind: 'combo' as ServiceKind, id: x.id, name: x.name, image: x.images[0]?.src }))].sort((x, y) => Number(chosen.has(y.id)) - Number(chosen.has(x.id)));
  }, []);
  const related = d.related ?? [];
  const submit = async () => {
    if (!d.title || d.title.trim().length < 8) return fail('title', 'Tiêu đề tối thiểu 8 ký tự');
    if (!d.excerpt || d.excerpt.trim().length < 20) return fail('excerpt', 'Tóm tắt tối thiểu 20 ký tự');
    if (!d.content || d.content.trim().length < 50) return fail('content', 'Nội dung quá ngắn');
    if (!d.cover?.src || !d.cover.alt.trim()) return fail('cover', 'Chọn ảnh bìa và nhập mô tả ảnh');
    const missing = [...d.content.matchAll(/!\[[^\]]*\]\(([^ )]+)/g)].map((m) => m[1]).filter((id) => !PHOTOS[id]);
    if (missing.length) return fail('content', `Mã ảnh không có trong thư viện: ${missing.join(', ')}`);
    const words = d.content.split(/\s+/).filter(Boolean).length;
    const payload = { ...d, readMinutes: Math.max(1, Math.round(words / 200)), publishedAt: d.status === 'published' && post.status !== 'published' ? nowISO() : d.publishedAt };
    setErr(null);
    if (await attempt(() => saveEntity('posts', payload, actor), 'Đã lưu bài viết')) onClose();
  };
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="xl"
      className="oc-dialog"
      title={post.id ? 'Sửa bài viết' : 'Viết bài mới'}
      description={
        post.id && post.status === 'published' ? (
          <Link to={`/cam-nang/${post.slug}`} target="_blank" className="inline-flex items-center gap-1 text-teal hover:underline">
            Xem bài trên website <ExternalLink className="size-3.5" />
          </Link>
        ) : undefined
      }
      footer={
        <div className="oc-dialog-foot">
          {err && <p role="alert">{err.msg}</p>}
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button loading={pending} onClick={submit}>
            Lưu
          </Button>
        </div>
      }
    >
      <div className="oc-compose">
        <div className="min-w-0 space-y-5">
          <TextF f={f} path="title" label="Tiêu đề" required error={at('title')} />
          <AreaF f={f} path="excerpt" label="Tóm tắt" rows={2} required error={at('excerpt')} />
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[14px] font-medium text-navy" aria-hidden>
                Nội dung <span className="text-promo">*</span>
              </span>
              <div className="oc-switch" role="tablist" aria-label="Chế độ soạn thảo">
                {['Soạn thảo', 'Xem trước'].map((l, i) => (
                  <button key={l} type="button" role="tab" aria-selected={preview === !!i} onClick={() => setPreview(!!i)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            {preview ? (
              <div className="oc-preview max-h-[480px]" tabIndex={0} role="region" aria-label="Xem trước bài viết">
                <Markdown source={d.content ?? ''} className="prose-hl" />
              </div>
            ) : (
              <AreaF f={f} path="content" label={<span className="sr-only">Nội dung</span>} rows={16} error={at('content')} hint={'## Mục lớn · ### Mục nhỏ · - danh sách · > trích dẫn · **đậm** · [liên kết](/du-thuyen) · ![mô tả](mã-ảnh "chú thích")'} />
            )}
          </div>
        </div>
        <div className="min-w-0 space-y-5">
          <div className="oc-cover">
            <ImagesF single label="Ảnh bìa" error={at('cover')} value={d.cover?.src ? [d.cover] : []} onChange={(v: ImageRef[]) => f.set('cover', v[0] ?? { src: '', alt: '' })} />
          </div>
          <SelectF
            f={f}
            path="status"
            label="Trạng thái"
            options={[
              { value: 'draft', label: 'Bản nháp' },
              { value: 'published', label: 'Đăng công khai' },
              { value: 'hidden', label: 'Ẩn' },
            ]}
          />
          <SelectF f={f} path="category" label="Chủ đề" options={(Object.keys(POST_CATEGORY_LABEL) as Post['category'][]).map((k) => ({ value: k, label: POST_CATEGORY_LABEL[k] }))} />
          <BoolF f={f} path="featured" label="Bài nổi bật" description="Ưu tiên ở trang chủ và đầu trang Cẩm nang" />
          <TextF f={f} path="author" label="Tác giả" />
          <LinesF f={f} path="tags" label="Thẻ" rows={3} />
          <TextF f={f} path="slug" label="Đường dẫn" hint="Bỏ trống để tạo từ tiêu đề" />
        </div>
      </div>
      <fieldset className="mt-7">
        <legend className="oc-group-title">
          Sản phẩm liên quan <span className="text-[14px] font-normal text-muted">đã chọn {related.length}/4</span>
        </legend>
        <div className="oc-picks mt-2 max-h-[300px] overflow-y-auto p-0.5">
          {products?.map((p) => {
            const on = related.some((r) => r.id === p.id);
            return (
              <button key={p.id} type="button" className="oc-pick" aria-pressed={on} disabled={!on && related.length >= 4} onClick={() => f.set('related', on ? related.filter((r) => r.id !== p.id) : [...related, { kind: p.kind, id: p.id }])}>
                <Thumb src={p.image} />
                <span className="min-w-0">
                  {p.name}
                  <span className="block text-[13.5px] font-normal text-muted">{SERVICE_KIND_LABEL[p.kind]}</span>
                </span>
                {on && (
                  <span className="oc-pick-mark">
                    <Check className="size-4" aria-hidden />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </fieldset>
    </Modal>
  );
}

/* ============================== KHU VỰC ============================== */
function AreasTab() {
  const areas = useLive(async () => (await db.areas.toArray()).sort((a, b) => a.sortOrder - b.sortOrder), []);
  const [edit, setEdit] = useState<Area | null>(null);
  if (!areas) return <PageSkeleton />;
  return (
    <>
      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {areas.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => setEdit(a)} className="oc-area" data-hidden={a.status !== 'published'}>
              <Img src={a.cover.src} alt="" sizes="(min-width: 1280px) 460px, (min-width: 640px) 50vw, 100vw" />
              <span className="oc-area-state">
                <Badge tone={a.status === 'published' ? 'success' : 'neutral'}>{a.status === 'published' ? 'Hiển thị' : 'Đã ẩn'}</Badge>
              </span>
              <span className="oc-area-text">
                <span className="oc-area-name">{a.name}</span>
                <span className="mt-1.5 line-clamp-2 text-[14.5px] leading-normal text-white/90">{a.shortDescription}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {edit && <AreaDialog key={edit.id} area={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function AreaDialog({ area, onClose }: { area: Area; onClose: () => void }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const f = useDraft(area as unknown as Record<string, unknown>);
  const [err, setErr] = useState<{ at: string; msg: string } | null>(null);
  const at = (k: string) => (err?.at === k ? err.msg : undefined);
  const d = f.draft as unknown as Area;
  const submit = async () => {
    if (d.name.trim().length < 2) return setErr({ at: 'name', msg: 'Nhập tên khu vực' });
    if (!d.cover.alt.trim()) return setErr({ at: 'cover', msg: 'Nhập mô tả ảnh bìa' });
    setErr(null);
    if (await attempt(() => saveEntity('areas', d, actor), 'Đã lưu khu vực')) onClose();
  };
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="xl"
      className="oc-dialog"
      title={area.name}
      description={
        <Link to={`/khu-vuc/${area.slug}`} target="_blank" className="inline-flex items-center gap-1 text-teal hover:underline">
          Xem trang khu vực <ExternalLink className="size-3.5" />
        </Link>
      }
      footer={
        <div className="oc-dialog-foot">
          {err && <p role="alert">{err.msg}</p>}
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button loading={pending} onClick={submit}>
            Lưu
          </Button>
        </div>
      }
    >
      <div className="oc-compose">
        <div className="min-w-0 space-y-5">
          <TextF f={f} path="name" label="Tên" required error={at('name')} />
          <AreaF f={f} path="shortDescription" label="Mô tả ngắn" rows={2} />
          <AreaF f={f} path="description" label="Giới thiệu" rows={6} />
          <LinesF f={f} path="highlights" label="Điểm nổi bật" />
        </div>
        <div className="min-w-0 space-y-5">
          <div className="oc-cover">
            <ImagesF single label="Ảnh bìa" error={at('cover')} value={d.cover?.src ? [d.cover] : []} onChange={(v: ImageRef[]) => f.set('cover', v[0] ?? { src: '', alt: '' })} />
          </div>
          <Toggle checked={d.status === 'published'} onChange={(v) => f.set('status', v ? 'published' : 'hidden')} label="Hiển thị trên website" />
          <NumF f={f} path="sortOrder" label="Thứ tự hiển thị" />
          <div className="grid grid-cols-2 gap-3">
            <NumF f={f} path="location.lat" label="Vĩ độ" step={0.0001} />
            <NumF f={f} path="location.lng" label="Kinh độ" step={0.0001} />
          </div>
        </div>
      </div>
    </Modal>
  );
}
