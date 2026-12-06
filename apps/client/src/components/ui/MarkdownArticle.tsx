'use client';

import React from 'react';
import Link from 'next/link';

interface MarkdownArticleProps {
  content: string;
}

function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-bold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic text-slate-700">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[0.85em] text-amber-800"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeHref(linkMatch[2])) {
        const [, label, url] = linkMatch;
        const isInternal = url.startsWith('/');
        nodes.push(
          isInternal ? (
            <Link
              key={key}
              href={url}
              className="font-semibold text-amber-700 underline decoration-amber-400/60 underline-offset-2 hover:text-amber-800"
            >
              {label}
            </Link>
          ) : (
            <a
              key={key}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-700 underline decoration-amber-400/60 underline-offset-2 hover:text-amber-800"
            >
              {label}
            </a>
          )
        );
      } else {
        nodes.push(token);
      }
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function parseTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(trimmed);
}

export function MarkdownArticle({ content }: MarkdownArticleProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // consume closing ```
      blocks.push(
        <pre
          key={`code-${blocks.length}`}
          className="rounded-xl bg-zinc-950 text-zinc-100 p-4 overflow-x-auto text-xs sm:text-sm font-mono border border-zinc-800"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${blocks.length}`} className="border-slate-200 my-4" />);
      i++;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const key = `h-${blocks.length}`;
      if (level === 1) {
        blocks.push(
          <h2 key={key} className="text-xl sm:text-2xl font-black text-slate-900 pt-2">
            {renderInline(text, key)}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h2
            key={key}
            className="text-lg sm:text-xl font-extrabold text-slate-900 pt-3 border-t border-slate-100 first:border-t-0 first:pt-0"
          >
            {renderInline(text, key)}
          </h2>
        );
      } else {
        blocks.push(
          <h3 key={key} className="text-base sm:text-lg font-bold text-slate-800 pt-2">
            {renderInline(text, key)}
          </h3>
        );
      }
      i++;
      continue;
    }

    // Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableCells(trimmed);
      i += 2; // skip header & separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim()) {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      const key = `tbl-${blocks.length}`;
      blocks.push(
        <div
          key={key}
          className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50/50"
        >
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200">
                {headers.map((h, hIdx) => (
                  <th key={`${key}-h-${hIdx}`} className="px-4 py-2.5 font-bold text-slate-900">
                    {renderInline(h, `${key}-h-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {rows.map((row, rIdx) => (
                <tr key={`${key}-r-${rIdx}`} className="hover:bg-amber-50/30">
                  {headers.map((_, cIdx) => (
                    <td key={`${key}-r-${rIdx}-c-${cIdx}`} className="px-4 py-2.5 text-slate-700">
                      {renderInline(row[cIdx] ?? '', `${key}-r-${rIdx}-c-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const key = `bq-${blocks.length}`;
      blocks.push(
        <blockquote
          key={key}
          className="rounded-xl bg-amber-50/80 border border-amber-200 border-l-4 border-l-amber-500 px-4 py-3 text-xs sm:text-sm text-amber-950 space-y-1.5"
        >
          {quoteLines.map((qLine, qIdx) => (
            <p key={`${key}-${qIdx}`}>{renderInline(qLine, `${key}-${qIdx}`)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^([-*•])\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^([-*•])\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^([-*•])\s+/, ''));
        i++;
      }
      const key = `ul-${blocks.length}`;
      blocks.push(
        <ul key={key} className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-slate-700">
          {items.map((itemText, idx) => (
            <li key={`${key}-${idx}`} className="leading-relaxed">
              {renderInline(itemText, `${key}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      const key = `ol-${blocks.length}`;
      blocks.push(
        <ol key={key} className="list-decimal pl-5 space-y-1.5 text-sm sm:text-base text-slate-700">
          {items.map((itemText, idx) => (
            <li key={`${key}-${idx}`} className="leading-relaxed">
              {renderInline(itemText, `${key}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (collect contiguous plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().startsWith('```') &&
      !/^([-*•])\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^---+$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    const key = `p-${blocks.length}`;
    blocks.push(
      <p key={key} className="text-sm sm:text-base text-slate-700 leading-relaxed">
        {renderInline(paraLines.join(' '), key)}
      </p>
    );
  }

  return <div className="space-y-4">{blocks}</div>;
}
