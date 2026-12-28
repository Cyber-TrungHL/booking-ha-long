import type { ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { Breadcrumb } from '@/components/ui/primitives';
import { useOverlayHeader } from '@/stores/heroStore';
import { cn } from '@/utils/format';
import { ReliefPhoto } from './ReliefPhoto';
import { useScene3D } from './scene3d';

/** Nút dừng / bật chuyển động (bắt buộc có ở mọi khối tự chuyển động quá 5 giây). */
export function MotionButton({ className }: { className?: string }) {
  const { on, motion, toggleMotion } = useScene3D();
  if (!on) return null;
  const label = motion ? 'Dừng chuyển động' : 'Bật chuyển động';
  return (
    <button type="button" onClick={toggleMotion} aria-label={label} title={label} className={cn('grid size-11 place-items-center rounded-full border border-white/35 bg-navy/70 text-white hover:bg-navy', className)}>
      {motion ? <Pause className="size-[18px]" aria-hidden /> : <Play className="size-[18px]" aria-hidden />}
    </button>
  );
}

/**
 * Đầu trang toàn chiều rộng cho mọi trang khách: ảnh thật có chiều sâu, tiêu đề lớn bên trái dưới.
 * - `scene`: thay ảnh bằng cảnh khác (ví dụ <BayCanvas>); mặc định dùng `photo`.
 * - `dock`: khối trắng nằm vắt ngang mép dưới (thanh chọn ngày, ô tìm kiếm…). Nội dung phía sau nên chừa `pt-20`.
 * - `children`: thêm dưới phần giới thiệu (nút, dòng thông tin).
 */
export function PageHero({ photo, position, scene, crumbs, title, intro, dock, children, size = 'page', className }: { photo?: string; position?: string; scene?: ReactNode; crumbs?: { label: string; to?: string }[]; title: ReactNode; intro?: ReactNode; dock?: ReactNode; children?: ReactNode; size?: 'page' | 'short' | 'tall'; className?: string }) {
  useOverlayHeader();
  return (
    <section data-hero data-size={size} data-dock={!!dock} className={cn('page-hero', className)} aria-labelledby="page-title">
      {scene ?? (photo && <ReliefPhoto src={photo} position={position} priority />)}
      <div className="page-hero-veil" aria-hidden />
      <div className="page-hero-body container-wide">
        <div className="page-hero-text">
          {crumbs && <Breadcrumb light items={crumbs} className="mb-3 max-sm:hidden" />}
          <h1 id="page-title" className="page-hero-title">
            {title}
          </h1>
          {intro && <p className="page-hero-intro">{intro}</p>}
          {children}
        </div>
      </div>
      <MotionButton className="page-hero-motion" />
      {dock && <div className="page-hero-dock container-wide">{dock}</div>}
    </section>
  );
}
