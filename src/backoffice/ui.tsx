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
import { Button } from '@/components/ui/button';
import { Drawer, Modal } from '@/components/ui/overlay';
import { Field, Textarea } from '@/components/ui/form';
import { useAuthStore } from '@/stores/authStore';
import { ROLE_LABEL, roleHasPermission } from '@/constants/labels';
import type { PermissionCode } from '@/types/models';
import { slugify, cn } from '@/utils/format';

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
    <nav aria-label="Điều hướng quản trị" className="space-y-6">
      {groups.map((g, i) => (
        <div key={g.title ?? i}>
          {g.title && <p className="mb-1.5 px-3 text-[11.5px] font-semibold uppercase tracking-[0.12em] text-subtle">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => (
              <li key={it.to}>
                <NavLink
                  to={it.to}
                  end={it.end}
                  onClick={onNavigate}
                  className={({ isActive }) => cn('flex min-h-10 items-center gap-3 rounded-[10px] px-3 text-[14px] font-medium transition-colors', isActive ? 'bg-mist text-teal' : 'text-ink hover:bg-admin')}
                >
                  <it.icon className="size-[18px] shrink-0" aria-hidden />
                  <span className="flex-1 truncate">{it.label}</span>
                  {!!it.badge && <span className="grid min-w-5 place-items-center rounded-full bg-promo px-1.5 text-[11px] font-semibold leading-5 text-white">{it.badge > 99 ? '99+' : it.badge}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function BackofficeShell({ area, groups, notificationsTo, unread = 0, banner }: { area: string; groups: NavGroup[]; notificationsTo: string; unread?: number; banner?: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const current = groups.flatMap((g) => g.items).filter((it) => (it.end ? loc.pathname === it.to : loc.pathname.startsWith(it.to))).sort((a, b) => b.to.length - a.to.length)[0];
  return (
    <div className="min-h-dvh bg-admin">
      <a href="#bo-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-button focus:bg-white focus:px-4 focus:py-2">
        Bỏ qua điều hướng
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[256px] flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-5">
          <Link to="/" aria-label="Về trang khách">
            <Logo />
          </Link>
        </div>
        <p className="px-5 pt-4 text-[12px] font-semibold uppercase tracking-[0.14em] text-gold-700">{area}</p>
        <div className="flex-1 overflow-y-auto px-3 pb-6 pt-3">
          <SideNav groups={groups} />
        </div>
      </aside>
      <Drawer open={open} onOpenChange={setOpen} side="left" title={area}>
        <SideNav groups={groups} onNavigate={() => setOpen(false)} />
      </Drawer>
      <div className="lg:pl-[256px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-line bg-white/95 px-3 backdrop-blur sm:px-6">
          <button type="button" className="grid size-11 place-items-center rounded-full hover:bg-admin lg:hidden" aria-label="Mở menu" onClick={() => setOpen(true)}>
            <Menu className="size-5" />
          </button>
          <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-navy">{current?.label ?? area}</p>
          <Link to="/" target="_blank" className="hidden h-10 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-medium text-muted hover:bg-admin hover:text-navy sm:inline-flex">
            Xem website <ExternalLink className="size-3.5" aria-hidden />
          </Link>
          <Link to={notificationsTo} className="relative grid size-11 place-items-center rounded-full hover:bg-admin" aria-label={`Thông báo${unread ? ` (${unread} chưa đọc)` : ''}`}>
            <Bell className="size-5" />
            {unread > 0 && <span className="absolute right-2 top-2 size-2.5 rounded-full border-2 border-white bg-promo" />}
          </Link>
          <div className="hidden items-center gap-3 border-l border-line pl-3 sm:flex">
            <span className="grid size-9 place-items-center rounded-full bg-navy text-[13px] font-semibold text-white" aria-hidden>
              {user?.fullName.trim().split(/\s+/).pop()?.[0]?.toUpperCase()}
            </span>
            <span className="leading-tight">
              <span className="block max-w-[160px] truncate text-[13.5px] font-semibold text-navy">{user?.fullName}</span>
              <span className="block text-[12px] text-muted">{user ? ROLE_LABEL[user.role] : ''}</span>
            </span>
          </div>
          <button type="button" onClick={logout} className="grid size-11 place-items-center rounded-full text-muted hover:bg-admin hover:text-navy" aria-label="Đăng xuất">
            <LogOut className="size-5" />
          </button>
        </header>
        {banner}
        <main id="bo-main" className="mx-auto w-full max-w-[1440px] px-3 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

/* ============================== KHỐI TRANG ============================== */
export function PageHeader({ title, description, actions, back }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="mb-2 inline-flex items-center gap-1 text-[13.5px] font-medium text-muted hover:text-teal">
            <ChevronLeft className="size-4" aria-hidden />
            {back.label}
          </Link>
        )}
        <h1 className="text-[24px] font-semibold leading-tight text-navy sm:text-[26px]">{title}</h1>
        {description && <p className="mt-1 text-[14.5px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, actions, children, className, padded = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; padded?: boolean }) {
  return (
    <section className={cn('rounded-card border border-line bg-white', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          {title && <h2 className="text-[16px] font-semibold text-navy">{title}</h2>}
          {actions}
        </div>
      )}
      <div className={padded ? 'p-4 sm:p-5' : ''}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, hint, icon: Icon, to, tone = 'teal' }: { label: string; value: ReactNode; hint?: ReactNode; icon: LucideIcon; to?: string; tone?: 'teal' | 'gold' | 'warning' | 'danger' | 'info' }) {
  const tones = { teal: 'bg-mist text-teal', gold: 'bg-[#f6efe2] text-gold-700', warning: 'bg-warning-50 text-warning', danger: 'bg-danger-50 text-danger', info: 'bg-info-50 text-info' };
  const body = (
    <>
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-[10px]', tones[tone])}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] text-muted">{label}</span>
        <span className="mt-0.5 block truncate text-[22px] font-semibold leading-tight text-navy tabular">{value}</span>
        {hint && <span className="mt-0.5 block text-[12.5px] text-muted">{hint}</span>}
      </span>
    </>
  );
  const cls = 'flex items-start gap-3 rounded-card border border-line bg-white p-4 sm:p-5';
  return to ? (
    <Link to={to} className={cn(cls, 'transition hover:border-line-strong hover:shadow-soft')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function KeyValues({ rows, className }: { rows: { label: ReactNode; value: ReactNode }[]; className?: string }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-3 text-[14px] sm:grid-cols-2', className)}>
      {rows.map((r, i) => (
        <div key={i} className="min-w-0">
          <dt className="text-[12.5px] text-muted">{r.label}</dt>
          <dd className="mt-0.5 break-words font-medium text-ink">{r.value || '—'}</dd>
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
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="h-10 rounded-input border border-line bg-white pl-3 pr-8 text-[14px] text-ink focus:border-teal focus:outline-none">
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
    <div className="rounded-card border border-line bg-white">
      {(searchText || toolbar) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          {searchText && (
            <label className="relative min-w-[200px] flex-1 sm:max-w-[320px]">
              <span className="sr-only">{searchPlaceholder}</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} className="h-10 w-full rounded-input border border-line bg-white pl-9 pr-3 text-[14px] focus:border-teal focus:outline-none" />
            </label>
          )}
          {toolbar}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[14px]">
          <thead className="bg-admin/70 text-[12.5px] uppercase tracking-wide text-muted">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => {
                  const sortable = h.column.getCanSort();
                  const dir = h.column.getIsSorted();
                  return (
                    <th key={h.id} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold" aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}>
                      {h.isPlaceholder ? null : sortable ? (
                        <button type="button" onClick={h.column.getToggleSortingHandler()} className="inline-flex items-center gap-1 uppercase hover:text-navy">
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
                <td colSpan={columns.length} className="px-4 py-12 text-center text-muted">
                  {q ? `Không có kết quả cho “${q}”` : empty}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((r) => (
                <tr
                  key={r.id}
                  onClick={onRowClick ? () => onRowClick(r.original) : undefined}
                  className={cn('border-t border-line align-top', onRowClick && 'cursor-pointer hover:bg-admin/60')}
                >
                  {r.getVisibleCells().map((c) => (
                    <td key={c.id} className="px-4 py-3">
                      {flexRender(c.column.columnDef.cell, c.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[13px] text-muted">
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
        <p className="text-[18px] font-semibold text-navy">Bạn không có quyền truy cập mục này</p>
        <p className="mt-1 text-[14.5px] text-muted">Liên hệ quản trị viên nếu bạn cần được cấp quyền.</p>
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
        <p className="text-[18px] font-semibold text-navy">Không tìm thấy mục này</p>
        <p className="mt-1 text-[14.5px] text-muted">Đường dẫn có thể đã thay đổi. Chọn một mục ở thanh bên trái.</p>
      </div>
    </div>
  );
}
