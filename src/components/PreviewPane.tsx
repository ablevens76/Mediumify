import React from 'react';
import { Clock, ShieldAlert, BookOpen, Newspaper, Terminal } from 'lucide-react';
import type {
  BlockNode,
  EditorialAnalysis,
  InlineNode,
  ListItemNode,
  TypographyPreset,
} from '../types.ts';

interface PreviewPaneProps {
  analysis: EditorialAnalysis;
  preset: TypographyPreset;
  onChangePreset: (preset: TypographyPreset) => void;
}

const PRESET_OPTIONS: Array<{ id: TypographyPreset; label: string; icon: React.ReactNode }> = [
  { id: 'editorial', label: 'Editorial Serif', icon: <BookOpen size={13} /> },
  { id: 'technical', label: 'Crisp Technical', icon: <Terminal size={13} /> },
  { id: 'newsletter', label: 'Newsletter', icon: <Newspaper size={13} /> },
];

function renderInlines(nodes: InlineNode[], keyPrefix: string): React.ReactNode[] {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case 'text':
        return <React.Fragment key={key}>{node.value}</React.Fragment>;
      case 'strong':
        return <strong key={key}>{renderInlines(node.children, key)}</strong>;
      case 'em':
        return <em key={key}>{renderInlines(node.children, key)}</em>;
      case 'strike':
        return <del key={key}>{renderInlines(node.children, key)}</del>;
      case 'code':
        return (
          <code
            key={key}
            className="rounded bg-[#f0ebe1] px-1.5 py-0.5 font-mono-code text-[0.86em] text-[#8e2d19]"
          >
            {node.value}
          </code>
        );
      case 'break':
        return <br key={key} />;
      case 'link':
        if (node.isUnsafe || !node.href) {
          return (
            <span
              key={key}
              className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-50 px-1.5 py-0.5 text-[0.88em] text-rose-800 line-through"
              title="Unsafe URL scheme neutralized"
            >
              <ShieldAlert size={12} />
              {renderInlines(node.children, key)}
            </span>
          );
        }
        return (
          <a
            key={key}
            href={node.href}
            title={node.title}
            rel={node.isExternal ? 'noopener noreferrer nofollow' : undefined}
            target={node.isExternal ? '_blank' : undefined}
            className="text-[#a63b24] underline decoration-[#c84b31]/50 underline-offset-4 hover:decoration-[#c84b31]"
          >
            {renderInlines(node.children, key)}
          </a>
        );
      case 'image':
        if (node.isUnsafe || !node.src) {
          return (
            <span
              key={key}
              className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-50 px-2 py-0.5 text-xs text-rose-800"
            >
              <ShieldAlert size={12} />
              Blocked unsafe image: {node.alt || 'untitled'}
            </span>
          );
        }
        return (
          <img
            key={key}
            src={node.src}
            alt={node.alt}
            title={node.title}
            loading="lazy"
            className="my-2 max-w-full rounded-lg border border-[#dfd8cb]"
          />
        );
    }
  });
}

function renderListItems(items: ListItemNode[], keyPrefix: string): React.ReactNode {
  return items.map((item, idx) => {
    const key = `${keyPrefix}-${idx}`;
    return (
      <li key={key} className="leading-relaxed">
        {typeof item.checked === 'boolean' && (
          <input
            type="checkbox"
            checked={item.checked}
            readOnly
            aria-label={item.checked ? 'Completed task' : 'Open task'}
            className="mr-2 align-middle accent-[#c84b31]"
          />
        )}
        {renderInlines(item.children, key)}
        {item.subItems && item.subItems.length > 0 && (
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {renderListItems(item.subItems, `${key}-sub`)}
          </ul>
        )}
      </li>
    );
  });
}

