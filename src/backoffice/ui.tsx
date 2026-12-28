import { useId, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import * as Sw from '@radix-ui/react-switch';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Bell, ChevronLeft, ChevronRight, ExternalLink, LogOut, Menu, Search, type LucideIcon } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Img } from '@/components/media/Img';
import { Button } from '@/components/ui/button';
import { Drawer, Modal } from '@/components/ui/overlay';
import { Field, Textarea } from '@/components/ui/form';
import { Scene3DProvider } from '@/features/scene/scene3d';
import { useAuthStore } from '@/stores/authStore';
import { ROLE_LABEL, roleHasPermission } from '@/constants/labels';
import type { PermissionCode } from '@/types/models';
import { slugify, cn } from '@/utils/format';
import '@/styles/office.css';

/* ============================== KHUNG TRANG ============================== */
export interface NavEntry {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: number;
}
export interface NavGroup {
  title?: string;
  items: NavEntry[];
}

function SideNav({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  return (
    <nav aria-label="Điều hướng quản trị" className="office-nav space-y-5">
      {groups.map((g, i) => (
        <div key={g.title ?? i}>
          {g.title && <p className="office-nav-title">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => (
              <li key={it.to}>
                <NavLink to={it.to} end={it.end} onClick={onNavigate}>
                  <it.icon className="size-[18px] shrink-0" aria-hidden />
                  <span className="flex-1 truncate">{it.label}</span>
                  {!!it.badge && <span className="office-nav-badge">{it.badge > 99 ? '99+' : it.badge}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** note: câu ngắn luôn hiện ở thanh trên (môi trường trình diễn); banner: thông báo cần người dùng xử lý. */
export function BackofficeShell({ area, groups, notificationsTo, unread = 0, banner, note }: { area: string; groups: NavGroup[]; notificationsTo: string; unread?: number; banner?: ReactNode; note?: string }) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const current = groups.flatMap((g) => g.items).filter((it) => (it.end ? loc.pathname === it.to : loc.pathname.startsWith(it.to))).sort((a, b) => b.to.length - a.to.length)[0];
  return (
    <Scene3DProvider>
      <div className="office">
        <a href="#bo-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-button focus:bg-white focus:px-4 focus:py-2">
          Bỏ qua điều hướng
        </a>
        <aside className="office-side">
          <Link to="/" aria-label="Về trang khách" className="flex h-[76px] shrink-0 items-center px-6">
            <Logo tone="light" />
          </Link>
          <p className="mb-4 truncate px-[26px] text-[14px] text-gold">{area}</p>
          <div className="office-side-scroll">
            <SideNav groups={groups} />
          </div>
        </aside>
        <Drawer open={open} onOpenChange={setOpen} side="left" title={area} width="max-w-[320px]">
          <div className="p-3 pb-10">
            <SideNav groups={groups} onNavigate={() => setOpen(false)} />
          </div>
        </Drawer>
        <div className="office-body">
          <header className="office-top">
            <button type="button" className="grid size-11 place-items-center rounded-full hover:bg-white lg:hidden" aria-label="Mở menu" onClick={() => setOpen(true)}>
              <Menu className="size-5" />
            </button>
            <p className="shrink-0 text-[15px] font-bold text-navy max-sm:min-w-0 max-sm:flex-1 max-sm:truncate">{current?.label ?? area}</p>
            <p className="min-w-0 flex-1 truncate pl-3 text-[13.5px] text-muted max-sm:hidden" title={note}>
              {note}
            </p>
            <Link to="/" target="_blank" className="hidden h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-navy hover:bg-white sm:inline-flex">
              Xem website <ExternalLink className="size-3.5" aria-hidden />
            </Link>
            <Link to={notificationsTo} className="relative grid size-11 shrink-0 place-items-center rounded-full text-navy hover:bg-white" aria-label={`Thông báo${unread ? ` (${unread} chưa đọc)` : ''}`}>
              <Bell className="size-5" />
              {unread > 0 && <span className="absolute right-2 top-2 size-2.5 rounded-full border-2 border-admin bg-sail" />}
            </Link>
            <div className="hidden shrink-0 items-center gap-3 pl-2 sm:flex">
              <span className="grid size-10 place-items-center rounded-full bg-navy text-[14px] font-bold text-white" aria-hidden>
                {user?.fullName.replace(/\(.*?\)/g, '').trim().split(/\s+/).pop()?.[0]?.toUpperCase()}
              </span>
              <span className="leading-tight max-lg:hidden">
                <span className="block max-w-[160px] truncate text-[14px] font-bold text-navy">{user?.fullName}</span>
                <span className="block text-[13px] text-muted">{user ? ROLE_LABEL[user.role] : ''}</span>
              </span>
            </div>
            <button type="button" onClick={logout} className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-white hover:text-navy" aria-label="Đăng xuất">
              <LogOut className="size-5" />
            </button>
          </header>
          {banner}
          <main id="bo-main" className="office-main">
            <Outlet />
            {note && <p className="mt-8 text-[13.5px] text-muted sm:hidden">{note}</p>}
          </main>
        </div>
      </div>
    </Scene3DProvider>
  );
}

/* ============================== KHỐI TRANG ============================== */
export function PageHeader({ title, description, actions, back }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 pt-3">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="mb-2 inline-flex items-center gap-1 text-[14.5px] font-semibold text-muted hover:text-teal">
            <ChevronLeft className="size-4" aria-hidden />
            {back.label}
          </Link>
        )}
        <h1 className="office-title">{title}</h1>
        {description && <p className="mt-2 max-w-[70ch] text-[15px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, actions, children, className, padded = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; padded?: boolean }) {
  const head = !!(title || actions);
  return (
    <section className={cn('office-panel', className)}>
      {head && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
          {title && <h2 className="office-h2">{title}</h2>}
          {actions}
        </div>
      )}
      <div className={cn(padded && 'px-4 pb-4 sm:px-6 sm:pb-6', padded && (head ? 'pt-4' : 'pt-4 sm:pt-6'), !padded && head && 'pt-4')}>{children}</div>
    </section>
  );
}

/** Một con số lớn kèm tên gọi. `tone` chỉ tô màu số khi cần chú ý (cảnh báo, lỗi). */
export function StatCard({ label, value, hint, icon: Icon, to, tone = 'teal' }: { label: string; value: ReactNode; hint?: ReactNode; icon: LucideIcon; to?: string; tone?: 'teal' | 'gold' | 'warning' | 'danger' | 'info' }) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-3 text-[14.5px] text-muted">
        {label}
        <Icon className="size-[18px] shrink-0 text-subtle" aria-hidden />
      </span>
      <span className={cn('office-num mt-2 block truncate', tone === 'danger' && 'text-danger')}>{value}</span>
      {hint && <span className="mt-1 block text-[14px] text-muted">{hint}</span>}
    </>
  );
  return to ? (
    <Link to={to} className="office-figure">
      {body}
    </Link>
  ) : (
    <div className="office-figure">{body}</div>
  );
}

/** Dãy số liệu trong một khối trắng: số lớn, tên gọi và một dòng giải thích */
export function Figures({ items, className }: { items: { label: string; value: ReactNode; hint?: ReactNode }[]; className?: string }) {
  return (
    <dl className={cn('office-panel office-figures', className)}>
      {items.map((f) => (
        <div key={f.label} className="office-dock-item">
          <dt className="text-[14.5px] text-muted">{f.label}</dt>
          <dd>
            <span className="office-num mt-0.5 block">{f.value}</span>
            {f.hint && <span className="mt-0.5 block text-[14px] text-muted">{f.hint}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Ảnh nhỏ của sản phẩm trong bảng và danh sách */
export function Thumb({ src, className }: { src?: string; className?: string }) {
  return (
    <span className={cn('office-thumb', className)}>
      <Img src={src} alt="" sizes="120px" />
    </span>
  );
}

export function KeyValues({ rows, className }: { rows: { label: ReactNode; value: ReactNode }[]; className?: string }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-4 text-[15px] sm:grid-cols-2', className)}>
      {rows.map((r, i) => (
        <div key={i} className="min-w-0">
          <dt className="text-[14px] text-muted">{r.label}</dt>
          <dd className="mt-0.5 break-words font-semibold text-ink">{r.value || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-1">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-[14.5px] font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-[13px] text-muted">{description}</span>}
      </label>
      <Sw.Root id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} className="relative h-6 w-11 shrink-0 rounded-full bg-line-strong transition-colors data-[state=checked]:bg-teal disabled:opacity-50">
        <Sw.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[22px]" />
      </Sw.Root>
    </div>
  );
}

/** Ô chọn gọn cho thanh lọc */
export function FilterSelect<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <label className="inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="h-11 rounded-[12px] border border-line-strong bg-white pl-3.5 pr-9 text-[14.5px] text-ink focus:border-teal focus:outline-none">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ============================== BẢNG DỮ LIỆU ============================== */
export function DataTable<T>({
  data,
  columns,
  searchPlaceholder = 'Tìm kiếm…',
  searchText,
  toolbar,
  onRowClick,
  pageSize = 15,
  empty = 'Chưa có dữ liệu',
  initialSort,
  card,
}: {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  searchPlaceholder?: string;
  /** Hàm lấy chuỗi để tìm kiếm không dấu; bỏ trống = không có ô tìm kiếm */
  searchText?: (row: T) => string;
  toolbar?: ReactNode;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  empty?: ReactNode;
  initialSort?: SortingState;
  /** Màn hẹp: hiện mỗi dòng thành một thẻ thay cho bảng phải kéo ngang */
  card?: (row: T) => ReactNode;
}) {
  const [q, setQ] = useState('');
  const [sorting, setSorting] = useState<SortingState>(initialSort ?? []);
  const rows = useMemo(() => {
    if (!q.trim() || !searchText) return data;
    const needles = slugify(q).split('-').filter(Boolean);
    return data.filter((r) => {
      const hay = slugify(searchText(r));
      return needles.every((n) => hay.includes(n));
    });
  }, [data, q, searchText]);
  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
    autoResetPageIndex: true,
  });
  const { pageIndex } = table.getState().pagination;
  const pages = table.getPageCount();
  return (
    <div className="office-panel">
      {(searchText || toolbar) && (
        <div className="flex flex-wrap items-center gap-2.5 px-4 pb-2 pt-4 sm:px-5">
          {searchText && (
            <label className="relative min-w-[200px] flex-1 sm:max-w-[380px]">
              <span className="sr-only">{searchPlaceholder}</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} className="h-11 w-full rounded-[12px] border border-line-strong bg-white pl-10 pr-3 text-[14.5px] focus:border-teal focus:outline-none" />
            </label>
          )}
          {toolbar}
        </div>
      )}
      {card && (
        <ul className="divide-y divide-line border-t border-line md:hidden">
          {table.getRowModel().rows.length === 0 && <li className="px-4 py-12 text-center text-muted">{q ? `Không có kết quả cho “${q}”` : empty}</li>}
          {table.getRowModel().rows.map((r) => (
            <li key={r.id} className="p-4">
              {card(r.original)}
            </li>
          ))}
        </ul>
      )}
      <div className={cn('overflow-x-auto', card && 'max-md:hidden')}>
        <table className="office-table">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => {
                  const sortable = h.column.getCanSort();
                  const dir = h.column.getIsSorted();
                  return (
                    <th key={h.id} scope="col" aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}>
                      {h.isPlaceholder ? null : sortable ? (
                        <button type="button" onClick={h.column.getToggleSortingHandler()} className="inline-flex items-center gap-1 hover:text-navy">
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {dir === 'asc' ? <ArrowUp className="size-3.5" /> : dir === 'desc' ? <ArrowDown className="size-3.5" /> : <ArrowUpDown className="size-3.5 opacity-40" />}
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="text-center text-muted">
                  {q ? `Không có kết quả cho “${q}”` : empty}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((r) => (
                <tr
                  key={r.id}
                  onClick={onRowClick ? () => onRowClick(r.original) : undefined}
                  className={cn(onRowClick && 'cursor-pointer hover:bg-mist/60')}
                >
                  {r.getVisibleCells().map((c) => (
                    <td key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[14px] text-muted sm:px-5">
        <span>{rows.length} dòng</span>
        {pages > 1 && (
          <div className="flex items-center gap-1">
            <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-admin disabled:opacity-40" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Trang trước">
              <ChevronLeft className="size-4" />
            </button>
            <span className="px-1 tabular">
              {pageIndex + 1}/{pages}
            </span>
            <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-admin disabled:opacity-40" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Trang sau">
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================== XÁC NHẬN ============================== */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Xác nhận',
  tone = 'primary',
  reason,
  onConfirm,
  pending,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  tone?: 'primary' | 'danger';
  /** Bật ô nhập lý do; required = bắt buộc */
  reason?: { label: string; required?: boolean; placeholder?: string };
  onConfirm: (reason: string) => void | Promise<void>;
  pending?: boolean;
}) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setText('');
          setErr('');
        }
        onOpenChange(v);
      }}
      size="sm"
      title={title}
      description={description}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ bỏ
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={pending}
            disabled={pending}
            onClick={async () => {
              if (reason?.required && !text.trim()) return setErr('Vui lòng nhập lý do');
              await onConfirm(text.trim());
              setText('');
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      {reason && (
        <Field label={reason.label} required={reason.required} error={err}>
          {(p) => <Textarea {...p} rows={3} value={text} placeholder={reason.placeholder} onChange={(e) => setText(e.target.value)} />}
        </Field>
      )}
    </Modal>
  );
}

/** Thông báo không đủ quyền */
export function NoAccess() {
  return (
    <div className="grid min-h-[50vh] place-items-center text-center">
      <div>
        <h1 className="office-title">Bạn không có quyền truy cập mục này</h1>
        <p className="mt-2 text-[15px] text-muted">Liên hệ quản trị viên nếu bạn cần được cấp quyền.</p>
      </div>
    </div>
  );
}

/** Chặn trang theo quyền – dịch vụ vẫn kiểm tra lại quyền ở tầng nghiệp vụ */
export function RequirePerm({ perm, children }: { perm: PermissionCode; children: ReactNode }) {
  const ok = useAuthStore((s) => (s.user ? roleHasPermission(s.user.role, perm) : false));
  return ok ? <>{children}</> : <NoAccess />;
}

/** Đường dẫn không tồn tại trong khu quản trị / đối tác */
export function BackofficeNotFound() {
  return (
    <div className="grid min-h-[50vh] place-items-center text-center">
      <div>
        <h1 className="office-title">Không tìm thấy mục này</h1>
        <p className="mt-2 text-[15px] text-muted">Đường dẫn có thể đã thay đổi. Chọn một mục khác trong menu.</p>
      </div>
    </div>
  );
}
