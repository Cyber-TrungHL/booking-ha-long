import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Seo } from '@/components/seo/Seo';
import { Breadcrumb, CardSkeleton, Tabs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { ProductCard, type CardItem } from '@/components/product/ProductCard';
import { PhotoEmpty } from '@/features/listing/PhotoEmpty';
import { useCatalog } from '@/hooks/useCatalog';
import { useFavorites } from '@/hooks/useData';
import { useAuthStore } from '@/stores/authStore';
import type { ServiceKind } from '@/types/models';

type Tab = 'all' | ServiceKind;
const LABEL: Partial<Record<Tab, string>> = { all: 'Tất cả', stay: 'Nơi ở', cruise: 'Du thuyền', activity: 'Tour & vé', combo: 'Combo' };

/** Danh sách yêu thích – lưu trên trình duyệt khi chưa đăng nhập, đồng bộ vào tài khoản khi đăng nhập. */
export default function FavoritesPage() {
  const fav = useFavorites();
  const cat = useCatalog();
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<Tab>('all');
  const items: (CardItem & { kind0: ServiceKind })[] = [...fav.items]
    .sort((a, b) => b.at - a.at)
    .map((f) => {
      if (f.kind === 'stay') {
        const p = cat.properties.find((x) => x.id === f.refId);
        return p ? { kind: 'stay' as const, item: p, kind0: f.kind } : null;
      }
      if (f.kind === 'cruise') {
        const c = cat.cruises.find((x) => x.id === f.refId);
        return c ? { kind: 'cruise' as const, item: c, kind0: f.kind } : null;
      }
      if (f.kind === 'activity') {
        const a = cat.activities.find((x) => x.id === f.refId);
        return a ? { kind: 'activity' as const, item: a, kind0: f.kind } : null;
      }
      if (f.kind === 'combo') {
        const c = cat.combos.find((x) => x.id === f.refId);
        return c ? { kind: 'combo' as const, item: c, kind0: f.kind } : null;
      }
      return null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  const kinds = (['all', ...new Set(items.map((i) => i.kind0))] as Tab[]).filter((k) => LABEL[k]);
  const shown = items.filter((i) => tab === 'all' || i.kind0 === tab);
  return (
    <>
      <Seo title="Yêu thích" noindex />
      <div className="container-wide pb-24 pt-6 sm:pt-10">
        <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Yêu thích' }]} />
        <h1 className="text-h1 mt-3">Danh sách yêu thích</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-muted">
          {user ? 'Được lưu trong tài khoản của bạn, xem được trên mọi thiết bị.' : (
            <>
              Đang lưu trên trình duyệt này.{' '}
              <Link to="/dang-nhap?tiep=/yeu-thich" className="font-semibold text-teal underline underline-offset-4 hover:no-underline">
                Đăng nhập
              </Link>{' '}
              để giữ danh sách trên mọi thiết bị.
            </>
          )}
        </p>
        {!cat.ready ? (
          <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <CardSkeleton key={i} ratio="aspect-[3/2]" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <PhotoEmpty
            as="h2"
            className="mt-10"
            photo="bay-golden"
            title="Chưa có mục yêu thích"
            description="Bấm biểu tượng trái tim trên du thuyền, khách sạn hay tour để lưu lại và so sánh sau."
            action={
              <Button asChild size="lg">
                <Link to="/du-thuyen">Khám phá du thuyền</Link>
              </Button>
            }
          />
        ) : (
          <>
            {kinds.length > 2 && <Tabs ariaLabel="Lọc yêu thích" className="mt-8" items={kinds.map((k) => ({ value: k, label: LABEL[k]! }))} value={tab} onChange={setTab} />}
            <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((it) => (
                <li key={it.item.id}>
                  <ProductCard data={it} cat={cat} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 110vw" />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
