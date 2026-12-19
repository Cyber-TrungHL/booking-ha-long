import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Img } from '@/components/media/Img';
import type { Promotion } from '@/types/models';
import { formatDate } from '@/utils/date';
import { cn } from '@/utils/format';

export function CouponCode({ code, light }: { code: string; light?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async (e) => {
        e.preventDefault();
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          toast.success(`Đã sao chép mã ${code}`);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          toast(`Mã ưu đãi: ${code}`);
        }
      }}
      className={cn('relative z-[1] inline-flex h-10 items-center gap-2 rounded-button border border-dashed px-3.5 font-mono text-[14px] font-semibold tracking-wider', light ? 'border-white/50 text-white hover:bg-white/10' : 'border-teal/50 text-teal hover:bg-mist')}
      aria-label={`Sao chép mã ${code}`}
    >
      {code}
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
    </button>
  );
}

export function OfferCard({ p, featured }: { p: Promotion; featured: boolean }) {
  const dark = p.theme === 'navy' || p.theme === 'image' || featured;
  return (
    <article className={cn('group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-banner p-6 sm:p-8', featured ? 'lg:col-span-6 lg:row-span-2 lg:min-h-[440px]' : 'lg:col-span-6', p.theme === 'ivory' && !featured ? 'bg-white ring-1 ring-line' : 'bg-navy')}>
      {(p.theme === 'image' || featured) && (
        <>
          <Img src={p.image.src} alt="" sizes="(min-width:1024px) 50vw, 100vw" className="absolute inset-0 size-full img-zoom" />
          <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/40 to-navy/5" />
        </>
      )}
      <div className="relative">
        <p className={cn('text-[12.5px] font-semibold uppercase tracking-[0.14em]', dark ? 'text-gold' : 'text-gold-700')}>Áp dụng đến {formatDate(p.endDate)}</p>
        <h3 className={cn('mt-2 font-serif leading-tight', featured ? 'text-[30px] sm:text-[36px]' : 'text-[24px]', dark ? 'text-white' : 'text-navy')}>
          <Link to={`/khuyen-mai/${p.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {p.title}
          </Link>
        </h3>
        <p className={cn('mt-2 max-w-md text-[15px]', dark ? 'text-white/80' : 'text-muted')}>{p.subtitle}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {p.couponCode && <CouponCode code={p.couponCode} light={dark} />}
          <span className={cn('inline-flex items-center gap-1.5 text-[14.5px] font-semibold', dark ? 'text-white' : 'text-teal')}>
            {p.ctaLabel} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
}
