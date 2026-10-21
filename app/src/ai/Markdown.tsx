// Small markdown renderer for assistant replies: headings, paragraphs, bold,
// italic, inline code, links (internal paths navigate in-app), unordered and
// ordered lists, tables, blockquotes, fenced blocks (```chart -> recharts).

import { Fragment, type ReactNode } from 'react';
import type { Lang } from '@/data/types';
import { toBanglaDigits } from '@/i18n/digits';
import { ChartBlock, parseChartSpec } from './ChartBlock';

export interface MarkdownProps {
  text: string;
  lang: Lang;
  onNavigate?: (path: string) => void;
  /** While streaming, an unterminated fenced block is shown as a placeholder. */
  streaming?: boolean;
}

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; level: number; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'quote'; text: string }
  | { kind: 'table'; header: string[]; rows: string[][] }
  | { kind: 'code'; lang: string; body: string; closed: boolean }
  | { kind: 'hr' };

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  const flushPara = (buf: string[]) => {
    if (buf.length) blocks.push({ kind: 'p', text: buf.join(' ') });
    buf.length = 0;
  };
  const para: string[] = [];
  while (i < lines.length) {
    const line = lines[i];
    const fence = /^\s*```\s*([\w-]*)\s*$/.exec(line);
    if (fence) {
      flushPara(para);
      const lang = fence[1].toLowerCase();
      const body: string[] = [];
      i++;
      let closed = false;
      while (i < lines.length) {
        if (/^\s*```\s*$/.test(lines[i])) {
          closed = true;
          i++;
          break;
        }
        body.push(lines[i]);
        i++;
      }
      blocks.push({ kind: 'code', lang, body: body.join('\n'), closed });
      continue;
    }
    if (!line.trim()) {
      flushPara(para);
      i++;
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      flushPara(para);
      blocks.push({ kind: 'h', level: h[1].length, text: h[2] });
      i++;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      flushPara(para);
      blocks.push({ kind: 'hr' });
      i++;
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      flushPara(para);
      const header = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ kind: 'table', header, rows });
      continue;
    }
    if (/^\s*[-*•]\s+/.test(line)) {
      flushPara(para);
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        let item = lines[i].replace(/^\s*[-*•]\s+/, '');
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*[-*•]\s+/.test(lines[i]) && !/^\s*\d+[.)]\s+/.test(lines[i])) {
          item += ` ${lines[i].trim()}`;
          i++;
        }
        items.push(item);
      }
      blocks.push({ kind: 'ul', items });
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      flushPara(para);
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        let item = lines[i].replace(/^\s*\d+[.)]\s+/, '');
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*\d+[.)]\s+/.test(lines[i]) && !/^\s*[-*•]\s+/.test(lines[i])) {
          item += ` ${lines[i].trim()}`;
          i++;
        }
        items.push(item);
      }
      blocks.push({ kind: 'ol', items });
      continue;
    }
    if (/^\s*>\s?/.test(line)) {
      flushPara(para);
      const q: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        q.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      blocks.push({ kind: 'quote', text: q.join(' ') });
      continue;
    }
    para.push(line.trim());
    i++;
  }
  flushPara(para);
  return blocks;
}

function splitRow(line: string): string[] {
  const t = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return t.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*|_[^_\s][^_]*_|https?:\/\/[^\s)]+)/g;

function renderInline(text: string, lang: Lang, onNavigate?: (p: string) => void): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  const bn = (s: string) => (lang === 'bn' ? toBanglaDigits(s) : s);
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(<Fragment key={k++}>{bn(text.slice(last, idx))}</Fragment>);
    const tok = m[0];
    if (tok.startsWith('**') || tok.startsWith('__')) out.push(<strong key={k++}>{renderInline(tok.slice(2, -2), lang, onNavigate)}</strong>);
    else if (tok.startsWith('`')) out.push(<code key={k++} className="rounded bg-surface-3 px-1 py-px font-mono text-[0.85em]">{tok.slice(1, -1)}</code>);
    else if (tok.startsWith('[')) {
      const mm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok)!;
      out.push(renderLink(mm[1], mm[2], k++, lang, onNavigate));
    } else if (tok.startsWith('http')) out.push(renderLink(tok, tok, k++, lang, onNavigate));
    else out.push(<em key={k++}>{renderInline(tok.slice(1, -1), lang, onNavigate)}</em>);
    last = idx + tok.length;
  }
  if (last < text.length) out.push(<Fragment key={k++}>{bn(text.slice(last))}</Fragment>);
  return out;
}