function renderBlock(block: BlockNode, idx: number, preset: TypographyPreset): React.ReactNode {
  const key = `blk-${idx}`;
  const headingFont =
    preset === 'editorial'
      ? 'font-sans tracking-tight'
      : preset === 'newsletter'
        ? 'font-editorial text-[#9e351f]'
        : 'font-sans tracking-tight';

  switch (block.type) {
    case 'heading': {
      const children = renderInlines(block.children, key);
      const badge = block.inferred ? (
        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 align-middle font-mono-code text-[10px] font-medium uppercase tracking-wide text-amber-800">
          inferred
        </span>
      ) : null;
      if (block.depth === 1) {
        return (
          <h1
            key={key}
            id={block.slug}
            className={`mb-4 mt-2 text-3xl font-bold leading-tight text-[#171614] sm:text-4xl ${
              preset === 'technical' ? 'font-sans tracking-tight' : 'font-editorial'
            }`}
          >
            {children}
            {badge}
          </h1>
        );
      }
      if (block.depth === 2) {
        return (
          <h2
            key={key}
            id={block.slug}
            className={`mb-3 mt-9 text-2xl font-bold leading-snug text-[#171614] ${headingFont}`}
          >
            {children}
            {badge}
          </h2>
        );
      }
      if (block.depth === 3) {
        return (
          <h3 key={key} id={block.slug} className={`mb-2.5 mt-7 text-xl font-bold text-[#171614] ${headingFont}`}>
            {children}
            {badge}
          </h3>
        );
      }
      return (
        <h4 key={key} id={block.slug} className={`mb-2 mt-5 text-base font-bold text-[#171614] ${headingFont}`}>
          {children}
          {badge}
        </h4>
      );
    }
    case 'paragraph':
      return (
        <p key={key} className="mb-5 text-[#25221e]">
          {renderInlines(block.children, key)}
        </p>
      );
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className={`my-7 border-l-[3px] pl-5 italic text-[#4c453c] ${
            preset === 'technical'
              ? 'border-blue-600'
              : preset === 'newsletter'
                ? 'border-[#c84b31] bg-[#faf4ea] py-3 pr-4 rounded-r-lg'
                : 'border-[#171614] font-editorial text-[1.08em]'
          }`}
        >
          {block.blocks.map((inner, innerIdx) => renderBlock(inner, innerIdx, preset))}
        </blockquote>
      );
    case 'code':
      return (
        <div key={key} className="my-6 overflow-hidden rounded-xl border border-[#2c2a26] bg-[#141311] shadow-sm">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-1.5 font-mono-code text-[11px] uppercase tracking-wider text-[#b7afa1]">
            <span>{block.language || 'plain text'}</span>
            <span>{block.lineCount} lines</span>
          </div>
          <pre className="editorial-scroll overflow-x-auto p-4 font-mono-code text-[13px] leading-relaxed text-[#f2ede4]">
            <code>{block.value}</code>
          </pre>
        </div>
      );
    case 'list':
      return block.ordered ? (
        <ol key={key} start={block.start} className="mb-5 list-decimal space-y-2 pl-6 text-[#25221e]">
          {renderListItems(block.items, key)}
        </ol>
      ) : (
        <ul key={key} className="mb-5 list-disc space-y-2 pl-6 text-[#25221e]">
          {renderListItems(block.items, key)}
        </ul>
      );
    case 'table':
      return (
        <div key={key} className="editorial-scroll my-6 overflow-x-auto rounded-lg border border-[#dfd8cb]">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-[#f4efe5]">
              <tr>
                {block.header.map((cell, cIdx) => {
                  const align = block.align[cIdx] ?? 'left';
                  return (
                    <th
                      key={`${key}-h-${cIdx}`}
                      style={{ textAlign: align }}
                      className="border-b border-[#dfd8cb] px-3.5 py-2.5 font-semibold text-[#171614]"
                    >
                      {renderInlines(cell, `${key}-h-${cIdx}`)}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rIdx) => (
                <tr key={`${key}-r-${rIdx}`} className="even:bg-[#fbf9f5]">
                  {row.map((cell, cIdx) => {
                    const align = block.align[cIdx] ?? 'left';
                    return (
                      <td
                        key={`${key}-r-${rIdx}-c-${cIdx}`}
                        style={{ textAlign: align }}
                        className="border-b border-[#ece5d8] px-3.5 py-2 text-[#2d2924]"
                      >
                        {renderInlines(cell, `${key}-r-${rIdx}-c-${cIdx}`)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'image':
      if (block.isUnsafe || !block.src) {
        return (
          <figure
            key={key}
            className="my-6 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
          >
            <div className="flex items-center gap-2 font-semibold">
              <ShieldAlert size={16} />
              <span>Unsafe image URL blocked</span>
            </div>
            <figcaption className="mt-1 text-xs opacity-80">
              Alt text: {block.alt || '(missing)'}
            </figcaption>
          </figure>
        );
      }
      return (
        <figure key={key} className="my-7">
          <img
            src={block.src}
            alt={block.alt}
            title={block.title}
            loading="lazy"
            className="w-full rounded-xl border border-[#dfd8cb] object-cover"
          />
          {block.alt && (
            <figcaption className="mt-2 text-center text-xs text-[#5b554c]">
              {block.alt}
            </figcaption>
          )}
        </figure>
      );
    case 'hr':
      return (
        <div key={key} className="my-9 flex items-center justify-center gap-3 text-[#b3a895]" aria-hidden="true">
          <span className="h-1 w-1 rounded-full bg-current" />
          <span className="h-1 w-1 rounded-full bg-current" />
          <span className="h-1 w-1 rounded-full bg-current" />
        </div>
      );
  }
}

export const PreviewPane: React.FC<PreviewPaneProps> = ({ analysis, preset, onChangePreset }) => {
  const { metadata, document, readability, topics } = analysis;

  // Avoid duplicate H1 when the parsed body already starts with the matching title
  const firstIsSameH1 =
    document.blocks[0]?.type === 'heading' &&
    document.blocks[0].depth === 1 &&
    document.blocks[0].text.trim().toLowerCase() === metadata.title.trim().toLowerCase();

  const bodySurfaceClass =
    preset === 'editorial'
      ? 'bg-white font-editorial text-[18.5px] leading-[1.78]'
      : preset === 'newsletter'
        ? 'bg-[#fcf9f3] font-editorial text-[17px] leading-[1.72]'
        : 'bg-white font-sans text-[16px] leading-[1.68]';

  const measureClass = preset === 'newsletter' ? 'max-w-[600px]' : 'max-w-[700px]';

  return (
    <section
      aria-label="Live Publication Preview"
      className="print-only-article flex h-full min-h-[540px] flex-col overflow-hidden rounded-2xl border border-[#dfd8cb] bg-white shadow-sm"
    >
      {/* Typography Preset Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#ece5d8] bg-[#fbf9f5] px-4 py-2">
        <span className="text-xs font-semibold text-[#5b554c]">Live Preview · Safe AST</span>
        <div className="flex items-center gap-1 rounded-lg border border-[#dfd8cb] bg-[#ece5d8]/70 p-0.5">
          {PRESET_OPTIONS.map((opt) => {
            const active = preset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangePreset(opt.id)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-all ${
                  active ? 'bg-white text-[#171614] shadow-sm' : 'text-[#5b554c] hover:text-[#171614]'
                }`}
                aria-pressed={active}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Rendered Article */}
      <div className={`editorial-scroll flex-1 overflow-y-auto px-6 py-8 sm:px-10 ${bodySurfaceClass}`}>
        <article className={`mx-auto ${measureClass}`}>
          {!firstIsSameH1 && (
            <h1
              className={`mb-3 text-3xl font-bold leading-tight text-[#171614] sm:text-4xl ${
                preset === 'technical' ? 'font-sans tracking-tight' : 'font-editorial'
              }`}
            >
              {metadata.title}
            </h1>
          )}

          {metadata.subtitle && !firstIsSameH1 && (
            <p className="mb-5 text-lg leading-snug text-[#5b554c]">{metadata.subtitle}</p>
          )}

          {/* Byline bar */}
          <div className="mb-7 flex flex-wrap items-center justify-between gap-3 border-y border-[#ece5d8] py-3.5 font-sans text-xs text-[#5b554c]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#c84b31] text-xs font-bold text-white">
                {(metadata.author.charAt(0) || 'A').toUpperCase()}
              </div>
              <div>
                <div className="font-semibold text-[#171614]">
                  {metadata.author}
                  {metadata.handle && <span className="ml-1.5 font-normal text-[#5b554c]">{metadata.handle}</span>}
                </div>
                <div>{metadata.date}</div>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#f4efe5] px-2.5 py-1 font-medium text-[#171614]">
              <Clock size={12} />
              <span>{readability.readingTime.minutes} min read</span>
            </div>
          </div>

          {/* Safe React AST Body */}
          <div>
            {document.blocks.length === 0 ? (
              <p className="py-16 text-center font-sans text-sm text-[#8d8476]">
                Start typing or load a sample essay to preview formatted typography.
              </p>
            ) : (
              document.blocks.map((block, idx) => renderBlock(block, idx, preset))
            )}
          </div>

          {/* Topic chips */}
          {topics.selectedTopics.length > 0 && (
            <footer className="mt-10 border-t border-[#ece5d8] pt-5 font-sans">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#5b554c]">
                Suggested Discovery Topics
              </div>
              <div className="flex flex-wrap gap-2">
                {topics.selectedTopics.map((topic) => (
                  <span
                    key={topic}
                    className="rounded-full border border-[#dfd8cb] bg-[#f6f2ea] px-3 py-1 text-xs font-medium text-[#171614]"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            </footer>
          )}
        </article>
      </div>
    </section>
  );
};
