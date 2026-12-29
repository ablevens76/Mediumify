import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileJson,
  FileText,
  Image as ImageIcon,
  Printer,
  X,
} from 'lucide-react';
import type {
  CoverAspectId,
  CoverPatternId,
  CoverThemeId,
  EditorialAnalysis,
  PlatformId,
  TypographyPreset,
} from '../types.ts';
import {
  buildEditorialJsonReport,
  buildPackagedMarkdown,
  buildPlainTextExport,
} from '../core/frontmatter.ts';
import { renderSanitizedHtmlFragment, renderStandaloneHtmlDocument } from '../core/html.ts';
import { COVER_ASPECTS, generateCoverCardSvg } from '../core/ogCard.ts';
import { slugifyFilename } from '../core/security.ts';
import { copyPlainText, copyRichHtml, downloadTextFile } from '../utils/browser.ts';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  analysis: EditorialAnalysis;
  preset: TypographyPreset;
  coverTheme: CoverThemeId;
  coverPattern: CoverPatternId;
  coverAspect: CoverAspectId;
  coverKicker: string;
}

const PLATFORMS: Array<{ id: PlatformId; label: string; note: string }> = [
  { id: 'medium', label: 'Medium', note: 'Paste Rich HTML directly into Medium editor; max 5 topics.' },
  { id: 'substack', label: 'Substack', note: 'Paste Rich HTML directly into Substack composer.' },
  { id: 'devto', label: 'Dev.to', note: 'Markdown + YAML frontmatter (max 4 lowercase tags, H1 stripped).' },
  { id: 'hugo', label: 'Hugo', note: 'Markdown + Hugo YAML frontmatter (draft: true, readingTime).' },
  { id: 'jekyll', label: 'Jekyll', note: 'Markdown + layout: post YAML frontmatter.' },
  { id: 'hashnode', label: 'Hashnode', note: 'Markdown + kebab-case slugs & canonical metadata.' },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  analysis,
  preset,
  coverTheme,
  coverPattern,
  coverAspect,
  coverKicker,
}) => {
  const [platform, setPlatform] = useState<PlatformId>('devto');
  const [feedback, setFeedback] = useState<string | null>(null);

  const fileBase = slugifyFilename(analysis.metadata.title);
  const dims = COVER_ASPECTS[coverAspect];

  const htmlFragment = useMemo(
    () => renderSanitizedHtmlFragment(analysis.document.blocks, analysis.metadata, true),
    [analysis],
  );

  const packagedMarkdown = useMemo(
    () => buildPackagedMarkdown(analysis, platform),
    [analysis, platform],
  );

  const jsonReport = useMemo(() => buildEditorialJsonReport(analysis), [analysis]);

  const coverSvg = useMemo(
    () =>
      generateCoverCardSvg({
        title: analysis.metadata.title,
        subtitle: analysis.metadata.subtitle,
        author: analysis.metadata.author,
        handle: analysis.metadata.handle,
        kicker: coverKicker,
        readingTimeMinutes: analysis.readability.readingTime.minutes,
        tags: analysis.topics.selectedTopics.slice(0, 3),
        theme: coverTheme,
        pattern: coverPattern,
        aspect: coverAspect,
      }),
    [analysis, coverAspect, coverKicker, coverPattern, coverTheme],
  );

  if (!open) return null;

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const handleCopyRich = async () => {
    const mode = await copyRichHtml(htmlFragment, analysis.document.plainTextProse);
    if (mode === 'rich') flash('Copied Rich HTML + plain text — paste directly into Medium or Substack!');
    else if (mode === 'plain') flash('Copied clean HTML markup to clipboard.');
    else flash('Clipboard blocked by browser — download the HTML file instead.');
  };

  const handleDownloadStandaloneHtml = () => {
    const doc = renderStandaloneHtmlDocument(
      analysis.document.blocks,
      analysis.metadata,
      preset,
      analysis.topics.selectedTopics,
    );
    downloadTextFile(doc, `${fileBase}.html`, 'text/html;charset=utf-8');
    flash(`Downloaded ${fileBase}.html`);
  };

  const handleCopyMarkdown = async () => {
    const ok = await copyPlainText(packagedMarkdown);
    flash(ok ? `Copied ${platform} Markdown with YAML frontmatter!` : 'Clipboard unavailable.');
  };

  const handleDownloadMarkdown = () => {
    downloadTextFile(packagedMarkdown, `${fileBase}-${platform}.md`, 'text/markdown;charset=utf-8');
    flash(`Downloaded ${fileBase}-${platform}.md`);
  };

  const handleDownloadSvg = () => {
    downloadTextFile(
      coverSvg,
      `${fileBase}-cover-${dims.width}x${dims.height}.svg`,
      'image/svg+xml;charset=utf-8',
    );
    flash(`Downloaded ${fileBase}-cover-${dims.width}x${dims.height}.svg`);
  };

  const handleDownloadJson = () => {
    downloadTextFile(jsonReport, `${fileBase}-editorial-report.json`, 'application/json;charset=utf-8');
    flash(`Downloaded ${fileBase}-editorial-report.json`);
  };

  const handleDownloadTxt = () => {
    downloadTextFile(buildPlainTextExport(analysis), `${fileBase}.txt`, 'text/plain;charset=utf-8');
    flash(`Downloaded ${fileBase}.txt`);
  };

  const handlePrintPdf = () => {
    onClose();
    window.setTimeout(() => window.print(), 120);
  };

  const activePlatformMeta = PLATFORMS.find((p) => p.id === platform);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="editorial-scroll max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#dfd8cb] bg-[#f6f2ea] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#dfd8cb] pb-4">
          <div>
            <h2 id="export-modal-title" className="font-editorial text-2xl font-bold text-[#171614]">
              Export &amp; Multi-Platform Bundle
            </h2>
            <p className="mt-1 text-xs text-[#5b554c]">
              Honest local packaging — Mediumify never fakes API publishing without your authentication.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#5b554c] hover:bg-[#ece5d8] hover:text-[#171614]"
            aria-label="Close export modal"
          >
            <X size={18} />
          </button>
        </div>

        {feedback && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900">
            <Check size={14} />
            <span>{feedback}</span>
          </div>
        )}

        {/* Quick 1-click bundle cards */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#dfd8cb] bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#171614]">
              <Code2 size={16} className="text-[#c84b31]" />
              <span>Medium / Substack Rich Text</span>
            </div>
            <p className="mt-1 text-xs text-[#5b554c]">
              Sanitized semantic HTML + plain text fallback. Paste straight into rich editors.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopyRich()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#171614] px-3 py-1.5 text-xs font-semibold text-[#f6f2ea] hover:bg-[#c84b31]"
              >
                <Copy size={12} /> Copy Rich HTML
              </button>
              <button
                type="button"
                onClick={handleDownloadStandaloneHtml}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd8cb] px-3 py-1.5 text-xs font-semibold text-[#171614] hover:bg-[#f6f2ea]"
              >
                <Download size={12} /> .html
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#dfd8cb] bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#171614]">
              <ImageIcon size={16} className="text-[#c84b31]" />
              <span>Cover Card SVG ({dims.width}×{dims.height})</span>
            </div>
            <p className="mt-1 text-xs text-[#5b554c]">
              Vector-sharp OG header with your active palette, kicker, reading time &amp; tags.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#171614] px-3 py-1.5 text-xs font-semibold text-[#f6f2ea] hover:bg-[#c84b31]"
              >
                <Download size={12} /> Download .svg
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd8cb] px-3 py-1.5 text-xs font-semibold text-[#171614] hover:bg-[#f6f2ea]"
              >
                <Printer size={12} /> Print / PDF
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#dfd8cb] bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#171614]">
              <FileJson size={16} className="text-[#c84b31]" />
              <span>Editorial Report JSON</span>
            </div>
            <p className="mt-1 text-xs text-[#5b554c]">
              Full audit score, Flesch metrics, RAKE/TF-IDF scores, pull quotes &amp; platform tags.
            </p>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#dfd8cb] px-3 py-1.5 text-xs font-semibold text-[#171614] hover:bg-[#f6f2ea]"
            >
              <Download size={12} /> Download .json
            </button>
          </div>

          <div className="rounded-xl border border-[#dfd8cb] bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#171614]">
              <FileText size={16} className="text-[#c84b31]" />
              <span>Clean Plain Text Draft</span>
            </div>
            <p className="mt-1 text-xs text-[#5b554c]">
              Prose-only copy for proofreading, text-to-speech review, or voice-over scripts.
            </p>
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#dfd8cb] px-3 py-1.5 text-xs font-semibold text-[#171614] hover:bg-[#f6f2ea]"
            >
              <Download size={12} /> Download .txt
            </button>
          </div>
        </div>

        {/* Platform YAML Frontmatter Packager */}
        <div className="mt-6 rounded-xl border border-[#dfd8cb] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#171614]">
              Markdown + YAML Frontmatter Packager
            </h3>
            <div className="flex flex-wrap gap-1">
              {PLATFORMS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlatform(p.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    platform === p.id
                      ? 'bg-[#171614] text-[#f6f2ea]'
                      : 'bg-[#f6f2ea] text-[#5b554c] hover:text-[#171614]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {activePlatformMeta && (
            <p className="mt-2 text-xs text-[#5b554c]">{activePlatformMeta.note}</p>
          )}

          <pre className="editorial-scroll mt-3 max-h-56 overflow-auto rounded-lg bg-[#171614] p-3.5 font-mono-code text-[11.5px] leading-relaxed text-[#f2ede4]">
            <code>{packagedMarkdown}</code>
          </pre>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#171614] px-3 py-1.5 text-xs font-semibold text-[#f6f2ea] hover:bg-[#c84b31]"
            >
              <Copy size={12} /> Copy Markdown
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd8cb] px-3 py-1.5 text-xs font-semibold text-[#171614] hover:bg-[#f6f2ea]"
            >
              <Download size={12} /> Download .md
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