function renderLink(label: string, href: string, key: number, lang: Lang, onNavigate?: (p: string) => void) {
  const internal = href.startsWith('/') && !href.startsWith('//');
  const safeExternal = /^https?:\/\//i.test(href);
  if (!internal && !safeExternal) return <Fragment key={key}>{label}</Fragment>;
  if (internal && onNavigate) {
    return (
      <a
        key={key}
        href={href}
        className="font-medium text-link underline underline-offset-2 hover:text-brand-hover"
        onClick={(e) => {
          e.preventDefault();
          onNavigate(href);
        }}
      >
        {renderInline(label, lang)}
      </a>
    );
  }
  return (
    <a key={key} href={href} target={internal ? undefined : '_blank'} rel={internal ? undefined : 'noopener noreferrer'} className="font-medium text-link underline underline-offset-2">
      {renderInline(label, lang)}
    </a>
  );
}

export function Markdown({ text, lang, onNavigate, streaming }: MarkdownProps) {
  const blocks = parseBlocks(text);
  return (
    <div className="ai-md space-y-2 text-sm leading-relaxed text-text [overflow-wrap:anywhere]">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'h': {
            const cls = b.level <= 2 ? 'text-base font-semibold' : 'text-sm font-semibold';
            return (
              <p key={i} className={`${cls} font-display text-text`}>
                {renderInline(b.text, lang, onNavigate)}
              </p>
            );
          }
          case 'p':
            return <p key={i}>{renderInline(b.text, lang, onNavigate)}</p>;
          case 'ul':
            return (
              <ul key={i} className="list-disc space-y-1 pl-5">
                {b.items.map((it, j) => (
                  <li key={j}>{renderInline(it, lang, onNavigate)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={i} className="list-decimal space-y-1 pl-5">
                {b.items.map((it, j) => (
                  <li key={j}>{renderInline(it, lang, onNavigate)}</li>
                ))}
              </ol>
            );
          case 'quote':
            return (
              <blockquote key={i} className="border-l-2 border-brand/50 pl-3 text-text-2">
                {renderInline(b.text, lang, onNavigate)}
              </blockquote>
            );
          case 'hr':
            return <hr key={i} className="border-line" />;
          case 'table':
            return (
              <div key={i} className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[280px] border-collapse text-xs">
                  <thead className="bg-surface-2 text-left text-text-2">
                    <tr>
                      {b.header.map((h, j) => (
                        <th key={j} className="px-2 py-1.5 font-medium">
                          {renderInline(h, lang, onNavigate)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j} className="border-t border-line">
                        {r.map((c, c2) => (
                          <td key={c2} className="px-2 py-1.5 align-top tabular">
                            {renderInline(c, lang, onNavigate)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'code': {
            if (b.lang === 'chart') {
              if (!b.closed && streaming) return <ChartPlaceholder key={i} lang={lang} />;
              const spec = parseChartSpec(b.body);
              if (spec) return <ChartBlock key={i} spec={spec} lang={lang} />;
              return null;
            }
            return (
              <pre key={i} className="overflow-x-auto rounded-md bg-surface-3 p-2 font-mono text-xs">
                {b.body}
              </pre>
            );
          }
          default:
            return null;
        }
      })}
    </div>
  );
}

function ChartPlaceholder({ lang }: { lang: Lang }) {
  return (
    <div className="my-2 flex h-24 items-center justify-center rounded-lg border border-dashed border-line bg-surface-2/60 text-xs text-text-3" aria-busy>
      {lang === 'bn' ? 'চার্ট তৈরি হচ্ছে…' : 'Drawing chart…'}
    </div>
  );
}
