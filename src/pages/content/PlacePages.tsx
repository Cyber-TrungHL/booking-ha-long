import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useCms, useMediaQuery } from '@/hooks/useData';
import { useCatalog, type CatalogIndex } from '@/hooks/useCatalog';
import { Seo, breadcrumbLd } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import type { CardItem } from '@/components/product/ProductCard';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { NotFoundDetail } from '@/features/detail/parts';
import { Heading } from '@/features/home/parts';
import { ProductShelf } from '@/features/place/ProductShelf';
import { Split } from '@/features/place/Split';
import { StreetMapButton } from '@/features/place/StreetMap';
import { BAY_SOURCE, BayCanvas } from '@/features/scene/BayCanvas';
import { bayPoint } from '@/features/scene/bayGeo';
import { PageHero } from '@/features/scene/PageHero';
import type { BayPoint } from '@/features/scene/stage';
import type { Area } from '@/types/models';
import '@/styles/place.css';

/* ============================== GIỚI THIỆU ============================== */
export function AboutPage() {
  const about = useCms('about');
  const company = useCms('company');
  return (
    <>
      <Seo title="Giới thiệu Booking Hạ Long" description={about.intro} jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Giới thiệu', path: '/gioi-thieu' }])} />
      <PageHero photo={about.heroImage} size="tall" crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Giới thiệu' }]} title={about.title} intro={about.intro} />
      <div className="space-y-16 pb-16 pt-12 lg:space-y-28 lg:py-28">
        {about.story.map((s, i) => (
          <Split key={s.title} photo={s.image} alt="" side={i % 2 ? 'left' : 'right'} depth={i === 0} labelledBy={`story-${i}`}>
            <h2 id={`story-${i}`} className="text-h1">
              {s.title}
            </h2>
            <p className="mt-4 text-[17px] leading-relaxed text-ink/85 lg:mt-6 lg:text-[18px]">{s.text}</p>
          </Split>
        ))}
      </div>
      <section className="bg-ivory section-y" aria-labelledby="values-title">
        <div className="container-wide">
          <Heading id="values-title" title="Điều chúng tôi giữ" />
          <ul className="mt-8 grid gap-x-14 gap-y-9 sm:grid-cols-3 lg:mt-12">
            {about.values.map((v) => (
              <li key={v.title}>
                <h3 className="font-serif text-[24px] font-medium lg:text-[28px]">{v.title}</h3>
                <p className="mt-2 max-w-[24em] text-[17px] leading-relaxed text-ink/85">{v.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section id="du-lieu-mau" className="section-y" aria-labelledby="demo-title">
        <div className="container-wide grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <h2 id="demo-title" className="text-h1">
            Về dữ liệu trên trang
          </h2>
          <div className="max-w-[44em] space-y-5 text-[17px] leading-relaxed text-ink">
            <p>Đây là bản trình diễn của nền tảng Booking Hạ Long. Tên du thuyền, khách sạn, villa, tour, giá, tồn kho, đánh giá và đơn hàng hiển thị trên trang là <strong>dữ liệu mẫu</strong> để minh hoạ quy trình, không phải sản phẩm đang mở bán.</p>
            <p>Thanh toán trực tuyến ở chế độ <strong>mô phỏng</strong>: không có giao dịch thật nào được thực hiện. Chuyển khoản chỉ hiển thị khi quản trị viên đã cấu hình tài khoản nhận tiền.</p>
            <p>
              Ảnh lấy từ Wikimedia Commons theo giấy phép mở, ghi rõ tác giả tại{' '}
              <Link to="/ban-quyen-hinh-anh" className="font-semibold text-teal underline underline-offset-2">
                trang bản quyền hình ảnh
              </Link>
              . Ảnh có nhãn “Ảnh minh hoạ” không chụp tại chính cơ sở được giới thiệu.
            </p>
            {company.legalName && <p className="text-[15px] text-muted">Đơn vị vận hành: {company.legalName}</p>}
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
  return <AreaView key={area.id} area={area} cat={cat} />;
}

function AreaView({ area, cat }: { area: Area; cat: CatalogIndex }) {
  const { lat, lng } = area.location;
  const at = useMemo(() => bayPoint({ lat, lng }), [lat, lng]);
  const pin = useMemo(() => (at ? { name: area.name, at } : undefined), [at, area.name]);
  // Nơi nằm sát mép bản đồ: lùi tâm nhìn vào trong để không lộ khoảng trống. Màn hẹp giữ nguyên chiều ngang, nếu không ghim lệch ra ngoài
  const roomy = useMediaQuery('(min-width: 901px)');
  const view: BayPoint | undefined = at ? [roomy ? Math.min(0.895, at[0]) : at[0], Math.max(0.1, at[1])] : undefined;
  const stays = cat.properties.filter((p) => p.areaId === area.id);
  const cruises = cat.cruises.filter((c) => c.areaId === area.id);
  const all: { id: string; title: string; more: string; items: CardItem[] }[] = [
    { id: 'khach-san', title: 'Khách sạn & resort', more: `/khach-san?khu-vuc=${area.slug}`, items: stays.filter((p) => p.vertical === 'hotel').map((item) => ({ kind: 'stay', item })) },
    { id: 'villa', title: 'Villa & homestay', more: `/villa?khu-vuc=${area.slug}`, items: stays.filter((p) => p.vertical === 'villa').map((item) => ({ kind: 'stay', item })) },
    { id: 'du-thuyen', title: 'Du thuyền khởi hành', more: '/du-thuyen', items: cruises.map((item) => ({ kind: 'cruise', item })) },
    { id: 'tour', title: 'Tour & vé tham quan', more: '/tour', items: cat.activities.filter((a) => a.areaId === area.id).map((item) => ({ kind: 'activity', item })) },
  ];
  const groups = all.filter((g) => g.items.length);
  const points = [...stays, ...cruises].map((p) => ({ lat: p.location.lat, lng: p.location.lng, label: p.name }));
  const story = (
    <>
      <h2 id="about-area" className="text-h1">
        Về {area.name}
      </h2>
      <p className="mt-4 text-[17px] leading-relaxed text-ink/85 lg:mt-6 lg:text-[18px]">{area.description}</p>
      {area.highlights.length > 0 && (
        <ul className="mt-6 lg:mt-8">
          {area.highlights.map((h) => (
            <li key={h} className="border-t border-line py-3.5 text-[17px] font-bold text-navy">
              {h}
            </li>
          ))}
        </ul>
      )}
    </>
  );
  return (
    <>
      <Seo title={`${area.name} – nơi ở, du thuyền, trải nghiệm`} description={area.shortDescription} jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: area.name, path: `/khu-vuc/${area.slug}` }])} />
      <div className="relative">
        <PageHero
          size="tall"
          className={at ? 'place-hero' : undefined}
          photo={area.cover.src}
          scene={
            at && (
              <>
                <Img src={area.cover.src} alt="" priority sizes="100vw" className="place-cover" />
                <BayCanvas route={null} at={view} pin={pin} panel poster={false} />
              </>
            )
          }
          crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Khu vực' }, { label: area.name }]}
          title={area.name}
          intro={area.shortDescription}
        >
          <nav aria-label={`Có ở ${area.name}`} className="place-nav no-scrollbar -mx-4 mt-6 flex gap-2.5 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {groups.map((g) => (
              <a key={g.id} href={`#${g.id}`} className="place-chip">
                {g.title} <span className="font-normal tabular">{g.items.length}</span>
              </a>
            ))}
            <StreetMapButton name={area.name} points={points.length ? points : [{ lat, lng, label: area.name }]} className="place-chip" />
          </nav>
        </PageHero>
        {at && <p className="place-source">{BAY_SOURCE}</p>}
      </div>
      <div className="space-y-16 pb-20 pt-10 lg:space-y-28 lg:pb-28 lg:pt-24">
        {at ? (
          <Split photo={area.cover.src} alt={area.cover.alt} side="right" depth labelledBy="about-area">
            {story}
          </Split>
        ) : (
          <section aria-labelledby="about-area" className="container-wide">
            <div className="max-w-[44em]">{story}</div>
          </section>
        )}
        {groups.map((g) => (
          <ProductShelf key={g.id} id={g.id} title={g.title} more={g.more} items={g.items.slice(0, 4)} cat={cat} />
        ))}
      </div>
    </>
  );
}

/** /khu-vuc không có trang danh sách riêng – đưa về mục khu vực trên trang chủ */
export function AreaIndexRedirect() {
  return <Navigate to="/#khu-vuc" replace />;
}
