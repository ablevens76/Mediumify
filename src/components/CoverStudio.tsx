import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileImage, Sparkles } from 'lucide-react';
import type { CoverAspectId, CoverPatternId, CoverThemeId, EditorialAnalysis } from '../types.ts';
import { COVER_ASPECTS, COVER_THEMES, generateCoverCardSvg } from '../core/ogCard.ts';
import { slugifyFilename } from '../core/security.ts';
import { copyPlainText, downloadSvgAsPng, downloadTextFile } from '../utils/browser.ts';

interface CoverStudioProps {
  analysis: EditorialAnalysis;
  theme: CoverThemeId;
  onChangeTheme: (t: CoverThemeId) => void;
  pattern: CoverPatternId;
  onChangePattern: (p: CoverPatternId) => void;
  aspect: CoverAspectId;
  onChangeAspect: (a: CoverAspectId) => void;
  kicker: string;
  onChangeKicker: (k: string) => void;
}

const THEME_LIST = Object.values(COVER_THEMES);
const PATTERN_OPTIONS: Array<{ id: CoverPatternId; label: string }> = [
  { id: 'grid', label: 'Drafting Grid' },
  { id: 'orbits', label: 'Orbits' },
  { id: 'waves', label: 'Contour Waves' },
];

export const CoverStudio: React.FC<CoverStudioProps> = ({
  analysis,
  theme,
  onChangeTheme,
  pattern,
  onChangePattern,
  aspect,
  onChangeAspect,
  kicker,
  onChangeKicker,
}) => {
  const [copied, setCopied] = useState(false);
  const [pngStatus, setPngStatus] = useState<string | null>(null);

  const svgMarkup = useMemo(
    () =>
      generateCoverCardSvg({
        title: analysis.metadata.title,
        subtitle: analysis.metadata.subtitle,
        author: analysis.metadata.author,
        handle: analysis.metadata.handle,
        kicker,
        readingTimeMinutes: analysis.readability.readingTime.minutes,
        tags: analysis.topics.selectedTopics.slice(0, 3),
        theme,
        pattern,
        aspect,
      }),
    [analysis, aspect, kicker, pattern, theme],
  );

  // Safe sandboxed preview via encoded SVG data URL inside <img> (zero dangerouslySetInnerHTML!)
  const previewSrc = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`,
    [svgMarkup],
  );

  const dims = COVER_ASPECTS[aspect];
  const fileBase = slugifyFilename(analysis.metadata.title);

  const handleDownloadSvg = () => {
    downloadTextFile(svgMarkup, `${fileBase}-cover-${dims.width}x${dims.height}.svg`, 'image/svg+xml;charset=utf-8');
  };

  const handleDownloadPng = async () => {
    setPngStatus('Rendering…');
    const ok = await downloadSvgAsPng(
      svgMarkup,
      dims.width,
      dims.height,
      `${fileBase}-cover-${dims.width}x${dims.height}.png`,
    );
    setPngStatus(ok ? 'PNG saved!' : 'PNG export unavailable in this browser.');
    window.setTimeout(() => setPngStatus(null), 2400);
  };

  const handleCopySvg = async () => {
    const ok = await copyPlainText(svgMarkup);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Live SVG Preview */}
      <section className="rounded-2xl border border-[#dfd8cb] bg-white p-6 shadow-sm lg:col-span-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-2xl font-bold text-[#171614]">
              Handcrafted Cover &amp; OG Card Studio
            </h2>
            <p className="text-xs text-[#5b554c]">
              Pure deterministic SVG ({dims.width}×{dims.height}) — zero external stock photos, zero API calls, strict XML escaping.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#f6f2ea] px-2.5 py-1 font-mono-code text-[11px] font-semibold text-[#5b554c]">
            <Sparkles size={12} className="text-[#c84b31]" />
            Vector Native
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#dfd8cb] bg-[#ece5d8]/40 p-3">
          <img
            src={previewSrc}
            alt={`Cover card preview for ${analysis.metadata.title}`}
            className="mx-auto block h-auto w-full rounded-lg shadow-md"
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-2 rounded-xl bg-[#171614] px-4 py-2.5 text-xs font-semibold text-[#f6f2ea] hover:bg-[#c84b31]"
          >
            <Download size={14} />
            Download SVG ({dims.width}×{dims.height})
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadPng()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#171614] bg-white px-4 py-2.5 text-xs font-semibold text-[#171614] hover:bg-[#f6f2ea]"
          >
            <FileImage size={14} />
            <span>{pngStatus ?? 'Export PNG'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopySvg()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#dfd8cb] bg-[#fbf9f5] px-4 py-2.5 text-xs font-semibold text-[#171614] hover:bg-[#ece5d8]"
          >
            {copied ? <Check size={14} className="text-emerald-700" /> : <Copy size={14} />}
            <span>{copied ? 'Copied XML' : 'Copy SVG XML'}</span>
          </button>
        </div>
      </section>

      {/* Controls */}
      <aside className="space-y-5 rounded-2xl border border-[#dfd8cb] bg-white p-6 shadow-sm lg:col-span-4">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#5b554c]">
            Editorial Palette
          </h3>
          <div className="mt-2.5 grid grid-cols-1 gap-2">
            {THEME_LIST.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeTheme(t.id)}
                  className={`flex items-center justify-between rounded-xl border p-2.5 text-left transition-all ${
                    active
                      ? 'border-[#171614] bg-[#f6f2ea] ring-1 ring-[#171614]'
                      : 'border-[#dfd8cb] bg-white hover:border-[#b9ae9c]'
                  }`}
                >
                  <span className="text-sm font-semibold text-[#171614]">{t.label}</span>
                  <span className="flex items-center gap-1">
                    <span className="h-4 w-4 rounded-full border border-black/15" style={{ backgroundColor: t.bgStart }} />
                    <span className="h-4 w-4 rounded-full border border-black/15" style={{ backgroundColor: t.ink }} />
                    <span className="h-4 w-4 rounded-full border border-black/15" style={{ backgroundColor: t.accent }} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#5b554c]">
            Background Motif
          </h3>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {PATTERN_OPTIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangePattern(p.id)}
                className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                  pattern === p.id
                    ? 'border-[#171614] bg-[#171614] text-[#f6f2ea]'
                    : 'border-[#dfd8cb] bg-[#fbf9f5] text-[#5b554c] hover:text-[#171614]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#5b554c]">
            Canvas Ratio
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(['og', 'hero'] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeAspect(id)}
                className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                  aspect === id
                    ? 'border-[#171614] bg-[#171614] text-[#f6f2ea]'
                    : 'border-[#dfd8cb] bg-[#fbf9f5] text-[#5b554c] hover:text-[#171614]'
                }`}
              >
                {COVER_ASPECTS[id].label}
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="text-xs font-bold uppercase tracking-wider text-[#5b554c]">
            Kicker Badge Label
          </span>
          <input
            type="text"
            maxLength={24}
            value={kicker}
            onChange={(e) => onChangeKicker(e.target.value)}
            placeholder="ESSAY, DEEP DIVE, GUIDE…"
            className="mt-1.5 w-full rounded-xl border border-[#dfd8cb] bg-[#fbf9f5] px-3 py-2 text-sm text-[#171614]"
          />
        </label>

        <div className="rounded-xl border border-[#ece5d8] bg-[#fcf9f3] p-3 text-[11px] leading-relaxed text-[#5b554c]">
          Title, subtitle, reading time, author, and top 3 topics stay synchronized with your draft. Edit them directly in the Write view or Metadata drawer.
        </div>
      </aside>
    </div>
  );
};
