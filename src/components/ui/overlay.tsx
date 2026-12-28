import type { ReactNode } from 'react';
import * as D from '@radix-ui/react-dialog';
import * as P from '@radix-ui/react-popover';
import { X } from 'lucide-react';
import { cn } from '@/utils/format';

/* ============================== Modal ============================== */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
  className,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const w = { sm: 'sm:max-w-[440px]', md: 'sm:max-w-[560px]', lg: 'sm:max-w-[760px]', xl: 'sm:max-w-[1040px]' }[size];
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[80] bg-navy/45 backdrop-blur-[2px] animate-fade-in" />
        <D.Content
          className={cn(
            'modal fixed inset-x-0 bottom-0 z-[81] flex max-h-[92dvh] flex-col overflow-hidden rounded-t-[20px] bg-white shadow-float animate-sheet-up focus:outline-none sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100%-32px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-modal sm:animate-pop',
            w,
            className,
          )}
        >
          <div className={cn('flex items-start justify-between gap-4 px-5 py-4 sm:px-6', children && 'border-b border-line')}>
            <div className="min-w-0">
              <D.Title className="text-[18px] font-semibold text-navy">{title}</D.Title>
              {description ? <D.Description className="mt-0.5 text-[14px] text-muted">{description}</D.Description> : <D.Description className="sr-only">{typeof title === 'string' ? title : ''}</D.Description>}
            </div>
            <D.Close className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-mist hover:text-navy" aria-label="Đóng">
              <X className="size-5" />
            </D.Close>
          </div>
          {children && <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>}
          {footer && <div className="safe-bottom border-t border-line bg-white px-5 py-3.5 [--safe-pad:14px] sm:px-6">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/* ============================== Drawer (bên phải / toàn màn hình mobile) ============================== */
export function Drawer({
  open,
  onOpenChange,
  title,
  children,
  footer,
  side = 'right',
  width = 'max-w-[440px]',
  className,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  side?: 'right' | 'left' | 'full';
  width?: string;
  className?: string;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[80] bg-navy/40 animate-fade-in" />
        <D.Content
          className={cn(
            'fixed inset-y-0 z-[81] flex w-full flex-col bg-white shadow-float focus:outline-none',
            side === 'right' && `right-0 ${width} animate-[fade-in_0.2s_ease-out]`,
            side === 'left' && `left-0 ${width} animate-[fade-in_0.2s_ease-out]`,
            side === 'full' && 'inset-x-0 animate-sheet-up',
            className,
          )}
        >
          <div className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line px-5">
            <D.Title className="text-[17px] font-semibold text-navy">{title}</D.Title>
            <D.Description className="sr-only">{typeof title === 'string' ? title : 'Bảng điều khiển'}</D.Description>
            <D.Close className="-mr-2 grid size-10 place-items-center rounded-full text-muted hover:bg-mist hover:text-navy" aria-label="Đóng">
              <X className="size-5" />
            </D.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          {footer && <div className="safe-bottom shrink-0 border-t border-line bg-white px-5 py-3 [--safe-pad:12px]">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/* ============================== Popover ============================== */
export function Popover({
  open,
  onOpenChange,
  trigger,
  children,
  align = 'start',
  className,
  sideOffset = 10,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  trigger: ReactNode;
  children: ReactNode;
  align?: 'start' | 'center' | 'end';
  className?: string;
  sideOffset?: number;
}) {
  return (
    <P.Root open={open} onOpenChange={onOpenChange}>
      <P.Trigger asChild>{trigger}</P.Trigger>
      <P.Portal>
        <P.Content
          align={align}
          sideOffset={sideOffset}
          collisionPadding={16}
          className={cn('z-[70] rounded-[16px] border border-line bg-white p-4 shadow-float animate-pop focus:outline-none', className)}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          {children}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
