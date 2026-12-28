import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Img } from '@/components/media/Img';
import { cardView } from '@/components/product/ProductCard';
import type { CatalogIndex } from '@/hooks/useCatalog';
import { useCms } from '@/hooks/useData';
import type { HomeSection } from '@/data/defaults';
import { cn, formatVND } from '@/utils/format';
import { MoreLink } from './parts';
import { pick } from './pick';

/** Tour & vé: danh sách bên trái, ảnh bên phải đổi theo mục đang trỏ tới. Màn nhỏ hiện ảnh ngay trong danh sách. */
export function ActivitiesSection({ s, cat }: { s: HomeSection; cat: CatalogIndex }) {
  const pinned = useCms('pinned');
  const [at, setAt] = useState(0);
  const list = pick(cat.activities, pinned.tour).slice(0, 5);
  if (!list.length) return null;
  const views = list.map((a) => cardView({ kind: 'activity', item: a }, cat));
  return (
    <div className="grid items-center gap-7 lg:grid-cols-[1.15fr_1fr] lg:gap-[clamp(28px,5vw,88px)]">
      <div>
        {s.eyebrow && <p className="mb-2 text-[15px] font-semibold text-teal">{s.eyebrow}</p>}
        <h2 id="acts-title" className="text-h1">
          {s.title}
        </h2>
        {s.subtitle && <p className="mt-3 text-[16px] leading-relaxed text-muted lg:text-[17px]">{s.subtitle}</p>}
        <ul className="mb-3 mt-6">
          {views.map((v, i) => (
            <li key={v.href} className={cn('home-act', i === at && 'lg:bg-mist')} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)}>
              <Img src={v.image} alt="" sizes="84px" className="row-span-3 size-[84px] rounded-[12px] lg:hidden" />
              <h3 className="text-[17px] font-bold leading-snug text-navy lg:text-[18px]">
                <Link to={v.href} className="after:absolute after:inset-0 after:content-['']">
                  {v.title}
                </Link>
              </h3>
              <p className="text-[15px] text-muted">{v.facts.map((f) => f.text).join(', ')}</p>
              <p className="font-bold tabular text-navy lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:text-[18px]">{v.price !== null ? formatVND(v.price) : 'Liên hệ'}</p>
            </li>
          ))}
        </ul>
        <MoreLink to="/tour" label="Xem tất cả tour và vé" />
      </div>
      <div className="home-photos" aria-hidden>
        {views.map((v, i) => (
          <Img key={v.href} src={v.image} alt="" sizes="(min-width: 1024px) 42vw, 1px" className="home-photo" data-at={i === at ? 'front' : i === (at + 1) % views.length ? 'next' : undefined} />
        ))}
      </div>
    </div>
  );
}
