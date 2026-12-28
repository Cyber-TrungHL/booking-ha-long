import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink as RouterNavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Heart, LogOut, Menu, Phone, Search, UserRound } from 'lucide-react';
import * as DM from '@radix-ui/react-dropdown-menu';
import { Logo } from '@/components/brand/Logo';
import { Img } from '@/components/media/Img';
import { useCatalog } from '@/hooks/useCatalog';
import { useCms, useFavorites, useLive, usePastHero } from '@/hooks/useData';
import { buildNavigation, type NavItem } from '@/constants/navigation';
import { POST_CATEGORY_LABEL } from '@/constants/labels';
import { useAuthStore } from '@/stores/authStore';
import { db } from '@/database/db';
import { cn } from '@/utils/format';
import { MobileMenu } from './MobileMenu';

export function useNavItems(): NavItem[] {
  const catalog = useCatalog();
  const posts = useLive(() => db.posts.where('status').equals('published').toArray(), []);
  return useMemo(
    () =>
      buildNavigation(
        catalog,
        (Object.keys(POST_CATEGORY_LABEL) as (keyof typeof POST_CATEGORY_LABEL)[]).map((k) => ({ key: k, label: POST_CATEGORY_LABEL[k], count: (posts ?? []).filter((p) => p.category === k).length })),
      ),
    [catalog, posts],
  );
}

