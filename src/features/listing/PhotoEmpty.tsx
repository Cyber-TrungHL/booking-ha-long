import type { ReactNode } from 'react';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { cn } from '@/utils/format';
import '@/styles/list.css';

/** Trạng thái trống có ảnh thật: ảnh lớn một bên, lời giải thích và nút một bên. */
export function PhotoEmpty({ photo, position, title, description, action, as: H = 'h3', className }: { photo: string; position?: string; title: string; description: ReactNode; action?: ReactNode; as?: 'h2' | 'h3'; className?: string }) {
  return (
    <div className={cn('grid items-center gap-x-12 gap-y-7 md:grid-cols-[1.25fr_1fr]', className)}>
      <div className="list-photo">
        <ReliefPhoto src={photo} position={position} sizes="(min-width: 768px) 55vw, 100vw" />
      </div>
      <div className="max-w-md">
        <H className="text-h2">{title}</H>
        <p className="mt-3 text-[16px] leading-relaxed text-muted">{description}</p>
        {action && <div className="mt-6 flex flex-wrap gap-3">{action}</div>}
      </div>
    </div>
  );
}
