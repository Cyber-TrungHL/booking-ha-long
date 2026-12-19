import { Link } from 'react-router-dom';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { useCms, useSettings } from '@/hooks/useData';

const COLS: { title: string; links: { to: string; label: string }[] }[] = [
  {
    title: 'Dịch vụ',
    links: [
      { to: '/khach-san', label: 'Khách sạn & resort' },
      { to: '/villa', label: 'Villa & homestay' },
      { to: '/du-thuyen', label: 'Du thuyền' },
      { to: '/tour', label: 'Tour & vé tham quan' },
      { to: '/combo', label: 'Combo du lịch' },
      { to: '/xe-dua-don', label: 'Xe đưa đón' },
    ],
  },
  {
    title: 'Hỗ trợ khách hàng',
    links: [
      { to: '/tra-cuu-don-hang', label: 'Tra cứu đơn hàng' },
      { to: '/ho-tro', label: 'Trung tâm hỗ trợ' },
      { to: '/chinh-sach/huy-doi', label: 'Chính sách huỷ & đổi' },
      { to: '/chinh-sach/thanh-toan', label: 'Hướng dẫn thanh toán' },
      { to: '/lien-he', label: 'Liên hệ' },
    ],
  },
  {
    title: 'Về chúng tôi',
    links: [
      { to: '/gioi-thieu', label: 'Giới thiệu' },
      { to: '/cam-nang', label: 'Cẩm nang du lịch' },
      { to: '/khuyen-mai', label: 'Khuyến mãi' },
      { to: '/dang-ky-doi-tac', label: 'Trở thành đối tác' },
      { to: '/ban-quyen-hinh-anh', label: 'Bản quyền hình ảnh' },
    ],
  },
];

export function Footer() {
  const contact = useCms('contact');
  const company = useCms('company');
  const about = useCms('footerAbout');
  const settings = useSettings();
  const bank = settings.bank;
  return (
    <footer className="bg-navy text-white/75" aria-labelledby="footer-heading">
      <h2 id="footer-heading" className="sr-only">
        Thông tin Booking Hạ Long
      </h2>
      <div className="container-wide grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-12 lg:gap-8 lg:py-20">
        <div className="lg:col-span-4">
          <Logo tone="light" />
          <p className="mt-5 max-w-sm text-[14.5px] leading-relaxed">{about}</p>
          <ul className="mt-6 space-y-3 text-[14.5px]">
            <li>
              <a href={`tel:${contact.hotline}`} className="inline-flex items-center gap-3 hover:text-white">
                <Phone className="size-4 text-gold" aria-hidden /> <span className="tabular">{contact.hotlineDisplay}</span>
              </a>
            </li>
            <li>
              <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-3 hover:text-white">
                <Mail className="size-4 text-gold" aria-hidden /> {contact.email}
              </a>
            </li>
            <li className="flex items-start gap-3">
              <MapPin className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden /> {contact.address}
            </li>
            <li>
              <a href={`https://zalo.me/${contact.zalo}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-3 hover:text-white">
                <MessageCircle className="size-4 text-gold" aria-hidden /> Zalo hỗ trợ · {contact.workingHours}
              </a>
            </li>
          </ul>
        </div>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title} className="lg:col-span-2">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.16em] text-white">{c.title}</p>
            <ul className="mt-4 space-y-2.5 text-[14.5px]">
              {c.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="transition-colors hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div className="lg:col-span-2">
          <p className="text-[12.5px] font-semibold uppercase tracking-[0.16em] text-white">Thanh toán</p>
          <ul className="mt-4 space-y-2.5 text-[14.5px]">
            <li>Chuyển khoản ngân hàng{bank.accountNumber ? ` · ${bank.bankName}` : ''}</li>
            {settings.paymentMethods.online && <li>Cổng thanh toán trực tuyến</li>}
            {settings.paymentMethods.pay_later && <li>Thanh toán tại cơ sở (dịch vụ hỗ trợ)</li>}
          </ul>
          <p className="mt-6 text-[12.5px] font-semibold uppercase tracking-[0.16em] text-white">Bảo mật</p>
          <ul className="mt-4 space-y-2.5 text-[14.5px]">
            <li>
              <Link to="/chinh-sach/bao-mat" className="hover:text-white">
                Chính sách bảo mật
              </Link>
            </li>
            <li>
              <Link to="/chinh-sach/dieu-khoan" className="hover:text-white">
                Điều khoản sử dụng
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-wide flex flex-col gap-2 py-6 text-[13px] text-white/60 md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {company.legalName}
            {company.taxCode ? ` · MST ${company.taxCode}` : ''}
          </p>
          <p>Ảnh: Wikimedia Commons, theo giấy phép ghi tại trang Bản quyền hình ảnh.</p>
        </div>
      </div>
    </footer>
  );
}
