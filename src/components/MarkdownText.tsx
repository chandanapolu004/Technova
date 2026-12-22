import { Fragment, type ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 font-mono text-[13px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function MarkdownText({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const flushList = (key: string) => {
    if (!listItems.length) return;
    if (listType === 'ol') {
      blocks.push(
        <ol key={key} className="list-decimal pl-5 space-y-1 text-sm leading-relaxed text-slate-700 my-2">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={key} className="list-disc pl-5 space-y-1 text-sm leading-relaxed text-slate-700 my-2">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );
    }
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`list-${index}`);
      return;
    }
    if (line.startsWith('### ')) {
      flushList(`list-${index}`);
      blocks.push(
        <h4 key={`h4-${index}`} className="font-display font-semibold text-sm text-slate-900 mt-3 mb-1">
          {renderInline(line.slice(4))}
        </h4>
      );
      return;
    }
    if (line.startsWith('## ')) {
      flushList(`list-${index}`);
      blocks.push(
        <h3 key={`h3-${index}`} className="font-display font-semibold text-[15px] text-slate-900 mt-3 mb-1">
          {renderInline(line.slice(3))}
        </h3>
      );
      return;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (listType === 'ol') flushList(`list-${index}`);
      listType = 'ul';
      listItems.push(line.slice(2));
      return;
    }
    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (listType === 'ul') flushList(`list-${index}`);
      listType = 'ol';
      listItems.push(olMatch[1]);
      return;
    }
    flushList(`list-${index}`);
    blocks.push(
      <p key={`p-${index}`} className="text-sm leading-relaxed text-slate-700 my-1.5">
        {renderInline(line)}
      </p>
    );
  });

  flushList('list-final');
  return <div className="space-y-0.5">{blocks}</div>;
}
