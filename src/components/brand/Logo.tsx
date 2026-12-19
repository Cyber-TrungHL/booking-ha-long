import { cn } from '@/utils/format';

/** Biểu tượng: hai đỉnh núi đá vôi, cánh buồm và đường sóng tối giản. */
export function LogoMark({ className, tone = 'brand' }: { className?: string; tone?: 'brand' | 'light' }) {
  const main = tone === 'light' ? '#ffffff' : '#075E60';
  const accent = '#C5A46D';
  return (
    <svg viewBox="0 0 40 40" className={cn('size-9', className)} aria-hidden>
      <path d="M5 27 C7 18 9 11 12.5 9.5 C15 8.6 15.8 14 17.4 17.2 C18.6 13 20.8 8 24 7.6 C28.6 7 31 19 35 27" fill="none" stroke={main} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21.6 26.4 L21.6 17.6 L26.8 25.4 Z" fill={accent} />
      <path d="M4 31.2 C8 29.4 11 29.4 14.6 31.2 C18.2 33 21.8 33 25.4 31.2 C29 29.4 32 29.4 36 31.2" fill="none" stroke={main} strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, tone = 'brand', compact }: { className?: string; tone?: 'brand' | 'light'; compact?: boolean }) {
  const light = tone === 'light';
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark tone={tone} />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className={cn('text-[10px] font-semibold uppercase tracking-[0.32em]', light ? 'text-white/75' : 'text-teal')}>Booking</span>
          <span className={cn('mt-1 font-serif text-[22px] font-medium tracking-[-0.01em]', light ? 'text-white' : 'text-navy')}>Hạ Long</span>
        </span>
      )}
    </span>
  );
}
