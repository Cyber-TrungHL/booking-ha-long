import { ExternalLink } from 'lucide-react';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Breadcrumb } from '@/components/ui/primitives';
import { PHOTOS } from '@/data/photos';

/** Ghi công tác giả và giấy phép cho toàn bộ ảnh sử dụng trên website. */
export default function CreditsPage() {
  const photos = Object.values(PHOTOS).sort((a, b) => a.place.localeCompare(b.place, 'vi'));
  return (
    <div className="container-wide pb-20 pt-6 sm:pt-10 lg:pb-28">
      <Seo title="Bản quyền hình ảnh" description="Danh sách tác giả và giấy phép của các hình ảnh sử dụng trên Booking Hạ Long." />
      <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Bản quyền hình ảnh' }]} />
      <h1 className="text-h1 mt-4">Bản quyền hình ảnh</h1>
      <div className="mt-6 grid gap-x-16 gap-y-10 text-[16px] leading-relaxed lg:grid-cols-2">
        <p className="max-w-[42em] text-muted">
          Ảnh trên Booking Hạ Long được lấy từ Wikimedia Commons theo các giấy phép cho phép sử dụng thương mại (CC0, phạm vi công cộng, CC BY, CC BY-SA). Ảnh đã được thu nhỏ và chuyển sang định dạng WebP; nội dung không bị chỉnh sửa, trừ hai ảnh dùng cho cảnh 3D ở trang chủ nêu bên dưới. Ảnh lớn ở đầu các trang khác được thêm chuyển động chiều sâu khi hiển thị. Những ảnh nội thất, phương tiện hoặc ẩm thực không chụp tại Hạ Long được ghi rõ là ảnh minh hoạ.
        </p>
        <section aria-labelledby="credits-3d" className="max-w-[42em]">
          <h2 id="credits-3d" className="text-[18px] font-bold">
            Cảnh 3D ở trang chủ
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] marker:text-teal">
            <li>Cảnh mở đầu: ảnh của Arianos (phạm vi công cộng), đã tách lớp, ghép khung hang và xoá chữ trên buồm.</li>
            <li>Cảnh hoàng hôn: ảnh của Andrew Crump (CC BY 2.0), đã dựng thêm chiều sâu.</li>
            <li>Bản đồ vịnh: địa hình từ Terrain Tiles (Mapzen, AWS Open Data), nguồn độ cao SRTM/NASA. Chiều cao phóng đại khoảng 3 lần, lộ trình chỉ để minh hoạ.</li>
          </ul>
        </section>
      </div>
      <ul className="mt-14 grid gap-x-6 gap-y-7 sm:grid-cols-2 sm:gap-y-12 lg:mt-20 lg:grid-cols-3 xl:grid-cols-4">
        {photos.map((p) => (
          <li key={p.id} className="flex gap-4 sm:block">
            <Img src={p.id} alt={p.alt} sizes="(min-width:1280px) 330px, (min-width:1024px) 31vw, (min-width:640px) 46vw, 112px" className="h-24 w-28 shrink-0 rounded-[12px] bg-mist sm:aspect-[3/2] sm:h-auto sm:w-full sm:rounded-card" />
            <div className="min-w-0 text-[14px] leading-relaxed sm:mt-4">
              <p className="text-[16px] font-bold leading-snug text-navy">{p.alt}</p>
              <p className="mt-1 text-muted">{p.place}</p>
              <p className="mt-1 text-muted">
                Tác giả: <span className="text-ink">{p.author || 'Không rõ'}</span>
              </p>
              <p className="text-muted">
                Giấy phép:{' '}
                {p.licenseUrl ? (
                  <a href={p.licenseUrl} target="_blank" rel="noreferrer license" className="text-teal underline-offset-2 hover:underline">
                    {p.license}
                  </a>
                ) : (
                  <span className="text-ink">{p.license}</span>
                )}
              </p>
              <a href={p.source} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-teal hover:underline sm:min-h-9">
                Xem nguồn <ExternalLink className="size-4" aria-hidden />
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