export function Header({ overlay }: { overlay: boolean }) {
  const items = useNavItems();
  const contact = useCms('contact');
  const favs = useFavorites();
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const loc = useLocation();
  // Trang chủ giữ thanh trong suốt suốt đoạn mở đầu; trang khác đổi nền ngay khi cuộn, kẻo chữ và khung trắng trôi dưới chữ trắng của thanh
  const scrolled = usePastHero(40, loc.pathname !== '/');
  const transparent = overlay && !scrolled;

  useEffect(() => {
    setOpen(null);
    setMobile(false);
  }, [loc.pathname, loc.search]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const enter = (k: string) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(k), 90);
  };
  const leave = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(null), 160);
  };
  const active = items.find((i) => i.key === open);
  const light = transparent && !open;

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,color] duration-300',
          light ? 'bg-transparent text-white' : 'bg-white text-navy',
          !light && (scrolled || !overlay) && 'shadow-header',
          !overlay && !scrolled && 'shadow-[0_1px_0_var(--color-line)]',
        )}
        onMouseLeave={leave}
      >
        {light && <div className="pointer-events-none absolute inset-0 -bottom-10 bg-gradient-to-b from-navy/55 to-transparent" aria-hidden />}
        <div className="container-wide relative flex h-[68px] items-center gap-6 lg:h-[80px]">
          <Link to="/" aria-label="Booking Hạ Long – Trang chủ" className="shrink-0">
            <Logo tone={light ? 'light' : 'brand'} />
          </Link>

          <nav aria-label="Điều hướng chính" className="mx-auto hidden h-full items-stretch lg:flex">
            {items.map((it) => (
              <div key={it.key} className="flex items-stretch" onMouseEnter={() => (it.columns.length ? enter(it.key) : setOpen(null))}>
                <RouterNavLink
                  to={it.to}
                  className={({ isActive }) =>
                    cn(
                      'relative flex items-center gap-1 px-3.5 text-[14.5px] font-medium transition-colors xl:px-4',
                      light ? 'text-white/90 hover:text-white' : 'text-navy hover:text-teal',
                      (isActive || open === it.key) && !light && 'text-teal',
                      'after:absolute after:inset-x-3.5 after:bottom-[22px] after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-200',
                      (isActive || open === it.key) && 'after:scale-x-100',
                    )
                  }
                  aria-haspopup={it.columns.length ? 'true' : undefined}
                  aria-expanded={it.columns.length ? open === it.key : undefined}
                  onFocus={() => it.columns.length && setOpen(it.key)}
                >
                  {it.label}
                  {it.columns.length > 0 && <ChevronDown className={cn('size-3.5 opacity-60 transition-transform', open === it.key && 'rotate-180')} aria-hidden />}
                </RouterNavLink>
              </div>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            <a href={`tel:${contact.hotline}`} className={cn('mr-2 hidden items-center gap-2 text-[14px] font-semibold xl:flex', light ? 'text-white' : 'text-navy')}>
              <span className={cn('grid size-8 place-items-center rounded-full', light ? 'bg-white/15' : 'bg-mist text-teal')}>
                <Phone className="size-4" />
              </span>
              <span className="tabular">{contact.hotlineDisplay}</span>
            </a>
            <Link to="/tim-kiem" className={cn('grid size-10 place-items-center rounded-full transition-colors lg:hidden', light ? 'hover:bg-white/15' : 'hover:bg-mist')} aria-label="Tìm kiếm">
              <Search className="size-5" />
            </Link>
            <Link to="/yeu-thich" className={cn('relative grid size-10 place-items-center rounded-full transition-colors', light ? 'hover:bg-white/15' : 'hover:bg-mist')} aria-label={`Yêu thích (${favs.ids.size})`}>
              <Heart className="size-5" />
              {favs.ids.size > 0 && <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-promo px-1 text-[10px] font-bold leading-4 text-white">{favs.ids.size}</span>}
            </Link>
            <AccountMenu light={light} />
            <button className={cn('grid size-10 place-items-center rounded-full lg:hidden', light ? 'hover:bg-white/15' : 'hover:bg-mist')} onClick={() => setMobile(true)} aria-label="Mở menu">
              <Menu className="size-6" />
            </button>
          </div>
        </div>

        {/* MEGA MENU */}
        {active && active.columns.length > 0 && (
          <div className="absolute inset-x-0 top-full hidden border-t border-line bg-white shadow-[0_24px_40px_-20px_rgb(17_45_56/0.25)] animate-fade-in lg:block" onMouseEnter={() => enter(active.key)} onMouseLeave={leave}>
            <div className="container-wide grid grid-cols-12 gap-8 py-9">
              <div className={cn('grid gap-8', active.feature ? 'col-span-8' : 'col-span-12', active.columns.length >= 3 ? 'grid-cols-3' : 'grid-cols-2')}>
                {active.columns.map((c) => (
                  <div key={c.title}>
                    <p className="mb-3 text-[15px] font-semibold text-muted">{c.title}</p>
                    <ul className="space-y-0.5">
                      {c.links.map((l) => (
                        <li key={l.to}>
                          <Link to={l.to} className="group flex items-center justify-between rounded-lg py-2 pr-2 text-[15px] text-navy hover:text-teal">
                            <span>{l.label}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              {active.feature && (
                <Link to={active.feature.to} className="group relative col-span-4 block overflow-hidden rounded-card">
                  <Img src={active.feature.image} alt={active.feature.title} sizes="400px" className="aspect-[16/10] w-full img-zoom" />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-navy/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                    <p className="font-serif text-[22px] leading-tight">{active.feature.title}</p>
                    <p className="mt-1 text-[13.5px] text-white/80">{active.feature.text}</p>
                    <span className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-gold">
                      {active.feature.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              )}
            </div>
          </div>
        )}
      </header>
      <MobileMenu open={mobile} onOpenChange={setMobile} items={items} />
    </>
  );
}

function AccountMenu({ light }: { light: boolean }) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const btn = cn('grid size-10 place-items-center rounded-full transition-colors', light ? 'hover:bg-white/15' : 'hover:bg-mist');
  if (!user)
    return (
      <Link to="/dang-nhap" className={cn(btn, 'lg:flex lg:w-auto lg:gap-2 lg:px-3 lg:text-[14px] lg:font-medium')} aria-label="Đăng nhập">
        <UserRound className="size-5" />
        <span className="hidden lg:inline">Đăng nhập</span>
      </Link>
    );
  const area = user.role === 'admin' || user.role === 'staff' ? { to: '/quan-tri', label: 'Trang quản trị' } : user.role === 'partner' ? { to: '/doi-tac', label: 'Kênh đối tác' } : null;
  return (
    <DM.Root>
      <DM.Trigger className={cn(btn, 'hidden sm:grid')} aria-label="Tài khoản">
        <span className={cn('grid size-8 place-items-center rounded-full text-[13px] font-semibold', light ? 'bg-white/20' : 'bg-navy text-white')}>{user.fullName.trim().split(/\s+/).pop()?.[0]}</span>
      </DM.Trigger>
      <DM.Portal>
        <DM.Content align="end" sideOffset={10} className="z-[70] w-60 rounded-[14px] border border-line bg-white p-1.5 shadow-float animate-pop">
          <div className="px-3 py-2.5">
            <p className="truncate text-[14px] font-semibold text-navy">{user.fullName}</p>
            <p className="truncate text-[12.5px] text-muted">{user.email}</p>
          </div>
          <DM.Separator className="my-1 h-px bg-line" />
          {[
            { to: '/tai-khoan', label: 'Tổng quan' },
            { to: '/tai-khoan/don-hang', label: 'Đơn đặt dịch vụ' },
            { to: '/yeu-thich', label: 'Yêu thích' },
            { to: '/tai-khoan/ho-so', label: 'Thông tin cá nhân' },
            ...(area ? [area] : []),
          ].map((l) => (
            <DM.Item key={l.to} onSelect={() => navigate(l.to)} className="cursor-pointer rounded-lg px-3 py-2 text-[14px] text-ink outline-none data-[highlighted]:bg-mist data-[highlighted]:text-teal">
              {l.label}
            </DM.Item>
          ))}
          <DM.Separator className="my-1 h-px bg-line" />
          <DM.Item
            onSelect={() => {
              logout();
              navigate('/');
            }}
            className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-[14px] text-muted outline-none data-[highlighted]:bg-mist data-[highlighted]:text-navy"
          >
            <LogOut className="size-4" /> Đăng xuất
          </DM.Item>
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}
