import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { absolutePhotoUrl } from '@/data/photos';

const SITE = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const SITE_NAME = 'Booking Hạ Long';
const DEFAULT_DESC = 'Đặt khách sạn, villa, du thuyền, tour, vé tham quan, combo và xe đưa đón tại Hạ Long – Quảng Ninh. Giá minh bạch, xác nhận rõ ràng.';

export interface SeoProps {
  title?: string;
  description?: string;
  /** id ảnh trong thư viện hoặc URL */
  image?: string;
  noindex?: boolean;
  /** Dữ liệu có cấu trúc schema.org */
  jsonLd?: object | object[];
  /** Ghi đè đường dẫn canonical (mặc định: pathname hiện tại, bỏ query) */
  canonical?: string;
}

function setMeta(attr: 'name' | 'property', key: string, content: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (content === null) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

function setLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

export const siteUrl = (path: string) => `${SITE}${path.startsWith('/') ? path : `/${path}`}`;

/** Cập nhật title, meta description, canonical, Open Graph và JSON-LD cho từng trang. */
export function Seo({ title, description, image, noindex, jsonLd, canonical }: SeoProps) {
  const { pathname } = useLocation();
  const json = jsonLd ? JSON.stringify(jsonLd) : '';
  useEffect(() => {
    const full = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} – Khách sạn, du thuyền, tour & combo Hạ Long`;
    const desc = (description ?? DEFAULT_DESC).slice(0, 300);
    const url = siteUrl(canonical ?? pathname);
    const img = image ? absolutePhotoUrl(image, 1600) : `${SITE}/og-image.jpg`;
    document.title = full;
    setMeta('name', 'description', desc);
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    setMeta('property', 'og:title', full);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:image', img);
    setMeta('name', 'twitter:title', full);
    setMeta('name', 'twitter:description', desc);
    setMeta('name', 'twitter:image', img);
    setLink('canonical', url);
    let script = document.getElementById('ld-json') as HTMLScriptElement | null;
    if (json) {
      if (!script) {
        script = document.createElement('script');
        script.type = 'application/ld+json';
        script.id = 'ld-json';
        document.head.appendChild(script);
      }
      script.textContent = json;
    } else script?.remove();
  }, [title, description, image, noindex, json, canonical, pathname]);
  return null;
}

/** JSON-LD BreadcrumbList */
export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: siteUrl(it.path) })),
  };
}
