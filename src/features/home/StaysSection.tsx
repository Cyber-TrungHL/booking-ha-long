import type { PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { Img } from '@/components/media/Img';
import { FavoriteButton, cardView } from '@/components/product/ProductCard';
import type { CatalogIndex } from '@/hooks/useCatalog';
import { useCms } from '@/hooks/useData';
import type { HomeSection } from '@/data/defaults';
import type { Property } from '@/types/models';
import { formatVND } from '@/utils/format';
import { Heading, MoreLink } from './parts';
import { pick } from './pick';
import { useScene3D } from './scene3d';

/** Nơi ở: một thẻ lớn và tối đa bốn thẻ nhỏ. Có cả khách sạn lẫn villa thì villa đứng đầu và cuối lưới. */
export function StaysSection({ s, cat, kinds }: { s: HomeSection; cat: CatalogIndex; kinds: ('hotel' | 'villa')[] }) {
  const pinned = useCms('pinned');
  const hotels = kinds.includes('hotel') ? pick(cat.hotels, pinned.hotel) : [];
  const villas = kinds.includes('villa') ? pick(cat.villas, pinned.villa) : [];
  const list = (hotels.length && villas.length ? [villas[0], ...hotels.slice(0, villas.length > 1 ? 3 : 4), ...villas.slice(1, 2)] : [...hotels, ...villas]).slice(0, 5);
  if (!list.length) return null;
  return (
    <section className="container-wide home-y" aria-labelledby={`stays-${s.key}`}>
      <Heading
        id={`stays-${s.key}`}
        eyebrow={s.eyebrow}
        title={s.title}
        subtitle={s.subtitle}
        action={
          <div className="flex flex-wrap gap-x-7">
            {hotels.length > 0 && <MoreLink to="/khach-san" label="Tất cả khách sạn" />}
            {villas.length > 0 && <MoreLink to="/villa" label="Tất cả villa" />}
          </div>
        }
      />
      <ul className="home-stays">
        {list.map((p) => (
          <StayCard key={p.id} p={p} cat={cat} />
        ))}
      </ul>
    </section>
  );
}

function StayCard({ p, cat }: { p: Property; cat: CatalogIndex }) {
  const { motion } = useScene3D();
  const v = cardView({ kind: 'stay', item: p }, cat);
  const tilt = (e: PointerEvent<HTMLElement>) => {
    if (!motion || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    const st = e.currentTarget.style;
    st.setProperty('--rx', `${(-y * 7).toFixed(2)}deg`);
    st.setProperty('--ry', `${(x * 9).toFixed(2)}deg`);
    st.setProperty('--ix', `${(-x * 3).toFixed(2)}%`);
    st.setProperty('--iy', `${(-y * 3).toFixed(2)}%`);
  };
  const rest = (e: PointerEvent<HTMLElement>) => ['--rx', '--ry', '--ix', '--iy'].forEach((k) => e.currentTarget.style.removeProperty(k));
  return (
    <li className="home-stay group" onPointerMove={tilt} onPointerLeave={rest}>
      <div className="home-tilt">
        <Img src={v.image} alt={v.imageAlt} sizes="(min-width: 900px) 40vw, (min-width: 560px) 50vw, 100vw" className="home-tilt-img" />
        <FavoriteButton kind="stay" id={p.id} name={p.name} className="absolute right-3 top-3 z-[2] size-11" />
      </div>
      <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-0.5 pt-4">
        <h3 className="home-stay-name">
          <Link to={v.href} className="underline-offset-4 after:absolute after:inset-0 after:content-[''] group-hover:underline">
            {v.title}
          </Link>
        </h3>
        {v.price !== null ? <p className="home-stay-price">{formatVND(v.price)}</p> : <span />}
        <p className="text-[15px] text-muted">{[v.eyebrow, v.location, ...v.facts.map((f) => f.text)].filter(Boolean).join(', ').replace(' · ', ', ')}</p>
        <p className="text-right text-[15px] text-muted">{v.price !== null ? v.unit : 'Liên hệ'}</p>
      </div>
    </li>
  );
}
