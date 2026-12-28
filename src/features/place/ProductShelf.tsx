import { ProductCard, type CardItem } from '@/components/product/ProductCard';
import { Heading, MoreLink } from '@/features/home/parts';
import type { CatalogIndex } from '@/hooks/useCatalog';
import { cn } from '@/utils/format';

/** Hàng thẻ sản phẩm có tiêu đề. Chỉ có 1–2 thẻ thì tiêu đề nằm bên trái và thẻ lớn hơn, để trang không bị trống. */
export function ProductShelf({ id, title, more, items, cat }: { id: string; title: string; more?: string; items: CardItem[]; cat: CatalogIndex }) {
  const few = items.length < 3;
  const one = items.length === 1;
  const action = more && <MoreLink to={more} label="Xem tất cả" />;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('container-wide', few && 'grid gap-x-16 gap-y-7 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]')}>
      <Heading id={`${id}-title`} title={title} action={action} className={few ? 'lg:flex-col lg:flex-nowrap lg:items-start lg:justify-start' : 'mb-7 lg:mb-10'} />
      <ul className={cn('grid gap-x-7 gap-y-11', !one && 'sm:grid-cols-2', items.length === 3 && 'lg:grid-cols-3', items.length > 3 && 'lg:grid-cols-4')}>
        {items.map((r) => (
          <li key={r.item.id}>
            <ProductCard data={r} cat={cat} ratio={one ? 'aspect-[3/2] lg:aspect-[2/1]' : 'aspect-[3/2]'} sizes={one ? '(min-width: 1024px) 64vw, 100vw' : few ? '(min-width: 1024px) 34vw, (min-width: 640px) 48vw, 100vw' : '(min-width: 1024px) 32vw, (min-width: 640px) 48vw, 100vw'} />
          </li>
        ))}
      </ul>
    </section>
  );
}
