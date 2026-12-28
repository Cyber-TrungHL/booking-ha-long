import { Suspense, lazy } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useCms } from '@/hooks/useData';
import { useCatalog } from '@/hooks/useCatalog';
import { Seo, breadcrumbLd } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { ProductCard, type CardItem } from '@/components/product/ProductCard';
import { Breadcrumb, SectionHeading } from '@/components/ui/primitives';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { NotFoundDetail } from '@/features/detail/parts';
import { cn } from '@/utils/format';

const MultiMapView = lazy(() => import('@/features/detail/MapView').then((m) => ({ default: m.MultiMapView })));

function LazyMap({ points }: { points: { lat: number; lng: number; label: string }[] }) {
  return (
    <Suspense fallback={<div className="skeleton size-full" />}>
      <MultiMapView points={points} />
    </Suspense>
  );
}

/* ============================== GIỚI THIỆU ============================== */
export function AboutPage() {
  const about = useCms('about');
  const company = useCms('company');
  return (
    <>
      <Seo title="Giới thiệu Booking Hạ Long" description={about.intro} jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Giới thiệu', path: '/gioi-thieu' }])} />
      <section className="relative isolate overflow-hidden bg-navy">
        <Img src={about.heroImage} alt="" priority sizes="100vw" className="absolute inset-0 -z-10 size-full opacity-45" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-navy via-navy/60 to-navy/30" />
        <div className="container-page pb-14 pt-[96px] sm:pb-20 lg:pt-[112px]">
          <Breadcrumb light items={[{ label: 'Trang chủ', to: '/' }, { label: 'Giới thiệu' }]} />
          <p className="mt-14 text-[12.5px] font-semibold uppercase tracking-[0.16em] text-gold sm:mt-20">Về chúng tôi</p>
          <h1 className="mt-3 max-w-3xl font-serif font-medium text-[36px] leading-[1.12] text-white sm:text-[52px]">{about.title}</h1>
          <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-white/80">{about.intro}</p>
        </div>
      </section>
      <div className="container-page section-y space-y-16 lg:space-y-24">
        {about.story.map((s, i) => (
          <section key={s.title} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
            <div className={cn('relative aspect-[4/3] overflow-hidden rounded-banner', i % 2 === 1 && 'lg:order-2')}>
              <Img src={s.image} alt="" sizes="(min-width:1024px) 45vw, 100vw" className="absolute inset-0 size-full" />
            </div>
            <div>
              <p className="font-serif font-medium text-[44px] leading-none text-gold">0{i + 1}</p>
              <h2 className="text-h2 mt-3">{s.title}</h2>
              <p className="mt-4 max-w-lg text-[16.5px] leading-relaxed text-muted">{s.text}</p>
            </div>
          </section>
        ))}
      </div>
      <section className="bg-ivory section-y" aria-labelledby="values-title">
        <div className="container-page">
          <SectionHeading title={<span id="values-title">Điều chúng tôi giữ</span>} />
          <ul className="grid gap-6 sm:grid-cols-3">
            {about.values.map((v) => (
              <li key={v.title} className="rounded-card bg-white p-6 ring-1 ring-line">
                <ShieldCheck className="size-6 text-teal" aria-hidden />
                <h3 className="mt-4 text-[19px] font-semibold text-navy">{v.title}</h3>
                <p className="mt-2 text-[15px] text-muted">{v.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section id="du-lieu-mau" className="container-page section-y scroll-mt-28" aria-labelledby="demo-title">
        <div className="grid gap-8 rounded-banner border border-line bg-white p-6 sm:p-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="eyebrow">Minh bạch</p>
            <h2 id="demo-title" className="text-h2 mt-2">
              Về dữ liệu trên trang
            </h2>
          </div>
          <div className="space-y-4 text-[15.5px] leading-relaxed text-ink">
            <p>Đây là bản trình diễn của nền tảng Booking Hạ Long. Tên du thuyền, khách sạn, villa, tour, giá, tồn kho, đánh giá và đơn hàng hiển thị trên trang là <strong>dữ liệu mẫu</strong> để minh hoạ quy trình, không phải sản phẩm đang mở bán.</p>
            <p>Thanh toán trực tuyến ở chế độ <strong>mô phỏng</strong>: không có giao dịch thật nào được thực hiện. Chuyển khoản chỉ hiển thị khi quản trị viên đã cấu hình tài khoản nhận tiền.</p>
            <p>
              Ảnh lấy từ Wikimedia Commons theo giấy phép mở, ghi rõ tác giả tại{' '}
              <Link to="/ban-quyen-hinh-anh" className="font-semibold text-teal underline underline-offset-2">
                trang bản quyền hình ảnh
              </Link>
              . Ảnh có nhãn “Ảnh minh hoạ” không chụp tại chính cơ sở được giới thiệu.
            </p>
            {company.legalName && <p className="text-[14px] text-muted">Đơn vị vận hành: {company.legalName}</p>}
          </div>
        </div>
      </section>
    </>
  );
}

/* ============================== KHU VỰC ============================== */
export function AreaPage() {
  const { slug = '' } = useParams();
  const cat = useCatalog();
  if (!cat.ready) return <PageSkeleton />;
  const area = cat.areas.find((a) => a.slug === slug);
  if (!area) return <NotFoundDetail what="Khu vực" back={{ to: '/', label: 'Về trang chủ' }} />;
  const stays = cat.properties.filter((p) => p.areaId === area.id);
  const groups: { title: string; more: string; items: CardItem[] }[] = [
    { title: 'Khách sạn & resort', more: `/khach-san?khu-vuc=${area.slug}`, items: stays.filter((p) => p.vertical === 'hotel').map((item) => ({ kind: 'stay', item })) },
    { title: 'Villa & homestay', more: `/villa?khu-vuc=${area.slug}`, items: stays.filter((p) => p.vertical === 'villa').map((item) => ({ kind: 'stay', item })) },
    { title: 'Du thuyền khởi hành', more: '/du-thuyen', items: cat.cruises.filter((c) => c.areaId === area.id).map((item) => ({ kind: 'cruise', item })) },
    { title: 'Tour & vé tham quan', more: '/tour', items: cat.activities.filter((a) => a.areaId === area.id).map((item) => ({ kind: 'activity', item })) },
  ];
  const points = [...stays.map((p) => ({ lat: p.location.lat, lng: p.location.lng, label: p.name })), ...cat.cruises.filter((c) => c.areaId === area.id).map((c) => ({ lat: c.location.lat, lng: c.location.lng, label: c.name }))];
  return (
    <>
      <Seo title={`${area.name} – nơi ở, du thuyền, trải nghiệm`} description={area.shortDescription} jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: area.name, path: `/khu-vuc/${area.slug}` }])} />
      <section className="relative isolate overflow-hidden bg-navy">
        <Img src={area.cover.src} alt={area.cover.alt} priority sizes="100vw" className="absolute inset-0 -z-10 size-full opacity-60" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-navy via-navy/40 to-navy/20" />
        <div className="container-page pb-12 pt-8 sm:pb-16 sm:pt-12">
          <Breadcrumb light items={[{ label: 'Trang chủ', to: '/' }, { label: 'Khu vực' }, { label: area.name }]} />
          <h1 className="mt-24 font-serif font-medium text-[40px] leading-tight text-white sm:mt-36 sm:text-[56px]">{area.name}</h1>
          <p className="mt-3 max-w-2xl text-[17px] text-white/85">{area.shortDescription}</p>
        </div>
      </section>
      <div className="container-page pb-20 pt-10">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <p className="text-[16.5px] leading-relaxed">{area.description}</p>
            {area.highlights.length > 0 && (
              <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                {area.highlights.map((h) => (
                  <li key={h} className="flex gap-2 text-[15px]">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-gold" aria-hidden />
                    {h}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="h-[300px] overflow-hidden rounded-card border border-line">
            <LazyMap points={points.length ? points : [{ lat: area.location.lat, lng: area.location.lng, label: area.name }]} />
          </div>
        </div>
        {groups
          .filter((g) => g.items.length)
          .map((g) => (
            <section key={g.title} className="mt-14">
              <div className="flex items-end justify-between gap-4">
                <h2 className="text-h3">{g.title}</h2>
                <Link to={g.more} className="shrink-0 text-[14.5px] font-semibold text-teal hover:underline">
                  Xem tất cả
                </Link>
              </div>
              <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                {g.items.slice(0, 4).map((r) => (
                  <li key={r.item.id}>
                    <ProductCard data={r} cat={cat} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </div>
    </>
  );
}

/** /khu-vuc không có trang danh sách riêng – đưa về mục khu vực trên trang chủ */
export function AreaIndexRedirect() {
  return <Navigate to="/#khu-vuc" replace />;
}
