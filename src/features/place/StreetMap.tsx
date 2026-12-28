import { Suspense, lazy, useState } from 'react';
import { Map as MapIcon } from 'lucide-react';
import { Modal } from '@/components/ui/overlay';

const MultiMapView = lazy(() => import('@/features/detail/MapView').then((m) => ({ default: m.MultiMapView })));

/** Nút mở bản đồ đường phố (OpenStreetMap) với vị trí các cơ sở; chỉ tải bản đồ khi mở. */
export function StreetMapButton({ name, points, className }: { name: string; points: { lat: number; lng: number; label: string }[]; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <MapIcon className="size-[18px] shrink-0" aria-hidden />
        Bản đồ đường phố
      </button>
      <Modal open={open} onOpenChange={setOpen} title={`Bản đồ đường phố ${name}`} size="xl">
        <div className="relative isolate h-[min(62dvh,560px)] overflow-hidden rounded-[14px] bg-mist">
          <Suspense fallback={<div className="skeleton size-full" />}>
            <MultiMapView points={points} />
          </Suspense>
        </div>
      </Modal>
    </>
  );
}
