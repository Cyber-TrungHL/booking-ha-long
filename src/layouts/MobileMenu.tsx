import { Link, NavLink, useLocation } from 'react-router-dom';
import * as A from '@radix-ui/react-accordion';
import { ChevronDown, Compass, Heart, MessageCircle, Phone, ReceiptText, Search, UserRound } from 'lucide-react';
import { Drawer } from '@/components/ui/overlay';
import { Logo } from '@/components/brand/Logo';
import type { NavItem } from '@/constants/navigation';
import { useCms } from '@/hooks/useData';
import { useAuthStore } from '@/stores/authStore';
import { cn } from '@/utils/format';

export function MobileMenu({ open, onOpenChange, items }: { open: boolean; onOpenChange: (v: boolean) => void; items: NavItem[] }) {
  const contact = useCms('contact');
  const user = useAuthStore((s) => s.user);
  return (
    <Drawer open={open} onOpenChange={onOpenChange} title={<Logo />} side="right" width="max-w-[420px]">
      <A.Root type="single" collapsible className="px-5 py-2">
        {items.map((it) =>
          it.columns.length ? (
            <A.Item key={it.key} value={it.key} className="border-b border-line">
              <A.Header>
                <A.Trigger className="group flex w-full items-center justify-between py-4 text-left text-[17px] font-medium text-navy">
                  {it.label}
                  <ChevronDown className="size-5 text-muted transition-transform group-data-[state=open]:rotate-180" />
                </A.Trigger>
              </A.Header>
              <A.Content className="pb-4">
                <Link to={it.to} className="mb-2 block text-[14.5px] font-semibold text-teal">
                  Xem tất cả {it.label.toLowerCase()}
                </Link>
                {it.columns.map((c) => (
                  <div key={c.title} className="mt-3">
                    <p className="mb-1 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-subtle">{c.title}</p>
                    <div className="flex flex-wrap gap-2">
                      {c.links.map((l) => (
                        <Link key={l.to} to={l.to} className="rounded-full border border-line px-3.5 py-2 text-[14px] text-ink">
                          {l.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </A.Content>
            </A.Item>
          ) : (
            <Link key={it.key} to={it.to} className="block border-b border-line py-4 text-[17px] font-medium text-navy">
              {it.label}
            </Link>
          ),
        )}
      </A.Root>
      <div className="space-y-1 px-5 py-4 text-[15px]">
        {[
          { to: '/xe-dua-don', label: 'Xe đưa đón' },
          { to: '/khuyen-mai', label: 'Khuyến mãi' },
          { to: '/tra-cuu-don-hang', label: 'Tra cứu đơn hàng' },
          { to: '/ho-tro', label: 'Trung tâm hỗ trợ' },
          { to: '/gioi-thieu', label: 'Về Booking Hạ Long' },
          { to: '/lien-he', label: 'Liên hệ' },
          ...(user ? [] : [{ to: '/dang-nhap', label: 'Đăng nhập / Đăng ký' }]),
        ].map((l) => (
          <Link key={l.to} to={l.to} className="block py-2 text-ink">
            {l.label}
          </Link>
        ))}
      </div>
      <div className="m-5 rounded-card bg-ivory p-4">
        <p className="text-[13px] text-muted">Cần hỗ trợ đặt dịch vụ? {contact.workingHours}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={`tel:${contact.hotline}`} className="flex h-11 items-center justify-center gap-2 rounded-button bg-teal text-[14px] font-semibold text-white">
            <Phone className="size-4" /> Gọi hotline
          </a>
          <a href={`https://zalo.me/${contact.zalo}`} target="_blank" rel="noreferrer" className="flex h-11 items-center justify-center gap-2 rounded-button border border-teal text-[14px] font-semibold text-teal">
            <MessageCircle className="size-4" /> Zalo
          </a>
        </div>
      </div>
    </Drawer>
  );
}

/** Thanh điều hướng dưới màn hình (mobile). */
export function BottomNav() {
  const loc = useLocation();
  const user = useAuthStore((s) => s.user);
  const items = [
    { to: '/', label: 'Khám phá', icon: Compass, end: true },
    { to: '/tim-kiem', label: 'Tìm kiếm', icon: Search },
    { to: '/yeu-thich', label: 'Yêu thích', icon: Heart },
    { to: user ? '/tai-khoan/don-hang' : '/tra-cuu-don-hang', label: 'Đơn hàng', icon: ReceiptText },
    { to: user ? '/tai-khoan' : '/dang-nhap', label: 'Tài khoản', icon: UserRound, end: true },
  ];
  // Trang có CTA sticky riêng (chi tiết sản phẩm, checkout) thì ẩn thanh này để không che nhau
  const hidden = /^\/(khach-san|villa|du-thuyen|tour|combo)\/[^/]+$|^\/(dat-dich-vu|thanh-toan)/.test(loc.pathname);
  if (hidden) return null;
  return (
    <nav aria-label="Điều hướng nhanh" className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur lg:hidden">
      <ul className="grid grid-cols-5">
        {items.map(({ to, label, icon: I, end }) => (
          <li key={label}>
            <NavLink to={to} end={end} className={({ isActive }) => cn('flex h-[58px] flex-col items-center justify-center gap-1 text-[11px] font-medium', isActive ? 'text-teal' : 'text-muted')}>
              <I className="size-[22px]" strokeWidth={1.7} />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
