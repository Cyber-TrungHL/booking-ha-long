import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Img } from '@/components/media/Img';
import { slugify } from '@/utils/format';

/**
 * Markdown giới hạn cho bài cẩm nang và trang chính sách – dựng thành phần React, KHÔNG chèn HTML thô.
 * Hỗ trợ: ## / ### tiêu đề, đoạn văn, - danh sách, 1. danh sách số, > trích dẫn,
 * ![alt](photo-id "chú thích"), **đậm**, *nghiêng*, [chữ](/duong-dan-noi-bo hoặc https://…).
 */
type Block =
  | { t: 'h2' | 'h3' | 'p' | 'quote'; text: string }
  | { t: 'ul' | 'ol'; items: string[] }
  | { t: 'img'; alt: string; src: string; caption?: string };

export function parseMarkdown(src: string): Block[] {
  const out: Block[] = [];
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ t: 'p', text: para.join(' ') });
    para = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const img = line.match(/^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/);
    if (img) {
      flush();
      out.push({ t: 'img', alt: img[1], src: img[2], caption: img[3] });
      continue;
    }
    if (line.startsWith('### ')) {
      flush();
      out.push({ t: 'h3', text: line.slice(4) });
      continue;
    }
    if (line.startsWith('## ')) {
      flush();
      out.push({ t: 'h2', text: line.slice(3) });
      continue;
    }
    if (line.startsWith('> ')) {
      flush();
      out.push({ t: 'quote', text: line.slice(2) });
      continue;
    }
    const ul = line.match(/^[-*]\s+(.*)$/);
    const ol = line.match(/^\d+\.\s+(.*)$/);
    if (ul || ol) {
      flush();
      const t = ul ? 'ul' : 'ol';
      const last = out[out.length - 1];
      if (last && last.t === t) last.items.push((ul ?? ol)![1]);
      else out.push({ t, items: [(ul ?? ol)![1]] });
      continue;
    }
    para.push(line);
  }
  flush();
  return out;
}

export const headingId = (text: string) => slugify(text);

function inline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) parts.push(<strong key={k++}>{m[1]}</strong>);
    else if (m[2]) parts.push(<em key={k++}>{m[2]}</em>);
    else if (m[3]) {
      const href = m[4];
      if (href.startsWith('/'))
        parts.push(
          <Link key={k++} to={href}>
            {m[3]}
          </Link>,
        );
      else if (/^https?:\/\//.test(href))
        parts.push(
          <a key={k++} href={href} target="_blank" rel="noopener noreferrer">
            {m[3]}
          </a>,
        );
      else parts.push(m[3]);
    }
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function Markdown({ source, className }: { source: string; className?: string }) {
  const blocks = parseMarkdown(source);
  return (
    <div className={className ?? 'prose-hl'}>
      {blocks.map((b, i) => {
        switch (b.t) {
          case 'h2':
            return (
              <h2 key={i} id={headingId(b.text)}>
                {inline(b.text)}
              </h2>
            );
          case 'h3':
            return <h3 key={i}>{inline(b.text)}</h3>;
          case 'quote':
            return <blockquote key={i}>{inline(b.text)}</blockquote>;
          case 'ul':
          case 'ol': {
            const L = b.t;
            return (
              <L key={i}>
                {b.items.map((it, j) => (
                  <li key={j}>{inline(it)}</li>
                ))}
              </L>
            );
          }
          case 'img':
            return (
              <figure key={i}>
                <Img src={b.src} alt={b.alt} sizes="(min-width:1024px) 760px, 100vw" className="aspect-[16/10] w-full rounded-card" />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
          default:
            return <p key={i}>{inline(b.text).map((n, j) => <Fragment key={j}>{n}</Fragment>)}</p>;
        }
      })}
    </div>
  );
}
