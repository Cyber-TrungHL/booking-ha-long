import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import '@/styles/info.css';
import { Img } from '@/components/media/Img';
import { buttonVariants } from '@/components/ui/button';
import { useTilt } from '@/features/scene/useTilt';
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
      className={cn('relative z-[1] inline-flex h-11 items-center gap-2.5 rounded-button border border-dashed px-4 tabular text-[15px] font-bold tracking-wide transition-colors', light ? 'border-white/60 bg-navy/40 text-white hover:bg-navy/80' : 'border-teal/60 bg-white text-teal hover:bg-mist')}
      aria-label={`Sao chép mã ${code}`}
    >
      {code}
      {copied ? <Check className="size-[18px]" aria-hidden /> : <Copy className="size-[18px]" aria-hidden />}
    </button>
  );
}

/** Tên ưu đãi: tách phần "giảm …" ra thành dòng lớn. Tên không có mức giảm thì cả tên là dòng lớn. */
export function OfferTitle({ title }: { title: string }) {
  const at = Math.max(0, title.search(/giảm\s+(\p{L}+\s+)?\d/iu));
  const lead = title.slice(0, at).trim().replace(/\s*[,:–-]$/, '');
  // Font Lora không có ký hiệu ₫ đẹp, dùng font chữ thường cho riêng ký hiệu này
  const deal = title.slice(at).split(/\s*₫/);
  return (
    <>
      {lead && <span className="offer-lead">{lead}</span>}{' '}
      <span className="offer-deal">
        {deal.map((part, i) => (
          <Fragment key={i}>
            {i > 0 && <span className="offer-dong">&nbsp;₫</span>}
            {i === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part}
          </Fragment>
        ))}
      </span>
    </>
  );
}

/** `featured`: ô lớn bên trái ở trang chủ. `wide`: ô tràn hàng ở trang khuyến mãi. */
export function OfferCard({ p, featured, wide }: { p: Promotion; featured?: boolean; wide?: boolean }) {
  const tilt = useTilt();
  const size = wide ? 'wide' : featured ? 'featured' : undefined;
  return (
    <article className="offer-card card3d group" data-size={size} {...tilt}>
      <div className="home-tilt">
        <Img src={p.image.src} alt="" sizes={wide ? '(min-width:1440px) 1510px, 110vw' : '(min-width:1024px) 66vw, 110vw'} className="home-tilt-img" />
        <div className="offer-veil" aria-hidden />
        <div className="offer-body">
          <div className="min-w-0">
            <h3 className="text-white">
              <Link to={`/khuyen-mai/${p.slug}`} className="after:absolute after:inset-0 after:content-['']">
                <OfferTitle title={p.title} />
              </Link>
            </h3>
            <p className="mt-3 max-w-md text-[16px] leading-relaxed text-white/90">{p.subtitle}</p>
            <p className="mt-1 text-[15px] text-white/80">Áp dụng đến {formatDate(p.endDate)}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {p.couponCode && <CouponCode code={p.couponCode} light />}
            <span className={cn(buttonVariants({ variant: 'light' }), 'text-[15px] group-hover:bg-mist')}>
              {p.ctaLabel} <ArrowRight aria-hidden />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
