import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Button } from '@/components/ui/button';

const SUGGEST = [
  { to: '/du-thuyen', label: 'Du thuyền trên vịnh' },
  { to: '/khach-san', label: 'Khách sạn & resort' },
  { to: '/tour', label: 'Tour & vé tham quan' },
  { to: '/tra-cuu-don-hang', label: 'Tra cứu đơn hàng' },
];

export default function NotFoundPage() {
  return (
    <section className="container-page grid items-center gap-10 py-14 lg:grid-cols-2 lg:py-24">
      <Seo title="Không tìm thấy trang" noindex />
      <div>
        <p className="eyebrow">Lỗi 404</p>
        <h1 className="text-h1 mt-3">Trang bạn tìm đã trôi ra giữa vịnh</h1>
        <p className="mt-4 max-w-md text-[15.5px] leading-relaxed text-muted">Đường dẫn có thể đã thay đổi hoặc dịch vụ không còn mở bán. Bạn có thể quay lại trang chủ hoặc chọn một gợi ý bên dưới.</p>
        <div className="mt-7">
          <Button asChild size="lg">
            <Link to="/">Về trang chủ</Link>
          </Button>
        </div>
        <ul className="mt-8 grid gap-2 sm:grid-cols-2">
          {SUGGEST.map((s) => (
            <li key={s.to}>
              <Link to={s.to} className="flex items-center justify-between rounded-button border border-line bg-white px-4 py-3 text-[15px] font-medium text-navy hover:border-teal hover:text-teal">
                {s.label} <ArrowRight className="size-4" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-banner">
        <Img src="cruise-mist" alt="Thuyền buồm trong sương trên vịnh Hạ Long" sizes="(min-width:1024px) 45vw, 100vw" className="absolute inset-0 size-full" />
      </div>
    </section>
  );
}
