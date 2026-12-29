import React, { useRef, useState } from 'react';
import {
  Bold,
  ChevronDown,
  ChevronUp,
  Code,
  FileUp,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  Quote,
  RotateCcw,
  SlidersHorizontal,
  Table2,
} from 'lucide-react';
import type { ArticleMetadataInput, SampleArticle } from '../types.ts';

interface EditorPaneProps {
  markdown: string;
  onChangeMarkdown: (val: string) => void;
  metadata: ArticleMetadataInput;
  onChangeMetadata: (patch: Partial<ArticleMetadataInput>) => void;
  samples: SampleArticle[];
  onLoadSample: (sample: SampleArticle) => void;
  onClearDraft: () => void;
  derivedTitle: string;
  truncated: boolean;
}

export const EditorPane: React.FC<EditorPaneProps> = ({
  markdown,
  onChangeMarkdown,
  metadata,
  onChangeMetadata,
  samples,
  onLoadSample,
  onClearDraft,
  derivedTitle,
  truncated,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [metaOpen, setMetaOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = markdown.slice(start, end) || placeholder;
    const next = `${markdown.slice(0, start)}${before}${selected}${after}${markdown.slice(end)}`;
    onChangeMarkdown(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + before.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  };

  const handleFile = async (file: File) => {
    const allowed = /\.(md|markdown|txt)$/i.test(file.name);
    if (!allowed) {
      setImportNotice('Supported formats: .md, .markdown, or .txt');
      return;
    }
    if (file.size > 1_000_000) {
      setImportNotice('File exceeds 1 MB limit — paste a shorter excerpt.');
      return;
    }
    const text = await file.text();
    onChangeMarkdown(text);
    setImportNotice(`Loaded "${file.name}" (${text.length.toLocaleString()} chars)`);
    window.setTimeout(() => setImportNotice(null), 3500);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      void handleFile(file);
    }
  };

  return (
    <section
      aria-label="Markdown Draft Editor"
      className={`no-print flex h-full min-h-[540px] flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-colors ${
        isDragging ? 'border-[#c84b31] ring-2 ring-[#c84b31]/30' : 'border-[#dfd8cb]'
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ece5d8] bg-[#fbf9f5] px-3 py-2">
        <div className="flex flex-wrap items-center gap-0.5">
          <button
            type="button"
            onClick={() => insertSnippet('\n## ', '', 'Section heading')}
            className="rounded-lg p-1.5 text-[#5b554c] hover:bg-[#ece5d8] hover:text-[#171614]"
            title="Insert H2 Heading"
            aria-label="Insert H2 Heading"
          >
            <Heading2 size={15} />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('**', '**', 'bold text')}
            className="rounded-lg p-1.5 text-[#5b554c] hover:bg-[#ece5d8] hover:text-[#171614]"
            title="Bold"
            aria-label="Bold"
          >
            <Bold size={15} />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('*', '*', 'italic text')}
            className="rounded-lg p-1.5 text-[#5b554c] hover:bg-[#ece5d8] hover:text-[#171614]"
            title="Italic"
            aria-label="Italic"
          >
            <Italic size={15} />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('\n> ', '', 'Memorable insight worth quoting.')}
            className="rounded-lg p-1.5 text-[#5b554c] hover:bg-[#ece5d8] hover:text-[#171614]"
            title="Blockquote"
            aria-label="Blockquote"
          >
            <Quote size={15} />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('\n- ', '', 'Key point')}
            className="rounded-lg p-1.5 text-[#5b554c] hover:bg-[#ece5d8] hover:text-[#171614]"
            title="Bullet List"
            aria-label="Bullet List"
          >
            <List size={15} />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('[', '](https://example.com)', 'descriptive link')}
            className="rounded-lg p-1.5 text-[#5b554c] hover:bg-[#ece5d8] hover:text-[#171614]"
            title="Insert Link"
            aria-label="Insert Link"
          >
            <Link2 size={15} />
          </button>
          <button
            type="button"
            onClick={() =>
              insertSnippet('\n![', '](https://example.com/diagram.png)\n', 'Descriptive diagram alt text')
            }
            className="rounded-lg p-1.5 text-[#5b554c] hover:bg-[#ece5d8] hover:text-[#171614]"
            title="Insert Image"
            aria-label="Insert Image"
          >
            <ImagePlus size={15} />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('\n```ts\n', '\n```\n', 'const hello = "world";')}
            className="rounded-lg p-1.5 text-[#5b554c] hover:bg-[#ece5d8] hover:text-[#171614]"
            title="Code Block"
            aria-label="Code Block"
          >
            <Code size={15} />
          </button>
          <button
            type="button"
            onClick={() =>
              insertSnippet(
                '\n| Metric | Value | Note |\n| :--- | :---: | ---: |\n| Example | 100% | Offline |\n',
              )
            }
            className="rounded-lg p-1.5 text-[#5b554c] hover:bg-[#ece5d8] hover:text-[#171614]"
            title="Insert Table"
            aria-label="Insert Table"
          >
            <Table2 size={15} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label className="sr-only" htmlFor="sample-select">
            Load sample article
          </label>
          <select
            id="sample-select"
            defaultValue=""
            onChange={(e) => {
              const found = samples.find((s) => s.id === e.target.value);
              if (found) onLoadSample(found);
              e.target.value = '';
            }}
            className="rounded-lg border border-[#dfd8cb] bg-white px-2 py-1 text-xs font-medium text-[#171614]"
          >
            <option value="" disabled>
              Load sample…
            </option>
            {samples.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#dfd8cb] bg-white px-2 py-1 text-xs font-medium text-[#171614] hover:bg-[#ece5d8]"
          >
            <FileUp size={13} />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={onClearDraft}
            className="rounded-lg border border-[#dfd8cb] bg-white p-1.5 text-[#5b554c] hover:bg-rose-50 hover:text-rose-700"
            title="Clear draft"
            aria-label="Clear draft"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>

      {/* Collapsible Metadata Overrides */}
      <div className="border-b border-[#ece5d8] bg-[#f9f6f0]">
        <button
          type="button"
          onClick={() => setMetaOpen((prev) => !prev)}
          className="flex w-full items-center justify-between px-4 py-2 text-xs font-semibold text-[#5b554c] hover:text-[#171614]"
          aria-expanded={metaOpen}
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal size={13} />
            <span>Metadata, Author &amp; Reading Speed ({metadata.wpm} WPM)</span>
          </span>
          {metaOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {metaOpen && (
          <div className="grid grid-cols-1 gap-3 border-t border-[#ece5d8] px-4 py-3 sm:grid-cols-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5b554c]">
              Title Override
              <input
                type="text"
                value={metadata.title}
                onChange={(e) => onChangeMetadata({ title: e.target.value })}
                placeholder={derivedTitle}
                className="mt-1 w-full rounded-lg border border-[#dfd8cb] bg-white px-2.5 py-1.5 text-xs font-normal normal-case text-[#171614]"
              />
            </label>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5b554c]">
              Subtitle / Meta Description
              <input
                type="text"
                value={metadata.subtitle}
                onChange={(e) => onChangeMetadata({ subtitle: e.target.value })}
                placeholder="100–160 chars ideal for SERP snippets"
                className="mt-1 w-full rounded-lg border border-[#dfd8cb] bg-white px-2.5 py-1.5 text-xs font-normal normal-case text-[#171614]"
              />
            </label>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5b554c]">
              Author Name
              <input
                type="text"
                value={metadata.author}
                onChange={(e) => onChangeMetadata({ author: e.target.value })}
                placeholder="Aaron Blevens"
                className="mt-1 w-full rounded-lg border border-[#dfd8cb] bg-white px-2.5 py-1.5 text-xs font-normal normal-case text-[#171614]"
              />
            </label>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5b554c]">
              Handle / Byline Tag
              <input
                type="text"
                value={metadata.handle}
                onChange={(e) => onChangeMetadata({ handle: e.target.value })}
                placeholder="@ablevens76"
                className="mt-1 w-full rounded-lg border border-[#dfd8cb] bg-white px-2.5 py-1.5 text-xs font-normal normal-case text-[#171614]"
              />
            </label>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5b554c]">
              Custom Topics (comma-separated)
              <input
                type="text"
                value={metadata.customTags}
                onChange={(e) => onChangeMetadata({ customTags: e.target.value })}
                placeholder="TypeScript, Architecture, Writing"
                className="mt-1 w-full rounded-lg border border-[#dfd8cb] bg-white px-2.5 py-1.5 text-xs font-normal normal-case text-[#171614]"
              />
            </label>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5b554c]">
              Canonical URL (optional HTTPS)
              <input
                type="url"
                value={metadata.canonicalUrl}
                onChange={(e) => onChangeMetadata({ canonicalUrl: e.target.value })}
                placeholder="https://example.com/posts/my-article"
                className="mt-1 w-full rounded-lg border border-[#dfd8cb] bg-white px-2.5 py-1.5 text-xs font-normal normal-case text-[#171614]"
              />
            </label>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5b554c]">
              Publish Date
              <input
                type="date"
                value={metadata.date}
                onChange={(e) => onChangeMetadata({ date: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#dfd8cb] bg-white px-2.5 py-1.5 text-xs font-normal normal-case text-[#171614]"
              />
            </label>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5b554c]">
              Reading Speed: {metadata.wpm} WPM (Brysbaert default: 238)
              <input
                type="range"
                min={140}
                max={340}
                step={2}
                value={metadata.wpm}
                onChange={(e) => onChangeMetadata({ wpm: Number(e.target.value) })}
                className="mt-2 w-full accent-[#c84b31]"
              />
            </label>
          </div>
        )}
      </div>

      {importNotice && (
        <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-medium text-emerald-900">
          {importNotice}
        </div>
      )}

      {truncated && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-900">
          Draft exceeds 500,000 characters — analysis is bounded to the first 500,000 characters for browser safety.
        </div>
      )}

      {/* Textarea */}
      <label className="sr-only" htmlFor="draft-editor">
        Article Markdown or plain text
      </label>
      <textarea
        id="draft-editor"
        ref={textareaRef}
        value={markdown}
        onChange={(e) => onChangeMarkdown(e.target.value)}
        placeholder="Paste Markdown or plain text here (or drag & drop a .md / .txt file)..."
        spellCheck={true}
        className="editorial-scroll w-full flex-1 resize-none bg-white p-5 font-mono-code text-[13.5px] leading-relaxed text-[#171614] placeholder:text-[#a2998b] focus:outline-none"
      />

      <div className="flex items-center justify-between border-t border-[#ece5d8] bg-[#fbf9f5] px-4 py-2 text-[11px] text-[#5b554c]">
        <span>Supports GFM tables, fenced code, frontmatter, task lists &amp; plain-text heading inference.</span>
        <span className="font-mono-code">{markdown.length.toLocaleString()} chars</span>
      </div>
    </section>
  );
};
