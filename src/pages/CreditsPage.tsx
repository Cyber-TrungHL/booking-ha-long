import { ExternalLink } from 'lucide-react';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Breadcrumb } from '@/components/ui/primitives';
import { PHOTOS } from '@/data/photos';

/** Ghi công tác giả và giấy phép cho toàn bộ ảnh sử dụng trên website. */
export default function CreditsPage() {
  const photos = Object.values(PHOTOS).sort((a, b) => a.place.localeCompare(b.place, 'vi'));
  return (
    <div className="container-page py-10 lg:py-14">
      <Seo title="Bản quyền hình ảnh" description="Danh sách tác giả và giấy phép của các hình ảnh sử dụng trên Booking Hạ Long." />
      <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Bản quyền hình ảnh' }]} />
      <h1 className="text-h1 mt-4">Bản quyền hình ảnh</h1>
      <p className="mt-3 max-w-3xl text-[15.5px] leading-relaxed text-muted">
        Ảnh trên Booking Hạ Long được lấy từ Wikimedia Commons theo các giấy phép cho phép sử dụng thương mại (CC0, phạm vi công cộng, CC BY, CC BY-SA). Ảnh đã được thu nhỏ và chuyển sang định dạng WebP; nội dung không bị chỉnh sửa. Những ảnh nội thất, phương tiện hoặc ẩm thực không chụp tại Hạ Long được ghi rõ là ảnh minh hoạ.
      </p>
      <ul className="mt-10 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((p) => (
          <li key={p.id} className="flex gap-4">
            <div className="relative size-24 shrink-0 overflow-hidden rounded-[12px] bg-mist">
              <Img src={p.id} alt={p.alt} sizes="96px" className="absolute inset-0 size-full" />
            </div>
            <div className="min-w-0 text-[13.5px]">
              <p className="font-semibold text-navy">{p.alt}</p>
              <p className="mt-0.5 text-muted">{p.place}</p>
              <p className="mt-1 text-muted">
                Tác giả: <span className="text-ink">{p.author || 'Không rõ'}</span>
              </p>
              <p className="text-muted">
                Giấy phép:{' '}
                {p.licenseUrl ? (
                  <a href={p.licenseUrl} target="_blank" rel="noreferrer license" className="text-teal hover:underline">
                    {p.license}
                  </a>
                ) : (
                  <span className="text-ink">{p.license}</span>
                )}
              </p>
              <a href={p.source} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-teal hover:underline">
                Xem nguồn <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
