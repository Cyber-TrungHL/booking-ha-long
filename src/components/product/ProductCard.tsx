import { Link } from 'react-router-dom';
import { Clock, Heart, MapPin, Star, Users } from 'lucide-react';
import { Img } from '@/components/media/Img';
import { useFavorites } from '@/hooks/useData';
import { fromPriceOf, type CatalogIndex } from '@/hooks/useCatalog';
import { ACTIVITY_CATEGORY_LABEL, CRUISE_ROUTE_LABEL, PROPERTY_TYPE_LABEL } from '@/constants/labels';
import type { Activity, Combo, Cruise, Property, ServiceKind } from '@/types/models';
import { cn, formatNumber, formatVND } from '@/utils/format';

export type CardItem =
  | { kind: 'stay'; item: Property }
  | { kind: 'cruise'; item: Cruise }
  | { kind: 'activity'; item: Activity }
  | { kind: 'combo'; item: Combo };

interface CardView {
  href: string;
  image: string;
  imageAlt: string;
  eyebrow: string;
  title: string;
  location: string;
  facts: { icon: typeof Clock; text: string }[];
  price: number | null;
  unit: string;
  rating: number;
  ratingCount: number;
  favKind: ServiceKind;
}

export function cardView(c: CardItem, cat: Pick<CatalogIndex, 'units' | 'packages' | 'areas'>): CardView {
  const areaName = (id: string) => cat.areas.find((a) => a.id === id)?.name ?? '';
  const base = { rating: c.item.ratingAvg, ratingCount: c.item.ratingCount, image: c.item.images[0]?.src ?? '', imageAlt: c.item.images[0]?.alt ?? c.item.name, title: c.item.name };
  switch (c.kind) {
    case 'stay': {
      const p = c.item;
      const villa = p.vertical === 'villa';
      return {
        ...base,
        href: `${villa ? '/villa' : '/khach-san'}/${p.slug}`,
        eyebrow: villa ? `${PROPERTY_TYPE_LABEL[p.type]} · ${p.bedrooms ?? 0} phòng ngủ` : p.stars ? `${PROPERTY_TYPE_LABEL[p.type]} ${p.stars} sao` : PROPERTY_TYPE_LABEL[p.type],
        location: areaName(p.areaId),
        facts: villa ? [{ icon: Users, text: `${p.stdGuests}–${p.maxGuests} khách` }] : [],
        price: fromPriceOf('property', p.id, cat),
        unit: villa ? '/ căn / đêm' : '/ phòng / đêm',
        favKind: 'stay',
      };
    }
    case 'cruise': {
      const cr = c.item;
      const day = cr.type === 'day';
      const it = cr.itineraries[0];
      return {
        ...base,
        href: `/du-thuyen/${cr.slug}`,
        eyebrow: `${day ? 'Trong ngày' : cr.privateCharter ? 'Du thuyền riêng' : 'Ngủ đêm'} · ${cr.stars} sao`,
        location: CRUISE_ROUTE_LABEL[cr.route],
        facts: [{ icon: Clock, text: cr.itineraries.map((i) => (day ? `${i.durationHours} tiếng` : i.label)).join(' · ') || (it?.label ?? '') }],
        price: fromPriceOf('cruise', cr.id, cat),
        unit: day ? '/ khách' : cr.privateCharter ? '/ tàu / đêm' : '/ cabin / đêm',
        favKind: 'cruise',
      };
    }
    case 'activity': {
      const a = c.item;
      return {
        ...base,
        href: `/tour/${a.slug}`,
        eyebrow: `${a.type === 'ticket' ? 'Vé' : 'Tour'} · ${ACTIVITY_CATEGORY_LABEL[a.category]}`,
        location: areaName(a.areaId),
        facts: [{ icon: Clock, text: a.durationLabel }],
        price: fromPriceOf('activity', a.id, cat),
        unit: '/ khách',
        favKind: 'activity',
      };
    }
    case 'combo': {
      const cb = c.item;
      return {
        ...base,
        href: `/combo/${cb.slug}`,
        eyebrow: `Combo · ${cb.days} ngày ${cb.nights} đêm`,
        location: areaName(cb.areaId),
        facts: [{ icon: Users, text: cb.components.map((x) => x.label).slice(0, 2).join(' + ') }],
        price: cb.pricePerAdult,
        unit: '/ người lớn',
        favKind: 'combo',
      };
    }
  }
}

