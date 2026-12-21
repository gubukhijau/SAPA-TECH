import type { ReactNode } from 'react';
import { extractYouTubeId, isSafeUrl, slugify } from '../lib/utils';
import { SafeImage } from './SafeImage';

export interface TocHeading {
  level: number;
  text: string;
  id: string;
}

export function extractHeadings(markdown: string): TocHeading[] {
  const headings: TocHeading[] = [];
  const lines = markdown.split('\n');
  let inCode = false;
  for (const raw of lines) {
    if (raw.trim().startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const match = raw.match(/^(#{1,6})\s+(.+)$/);
    if (match) {
      const level = match[1].length;
      const text = match[2].trim();
      headings.push({ level, text, id: slugify(text) });
    }
  }
  return headings;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  // Parses **bold**, *italic*, `code`, and [label](url) safely into React elements
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  const parts = text.split(pattern);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={key} className="font-extrabold text-[#14141A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={key}
          className="font-mono text-[0.875em] px-1.5 py-0.5 bg-[#F7CE38]/40 border-[1.5px] border-[#14141A] rounded-md text-[#14141A]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (isSafeUrl(href)) {
        const isExternal = href.startsWith('http');
        return (
          <a
            key={key}
            href={href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="font-bold text-[#4356D6] underline underline-offset-4 decoration-2 hover:text-[#F46024]"
          >
            {label}
          </a>
        );
      }
      return label;
    }
    return part;
  });
}

export function RichTextRenderer({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={`code-${i}`}
          className="my-6 overflow-x-auto bg-[#14141A] text-[#FFFDF8] border-2 border-[#14141A] rounded-xl shadow-[4px_4px_0_#4356D6] p-5 text-[13px] leading-relaxed font-mono"
        >
          {lang && (
            <div className="text-[11px] font-bold text-[#F7CE38] mb-2 uppercase tracking-wider">
              {lang}
            </div>
          )}
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    // Image with optional caption: ![alt](src "caption")
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]+)")?\)$/);
    if (imgMatch) {
      const [, alt, src, caption] = imgMatch;
      blocks.push(
        <figure key={`img-${i}`} className="my-8">
          <SafeImage
            src={src}
            alt={alt || 'Ilustrasi editorial'}
            className="w-full aspect-[16/9] object-cover border-2 border-[#14141A] rounded-2xl shadow-[4px_4px_0_#14141A]"
          />
          {caption && (
            <figcaption className="mt-2.5 text-xs font-semibold text-[#52525B]">
              {caption}
            </figcaption>
          )}
        </figure>,
      );
      i += 1;
      continue;
    }

    // YouTube embed syntax: [youtube](url)
    const ytMatch = trimmed.match(/^\[youtube\]\(([^)]+)\)$/i);
    if (ytMatch) {
      const videoId = extractYouTubeId(ytMatch[1]);
      if (videoId) {
        blocks.push(
          <div
            key={`yt-${i}`}
            className="my-8 aspect-video w-full border-2 border-[#14141A] rounded-2xl overflow-hidden shadow-[4px_4px_0_#14141A] bg-[#14141A]"
          >
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${videoId}`}
              title="Video tutorial tersemat"
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>,
        );
        i += 1;
        continue;
      }
    }

    // Table
    if (trimmed.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i += 1;
      }
      const parseRow = (row: string) =>
        row
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(tableLines[0]);
      const bodyRows = tableLines.slice(2).map(parseRow);
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-6 overflow-x-auto border-2 border-[#14141A] rounded-xl shadow-[3px_3px_0_#14141A] bg-[#FFFDF8]"
        >
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-[#F7CE38] border-b-2 border-[#14141A]">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="px-4 py-3 font-extrabold text-[#14141A]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#14141A]/20">
              {bodyRows.map((row, ri) => (
                <tr key={ri} className="hover:bg-[#F5F0E6]/70">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-4 py-3 font-medium text-[#14141A]">
                      {renderInline(cell, `tbl-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Headings H1 - H6
    const hMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = hMatch[2].trim();
      const id = slugify(text);
      const classByLevel: Record<number, string> = {
        1: 'font-display text-3xl font-extrabold tracking-tight text-[#14141A] mt-8 mb-4 scroll-mt-24',
        2: 'font-display text-2xl font-extrabold tracking-tight text-[#14141A] mt-9 mb-3 pt-4 border-t-2 border-dashed border-[#4356D6]/40 scroll-mt-24',
        3: 'font-display text-xl font-extrabold text-[#14141A] mt-7 mb-2.5 scroll-mt-24',
        4: 'font-display text-lg font-extrabold text-[#14141A] mt-6 mb-2 scroll-mt-24',
        5: 'font-display text-base font-extrabold text-[#14141A] mt-5 mb-2 scroll-mt-24',
        6: 'font-display text-sm font-bold text-[#52525B] mt-4 mb-1.5 scroll-mt-24',
      };
      const cls = classByLevel[level];
      const nodes = renderInline(text, `h-${i}`);
      if (level === 1) blocks.push(<h1 key={`h-${i}`} id={id} className={cls}>{nodes}</h1>);
      else if (level === 2) blocks.push(<h2 key={`h-${i}`} id={id} className={cls}>{nodes}</h2>);
      else if (level === 3) blocks.push(<h3 key={`h-${i}`} id={id} className={cls}>{nodes}</h3>);
      else if (level === 4) blocks.push(<h4 key={`h-${i}`} id={id} className={cls}>{nodes}</h4>);
      else if (level === 5) blocks.push(<h5 key={`h-${i}`} id={id} className={cls}>{nodes}</h5>);
      else blocks.push(<h6 key={`h-${i}`} id={id} className={cls}>{nodes}</h6>);
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-7 py-4 px-5 border-2 border-[#14141A] rounded-xl bg-[#A6EE9D]/50 shadow-[3px_3px_0_#14141A] text-[15px] font-medium leading-relaxed text-[#14141A]"
        >
          {renderInline(quoteLines.join(' '), `bq-${i}`)}
        </blockquote>,
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-5 space-y-2 pl-5 list-disc text-[16px] leading-[1.7] text-[#14141A]">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `ul-${i}-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-5 space-y-2 pl-5 list-decimal text-[16px] leading-[1.7] text-[#14141A]">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `ol-${i}-${idx}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph
    blocks.push(
      <p key={`p-${i}`} className="my-4 text-[16px] leading-[1.75] text-[#14141A]/90 font-medium">
        {renderInline(trimmed, `p-${i}`)}
      </p>,
    );
    i += 1;
  }

  return <div className="editorial-prose">{blocks}</div>;
}
