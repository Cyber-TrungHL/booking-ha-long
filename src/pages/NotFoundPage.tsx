import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import '@/styles/info.css';
import { Seo } from '@/components/seo/Seo';
import { Button } from '@/components/ui/button';
import { PageHero } from '@/features/scene/PageHero';

const SUGGEST = [
  { to: '/du-thuyen', label: 'Du thuyền trên vịnh' },
  { to: '/khach-san', label: 'Khách sạn & resort' },
  { to: '/tour', label: 'Tour & vé tham quan' },
  { to: '/tra-cuu-don-hang', label: 'Tra cứu đơn hàng' },
];

export default function NotFoundPage() {
  return (
    <>
      <Seo title="Không tìm thấy trang" noindex />
      <PageHero
        className="lost-hero"
        photo="cruise-mist"
        title="Trang bạn tìm đã trôi ra giữa vịnh"
        intro="Lỗi 404: đường dẫn có thể đã thay đổi hoặc dịch vụ không còn mở bán. Bạn có thể quay lại trang chủ hoặc chọn một gợi ý bên dưới."
      >
        <Button asChild size="lg" variant="light" className="mt-7">
          <Link to="/">Về trang chủ</Link>
        </Button>
        <ul className="mt-8 grid gap-x-8 border-t border-white/25 pt-3 sm:grid-cols-2">
          {SUGGEST.map((s) => (
            <li key={s.to}>
              <Link to={s.to} className="group flex min-h-12 items-center justify-between text-[17px] font-semibold text-white hover:underline">
                {s.label} <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </PageHero>
    </>
  );
}