export function RatingInline({ value, count, tone = 'dark' }: { value: number; count: number; tone?: 'dark' | 'light' }) {
  if (!count) return <span className={cn('text-[13px]', tone === 'light' ? 'text-white/75' : 'text-subtle')}>Chưa có đánh giá</span>;
  return (
    <span className={cn('inline-flex items-center gap-1 text-[13.5px]', tone === 'light' ? 'text-white' : 'text-ink')} aria-label={`Điểm ${value.toFixed(1)} trên 5 từ ${count} đánh giá`}>
      <Star className="size-3.5 fill-gold text-gold" aria-hidden />
      <span className="font-semibold tabular">{value.toFixed(1).replace('.', ',')}</span>
      <span className={tone === 'light' ? 'text-white/75' : 'text-muted'}>({formatNumber(count)})</span>
    </span>
  );
}

export function FavoriteButton({ kind, id, name, className }: { kind: ServiceKind; id: string; name: string; className?: string }) {
  const fav = useFavorites();
  const on = fav.has(id);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void fav.toggle(kind, id, name);
      }}
      aria-pressed={on}
      aria-label={on ? `Bỏ ${name} khỏi yêu thích` : `Lưu ${name} vào yêu thích`}
      className={cn('grid size-10 place-items-center rounded-full bg-white/90 text-navy shadow-soft backdrop-blur transition-transform hover:scale-105', className)}
    >
      <Heart className={cn('size-[18px]', on && 'fill-promo text-promo')} />
    </button>
  );
}

/** Thẻ sản phẩm dọc dùng chung cho mọi ngành hàng. */
export function ProductCard({ data, cat, className, sizes = '(min-width: 1280px) 25vw, (min-width: 768px) 45vw, 85vw', ratio = 'aspect-[4/3]' }: { data: CardItem; cat: Pick<CatalogIndex, 'units' | 'packages' | 'areas'>; className?: string; sizes?: string; ratio?: string }) {
  const v = cardView(data, cat);
  return (
    <article className={cn('group relative flex flex-col', className)}>
      <div className={cn('relative overflow-hidden rounded-card bg-mist', ratio)}>
        <Img src={v.image} alt={v.imageAlt} sizes={sizes} className="absolute inset-0 size-full img-zoom" />
        <FavoriteButton kind={v.favKind} id={data.item.id} name={v.title} className="absolute right-3 top-3 z-[1]" />
      </div>
      <div className="flex flex-1 flex-col pt-3.5">
        <p className="text-[12.5px] font-medium uppercase tracking-[0.08em] text-teal">{v.eyebrow}</p>
        <h3 className="mt-1.5 text-[17px] font-semibold leading-snug text-navy">
          <Link to={v.href} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none group-focus-within:underline">
            {v.title}
          </Link>
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-muted">
          {v.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden /> {v.location}
            </span>
          )}
          <RatingInline value={v.rating} count={v.ratingCount} />
        </div>
        {v.facts.map((f) => (
          <p key={f.text} className="mt-1.5 line-clamp-1 inline-flex items-center gap-1.5 text-[13.5px] text-muted">
            <f.icon className="size-3.5 shrink-0" aria-hidden /> {f.text}
          </p>
        ))}
        <div className="mt-auto pt-3">
          {v.price !== null ? (
            <p className="text-[13px] text-muted">
              Từ <span className="text-[18px] font-semibold tabular text-navy">{formatVND(v.price)}</span> <span>{v.unit}</span>
            </p>
          ) : (
            <p className="text-[13.5px] text-muted">Liên hệ để nhận giá</p>
          )}
        </div>
      </div>
    </article>
  );
}
