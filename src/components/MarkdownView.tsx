'use client';

import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key++} className="font-semibold text-ink-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className="rounded bg-vellum-300 px-1.5 py-0.5 text-[0.84em] font-medium text-bronze-700"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function MarkdownView({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const prevI = i;
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    if (/^\s*[-*_]{3,}\s*$/.test(line)) {
      blocks.push(<hr key={blocks.length} className="my-3 border-bronze-400/25" />);
      i++;
      continue;
    }

    if (line.trim().startsWith('|') && i + 1 < lines.length && lines[i + 1].includes('---')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i]);
        i++;
      }
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(tableLines[0]);
      const rows = tableLines.slice(2).map(parseRow);
      blocks.push(
        <div key={blocks.length} className="my-3 overflow-x-auto rounded-xl border border-bronze-400/25 bg-vellum-100">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead className="bg-vellum-300/70 text-bronze-700">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="border-b border-bronze-400/20 px-3 py-2 font-semibold">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri} className="border-b border-bronze-400/15 last:border-b-0">
                  {r.map((cell, ci) => (
                    <td key={ci} className="px-3 py-2 text-ink-700">
                      {renderInline(cell)}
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

    const headingMatch = line.trim().match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      if (level === 1) {
        blocks.push(
          <h2 key={blocks.length} className="mt-4 mb-2 font-display text-lg font-bold text-ink-900">
            {renderInline(text)}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h3 key={blocks.length} className="mt-4 mb-1.5 font-display text-base font-bold text-ink-900">
            {renderInline(text)}
          </h3>
        );
      } else if (level === 3) {
        blocks.push(
          <h4 key={blocks.length} className="mt-3.5 mb-1.5 font-serif text-[15px] font-bold text-ink-900">
            {renderInline(text)}
          </h4>
        );
      } else {
        blocks.push(
          <h5 key={blocks.length} className="mt-3 mb-1 font-serif text-sm font-bold text-ink-900">
            {renderInline(text)}
          </h5>
        );
      }
      i++;
      continue;
    }

    if (/^(\s*[-*]|\s*\d+\.)\s+/.test(line)) {
      const items: { text: string; ordered: boolean }[] = [];
      while (i < lines.length && /^(\s*[-*]|\s*\d+\.)\s+/.test(lines[i])) {
        const ordered = /^\s*\d+\./.test(lines[i]);
        items.push({ text: lines[i].replace(/^(\s*[-*]|\s*\d+\.)\s+/, ''), ordered });
        i++;
      }
      const ListTag = items[0]?.ordered ? 'ol' : 'ul';
      blocks.push(
        <ListTag
          key={blocks.length}
          className={`my-2 space-y-1.5 pl-5 text-[14.5px] leading-relaxed text-ink-700 ${
            items[0]?.ordered ? 'list-decimal' : 'list-disc'
          }`}
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item.text)}</li>
          ))}
        </ListTag>
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*#{1,6}\s+/.test(lines[i]) &&
      !/^\s*[-*_]{3,}\s*$/.test(lines[i]) &&
      !lines[i].trim().startsWith('|') &&
      !/^(\s*[-*]|\s*\d+\.)\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push(
        <p key={blocks.length} className="my-2 text-[14.5px] leading-relaxed text-ink-900">
          {renderInline(paraLines.join(' '))}
        </p>
      );
    }
    if (i === prevI) {
      i++;
    }
  }

  return <div className="space-y-0.5">{blocks}</div>;
}
