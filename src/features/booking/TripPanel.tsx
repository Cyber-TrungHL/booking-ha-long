import type { ReactNode } from 'react';
import { MotionButton } from '@/features/scene/PageHero';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import type { BookingView } from '@/services/bookingResultService';
import { cn } from '@/utils/format';
import { nextStep } from './nextStep';
import '@/styles/account.css';

/** Ảnh lớn của chuyến đi, khối trắng nằm vắt mép dưới cho biết việc cần làm tiếp. */
export function TripPanel({ view, low, children, dock }: { view: BookingView; low?: boolean; children: ReactNode; dock: ReactNode }) {
  return (
    <div>
      <div className="trip-photo" data-low={!!low}>
        <ReliefPhoto src={view.booking.serviceSnapshot.image} priority sizes="(min-width: 1024px) 1100px, 100vw" />
        <div className="trip-veil" aria-hidden />
        <MotionButton className="trip-motion" />
        <div className="trip-text">{children}</div>
      </div>
      <div className="dock trip-dock">{dock}</div>
    </div>
  );
}

/** Câu "việc cần làm" bên trái, các nút bên phải. */
export function NextStep({ view, children, className }: { view: BookingView; children?: ReactNode; className?: string }) {
  const step = nextStep(view);
  return (
    <div className={cn('trip-next', className)}>
      <div>
        <p className="text-[18px] font-bold leading-snug text-navy">{step.title}</p>
        <p className="mt-0.5 text-[15px] text-muted">{step.text}</p>
      </div>
      {children && <div className="trip-actions max-sm:[&>*]:px-3">{children}</div>}
    </div>
  );
}
