import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { ExternalLink, Plus } from 'lucide-react';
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
import { cn } from '@/utils/format';
import { AreaF, BoolF, ImagesF, LinesF, NumF, SelectF, TextF, useDraft } from '@/backoffice/fields';
import { DataTable, FilterSelect, PageHeader, Toggle } from '@/backoffice/ui';
import { PHOTOS } from '@/data/photos';

const POST_STATUS: Record<Post['status'], { label: string; tone: 'success' | 'neutral' | 'warning' }> = { published: { label: 'Đã đăng', tone: 'success' }, draft: { label: 'Bản nháp', tone: 'warning' }, hidden: { label: 'Đã ẩn', tone: 'neutral' } };

export function JournalAdminPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'khu-vuc' ? 'khu-vuc' : 'bai-viet';
  return (
    <>
      <PageHeader title="Cẩm nang & khu vực" description="Bài viết cẩm nang và trang giới thiệu khu vực. Ảnh chọn từ thư viện ảnh đã kiểm tra bản quyền." />
      <Tabs
        variant="pill"
        className="mb-4"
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
          <div className="flex items-center gap-3">
            <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-[8px] bg-mist">
              <Img src={p.cover.src} alt="" sizes="64px" className="absolute inset-0 size-full" />
            </div>
            <div className="min-w-0">
              <p className="line-clamp-1 font-medium text-navy">{p.title}</p>
              <p className="text-[12.5px] text-muted">
                {POST_CATEGORY_LABEL[p.category]} · {p.readMinutes} phút đọc
              </p>
            </div>
          </div>
        ),
      },
      { id: 'a', header: 'Tác giả', accessorFn: (p) => p.author },
      { id: 'd', header: 'Ngày đăng', accessorFn: (p) => p.publishedAt, cell: ({ row }) => formatDate(row.original.publishedAt.slice(0, 10)) },
      {
        id: 's',
        header: 'Trạng thái',
        accessorFn: (p) => p.status,
        cell: ({ row: { original: p } }) => (
          <span className="inline-flex gap-1.5">
            <Badge tone={POST_STATUS[p.status].tone}>{POST_STATUS[p.status].label}</Badge>
            {p.featured && <Badge tone="gold">Nổi bật</Badge>}
          </span>
        ),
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
        toolbar={
          <>
            <FilterSelect label="Chủ đề" value={cat} onChange={setCat} options={[{ value: 'all' as const, label: 'Mọi chủ đề' }, ...(Object.keys(POST_CATEGORY_LABEL) as Post['category'][]).map((k) => ({ value: k, label: POST_CATEGORY_LABEL[k] }))]} />
            <Button onClick={() => setEdit(blank)}>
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
  const [err, setErr] = useState('');
  const [preview, setPreview] = useState(false);
  const d = f.draft as Partial<Post>;
  const products = useLive(async () => {
    const [p, c, a, cb] = await Promise.all([db.properties.toArray(), db.cruises.toArray(), db.activities.toArray(), db.combos.toArray()]);
    const ok = <T extends { moderation: string }>(r: T[]) => r.filter((x) => x.moderation === 'approved');
    return [...ok(p).map((x) => ({ kind: 'stay' as ServiceKind, id: x.id, name: x.name })), ...ok(c).map((x) => ({ kind: 'cruise' as ServiceKind, id: x.id, name: x.name })), ...ok(a).map((x) => ({ kind: 'activity' as ServiceKind, id: x.id, name: x.name })), ...ok(cb).map((x) => ({ kind: 'combo' as ServiceKind, id: x.id, name: x.name }))];
  }, []);
  const related = d.related ?? [];
  const submit = async () => {
    if (!d.title || d.title.trim().length < 8) return setErr('Tiêu đề tối thiểu 8 ký tự');
    if (!d.excerpt || d.excerpt.trim().length < 20) return setErr('Tóm tắt tối thiểu 20 ký tự');
    if (!d.content || d.content.trim().length < 50) return setErr('Nội dung quá ngắn');
    if (!d.cover?.src || !d.cover.alt.trim()) return setErr('Chọn ảnh bìa và nhập mô tả ảnh');
    const missing = [...d.content.matchAll(/!\[[^\]]*\]\(([^ )]+)/g)].map((m) => m[1]).filter((id) => !PHOTOS[id]);
    if (missing.length) return setErr(`Mã ảnh không có trong thư viện: ${missing.join(', ')}`);
    const words = d.content.split(/\s+/).filter(Boolean).length;
    const payload = { ...d, readMinutes: Math.max(1, Math.round(words / 200)), publishedAt: d.status === 'published' && post.status !== 'published' ? nowISO() : d.publishedAt };
    setErr('');
    if (await attempt(() => saveEntity('posts', payload, actor), 'Đã lưu bài viết')) onClose();
  };
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="xl"
      title={post.id ? 'Sửa bài viết' : 'Viết bài mới'}
      description={
        post.id && post.status === 'published' ? (
          <Link to={`/cam-nang/${post.slug}`} target="_blank" className="inline-flex items-center gap-1 text-teal hover:underline">
            Xem bài trên website <ExternalLink className="size-3.5" />
          </Link>
        ) : undefined
      }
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TextF f={f} path="title" label="Tiêu đề" required className="sm:col-span-3" />
        <SelectF f={f} path="category" label="Chủ đề" options={(Object.keys(POST_CATEGORY_LABEL) as Post['category'][]).map((k) => ({ value: k, label: POST_CATEGORY_LABEL[k] }))} />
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
        <TextF f={f} path="author" label="Tác giả" />
        <AreaF f={f} path="excerpt" label="Tóm tắt" rows={2} required className="sm:col-span-3" />
      </div>
      <div className="mt-5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[13.5px] font-medium text-navy">Nội dung *</span>
          <div className="flex rounded-full bg-admin p-1 text-[13px]" role="tablist" aria-label="Chế độ soạn thảo">
            {['Soạn thảo', 'Xem trước'].map((l, i) => (
              <button key={l} type="button" role="tab" aria-selected={preview === !!i} onClick={() => setPreview(!!i)} className={cn('min-h-[32px] rounded-full px-3', preview === !!i ? 'bg-white font-semibold text-navy shadow-sm' : 'text-muted')}>
                {l}
              </button>
            ))}
          </div>
        </div>
        {preview ? (
          <div className="max-h-[480px] overflow-y-auto rounded-[12px] border border-line p-5">
            <Markdown source={d.content ?? ''} className="prose-hl" />
          </div>
        ) : (
          <AreaF f={f} path="content" label="" rows={16} hint={'## Mục lớn · ### Mục nhỏ · - danh sách · > trích dẫn · **đậm** · [liên kết](/du-thuyen) · ![mô tả](mã-ảnh "chú thích")'} />
        )}
      </div>
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
        <ImagesF single label="Ảnh bìa" value={d.cover?.src ? [d.cover] : []} onChange={(v: ImageRef[]) => f.set('cover', v[0] ?? { src: '', alt: '' })} />
        <div className="space-y-4">
          <LinesF f={f} path="tags" label="Thẻ" rows={3} />
          <BoolF f={f} path="featured" label="Bài nổi bật" description="Ưu tiên ở trang chủ và đầu trang Cẩm nang" />
          <TextF f={f} path="slug" label="Đường dẫn" hint="Bỏ trống để tạo từ tiêu đề" />
        </div>
      </div>
      <fieldset className="mt-5">
        <legend className="mb-2 text-[14px] font-medium">Sản phẩm liên quan (tối đa 4)</legend>
        <div className="flex max-h-[180px] flex-wrap gap-2 overflow-y-auto">
          {products?.map((p) => {
            const on = related.some((r) => r.id === p.id);
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                disabled={!on && related.length >= 4}
                onClick={() => f.set('related', on ? related.filter((r) => r.id !== p.id) : [...related, { kind: p.kind, id: p.id }])}
                className={cn('min-h-[34px] rounded-full border px-3 text-[13px] disabled:opacity-40', on ? 'border-teal bg-teal text-white' : 'border-line bg-white hover:border-teal')}
              >
                {p.name} <span className={on ? 'text-white/70' : 'text-muted'}>· {SERVICE_KIND_LABEL[p.kind]}</span>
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
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {areas.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => setEdit(a)} className="block w-full overflow-hidden rounded-card border border-line bg-white text-left hover:border-teal">
              <div className="relative aspect-[16/8] bg-mist">
                <Img src={a.cover.src} alt="" sizes="400px" className="absolute inset-0 size-full" />
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-navy">{a.name}</p>
                  <Badge tone={a.status === 'published' ? 'success' : 'neutral'}>{a.status === 'published' ? 'Hiển thị' : 'Đã ẩn'}</Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-[13.5px] text-muted">{a.shortDescription}</p>
              </div>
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
  const [err, setErr] = useState('');
  const d = f.draft as unknown as Area;
  const submit = async () => {
    if (d.name.trim().length < 2) return setErr('Nhập tên khu vực');
    if (!d.cover.alt.trim()) return setErr('Nhập mô tả ảnh bìa');
    setErr('');
    if (await attempt(() => saveEntity('areas', d, actor), 'Đã lưu khu vực')) onClose();
  };
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="lg"
      title={area.name}
      description={
        <Link to={`/khu-vuc/${area.slug}`} target="_blank" className="inline-flex items-center gap-1 text-teal hover:underline">
          Xem trang khu vực <ExternalLink className="size-3.5" />
        </Link>
      }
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
        <TextF f={f} path="name" label="Tên" required />
        <NumF f={f} path="sortOrder" label="Thứ tự hiển thị" />
        <AreaF f={f} path="shortDescription" label="Mô tả ngắn" rows={2} className="sm:col-span-2" />
        <AreaF f={f} path="description" label="Giới thiệu" rows={5} className="sm:col-span-2" />
        <LinesF f={f} path="highlights" label="Điểm nổi bật" className="sm:col-span-2" />
        <NumF f={f} path="location.lat" label="Vĩ độ" step={0.0001} />
        <NumF f={f} path="location.lng" label="Kinh độ" step={0.0001} />
      </div>
      <div className="mt-5">
        <ImagesF single label="Ảnh bìa" value={d.cover?.src ? [d.cover] : []} onChange={(v: ImageRef[]) => f.set('cover', v[0] ?? { src: '', alt: '' })} />
      </div>
      <div className="mt-4">
        <Toggle checked={d.status === 'published'} onChange={(v) => f.set('status', v ? 'published' : 'hidden')} label="Hiển thị trên website" />
      </div>
    </Modal>
  );
}
