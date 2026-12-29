import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Quote,
  Search,
  Tag,
  XCircle,
} from 'lucide-react';
import type { AuditStatus, EditorialAnalysis } from '../types.ts';
import { copyPlainText } from '../utils/browser.ts';

interface InspectorPaneProps {
  analysis: EditorialAnalysis;
  onAddTag: (tag: string) => void;
}

const STATUS_META: Record<
  AuditStatus,
  { icon: React.ReactNode; badgeClass: string; label: string }
> = {
  pass: {
    icon: <CheckCircle2 size={15} className="text-emerald-700" />,
    badgeClass: 'border-emerald-200 bg-emerald-50/70',
    label: 'Pass',
  },
  warn: {
    icon: <AlertTriangle size={15} className="text-amber-700" />,
    badgeClass: 'border-amber-200 bg-amber-50/70',
    label: 'Warn',
  },
  fail: {
    icon: <XCircle size={15} className="text-rose-700" />,
    badgeClass: 'border-rose-200 bg-rose-50/70',
    label: 'Fail',
  },
  info: {
    icon: <Info size={15} className="text-sky-700" />,
    badgeClass: 'border-sky-200 bg-sky-50/70',
    label: 'Info',
  },
};

export const InspectorPane: React.FC<InspectorPaneProps> = ({ analysis, onAddTag }) => {
  const { readability, topics, audit } = analysis;
  const [statusFilter, setStatusFilter] = useState<'all' | AuditStatus>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyPlainText(text);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const filteredChecks =
    statusFilter === 'all'
      ? audit.checks
      : audit.checks.filter((c) => c.status === statusFilter);

  const maxTopicScore = Math.max(1, ...topics.candidates.map((c) => c.score));

  const formatSeconds = (sec: number) => {
    if (sec < 60) return `${sec}s`;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return s > 0 ? `${m}m ${s}s` : `${m}m`;
  };

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left column: Readiness score + Preflight checklist */}
      <div className="space-y-6 lg:col-span-7">
        {/* Readiness Score Summary */}
        <section className="rounded-2xl border border-[#dfd8cb] bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-editorial text-2xl font-bold text-[#171614]">
                Editorial Preflight Audit
              </h2>
              <p className="mt-1 text-xs text-[#5b554c]">
                Deterministic structure, SEO, accessibility, readability &amp; security checks.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="font-editorial text-3xl font-bold text-[#171614]">
                  {audit.score}
                  <span className="text-base font-normal text-[#5b554c]">/100</span>
                </div>
                <div className="font-mono-code text-[11px] font-semibold uppercase tracking-wider text-[#5b554c]">
                  Grade {audit.grade}
                </div>
              </div>
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl font-editorial text-2xl font-bold ${
                  audit.score >= 85
                    ? 'bg-emerald-100 text-emerald-900'
                    : audit.score >= 70
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-rose-100 text-rose-900'
                }`}
              >
                {audit.grade}
              </div>
            </div>
          </div>

          {/* Filter pills */}
          <div className="mt-5 flex flex-wrap gap-2">
            {(
              [
                ['all', `All (${audit.checks.length})`],
                ['fail', `Fail (${audit.summary.fail})`],
                ['warn', `Warn (${audit.summary.warn})`],
                ['pass', `Pass (${audit.summary.pass})`],
                ['info', `Info (${audit.summary.info})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  statusFilter === key
                    ? 'border-[#171614] bg-[#171614] text-[#f6f2ea]'
                    : 'border-[#dfd8cb] bg-[#f6f2ea] text-[#5b554c] hover:text-[#171614]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Checks list */}
          <ul className="mt-4 space-y-2.5">
            {filteredChecks.length === 0 ? (
              <li className="rounded-xl border border-dashed border-[#dfd8cb] px-4 py-6 text-center text-xs text-[#5b554c]">
                No checks in this filter bucket.
              </li>
            ) : (
              filteredChecks.map((check) => {
                const meta = STATUS_META[check.status];
                return (
                  <li
                    key={check.id}
                    className={`rounded-xl border p-3.5 ${meta.badgeClass}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 shrink-0">{meta.icon}</span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[#171614]">
                              {check.label}
                            </span>
                            <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono-code text-[10px] uppercase text-[#5b554c]">
                              {check.category}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#3f3a34]">{check.message}</p>
                          {check.detail && (
                            <p className="mt-1 text-[11px] italic text-[#5b554c]">
                              {check.detail}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono-code text-[10px] font-semibold uppercase text-[#5b554c]">
                        wt {check.weight}
                      </span>
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </section>

        {/* SERP & Social Snippet Preview */}
        <section className="rounded-2xl border border-[#dfd8cb] bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-[#171614]">
            <Search size={16} className="text-[#c84b31]" />
            <h3 className="text-sm font-bold">Search Snippet Preview</h3>
          </div>
          <div className="rounded-xl border border-[#ece5d8] bg-[#fcfaf6] p-4">
            <div className="text-[11px] text-[#5b554c]">
              {audit.seoPreview.canonicalUrl || `https://yourdomain.example/posts/${audit.seoPreview.slug}`}
            </div>
            <div className="mt-0.5 text-lg font-medium text-[#1a0dab]">
              {audit.seoPreview.title}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#4d5156]">
              {audit.seoPreview.description}
            </p>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-4 font-mono-code text-[11px] text-[#5b554c]">
            <span>Title: {audit.seoPreview.titleChars} chars (ideal 40–65)</span>
            <span>Meta: {audit.seoPreview.descriptionChars} chars (ideal 100–160)</span>
          </div>
        </section>
      </div>

      {/* Right column: Readability, Topics, Pull-Quotes */}
      <div className="space-y-6 lg:col-span-5">
        {/* Readability & Reading Time */}
        <section className="rounded-2xl border border-[#dfd8cb] bg-white p-6 shadow-sm">
          <h3 className="font-editorial text-xl font-bold text-[#171614]">
            Readability &amp; Reading Time
          </h3>
          <p className="mt-0.5 text-[11px] text-[#5b554c]">
            Brysbaert (2019) {readability.readingTime.wpm} WPM prose + 90 WPM code + Medium image decay.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#ece5d8] bg-[#fbf9f5] p-3">
              <div className="text-[11px] text-[#5b554c]">Flesch Ease</div>
              <div className="mt-0.5 font-editorial text-2xl font-bold text-[#171614]">
                {readability.fleschReadingEase}
              </div>
              <div className="text-[10px] text-[#5b554c]">Grade {readability.fleschKincaidGrade}</div>
            </div>
            <div className="rounded-xl border border-[#ece5d8] bg-[#fbf9f5] p-3">
              <div className="text-[11px] text-[#5b554c]">Read Time</div>
              <div className="mt-0.5 font-editorial text-2xl font-bold text-[#171614]">
                {readability.readingTime.minutes}m
              </div>
              <div className="text-[10px] text-[#5b554c]">
                Medium est: {readability.readingTime.mediumStyleMinutes}m
              </div>
            </div>
            <div className="rounded-xl border border-[#ece5d8] bg-[#fbf9f5] p-3">
              <div className="text-[11px] text-[#5b554c]">Passive Voice</div>
              <div className="mt-0.5 font-editorial text-2xl font-bold text-[#171614]">
                {Math.round(readability.passiveRatio * 100)}%
              </div>
              <div className="text-[10px] text-[#5b554c]">
                {readability.passiveSentenceCount}/{readability.sentences} sent.
              </div>
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[#ece5d8] pt-3 text-xs">
            <div className="flex justify-between">
              <dt className="text-[#5b554c]">Prose time</dt>
              <dd className="font-mono-code font-medium">{formatSeconds(readability.readingTime.proseSeconds)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5b554c]">Code time</dt>
              <dd className="font-mono-code font-medium">{formatSeconds(readability.readingTime.codeSeconds)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5b554c]">Visuals time</dt>
              <dd className="font-mono-code font-medium">{formatSeconds(readability.readingTime.imageSeconds)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5b554c]">Avg sentence</dt>
              <dd className="font-mono-code font-medium">{readability.avgWordsPerSentence} w</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5b554c]">Longest sentence</dt>
              <dd className="font-mono-code font-medium">{readability.longestSentenceWords} w</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#5b554c]">Adverb rate (-ly)</dt>
              <dd className="font-mono-code font-medium">{(readability.adverbRatio * 100).toFixed(1)}%</dd>
            </div>
          </dl>
        </section>

        {/* RAKE + Section TF-IDF Topic Extractor */}
        <section className="rounded-2xl border border-[#dfd8cb] bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tag size={16} className="text-[#c84b31]" />
              <h3 className="font-editorial text-xl font-bold text-[#171614]">
                Algorithmic Topics
              </h3>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy('topics', topics.selectedTopics.join(', '))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#dfd8cb] px-2 py-1 text-[11px] font-semibold text-[#171614] hover:bg-[#f6f2ea]"
            >
              {copiedId === 'topics' ? <Check size={12} className="text-emerald-700" /> : <Copy size={12} />}
              <span>{copiedId === 'topics' ? 'Copied' : 'Copy Top 5'}</span>
            </button>
          </div>
          <p className="mt-0.5 text-[11px] text-[#5b554c]">
            Hybrid RAKE + section-level TF-IDF. Click any candidate to pin it into custom tags.
          </p>

          <div className="mt-4 space-y-2.5">
            {topics.candidates.length === 0 ? (
              <p className="text-xs text-[#5b554c]">Add more prose to extract topic keyphrases.</p>
            ) : (
              topics.candidates.slice(0, 8).map((cand) => {
                const pct = Math.max(8, Math.round((cand.score / maxTopicScore) * 100));
                const selected = topics.selectedTopics.some(
                  (t) => t.toLowerCase() === cand.phrase.toLowerCase(),
                );
                return (
                  <button
                    key={cand.phrase}
                    type="button"
                    onClick={() => onAddTag(cand.phrase)}
                    className="block w-full rounded-lg border border-[#ece5d8] bg-[#fbf9f5] p-2.5 text-left transition-colors hover:border-[#c84b31]/50"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#171614]">
                        {cand.phrase}
                        {selected && (
                          <span className="ml-1.5 rounded bg-[#c84b31]/15 px-1.5 py-0.5 font-mono-code text-[9px] uppercase text-[#9e351f]">
                            selected
                          </span>
                        )}
                      </span>
                      <span className="font-mono-code text-[11px] text-[#5b554c]">
                        {cand.score.toFixed(1)} · ×{cand.count}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e6dfd2]">
                      <div
                        className="h-full rounded-full bg-[#c84b31]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Platform-formatted tags */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#ece5d8] pt-3 text-[11px]">
            <div>
              <div className="font-semibold text-[#171614]">Dev.to (max 4)</div>
              <div className="mt-1 font-mono-code text-[#5b554c]">
                {topics.platformTags.devto.join(', ') || '—'}
              </div>
            </div>
            <div>
              <div className="font-semibold text-[#171614]">Hashnode slugs</div>
              <div className="mt-1 font-mono-code text-[#5b554c]">
                {topics.platformTags.hashnode.join(', ') || '—'}
              </div>
            </div>
          </div>
        </section>

        {/* Pull-Quote Candidates */}
        <section className="rounded-2xl border border-[#dfd8cb] bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-[#171614]">
            <Quote size={16} className="text-[#c84b31]" />
            <h3 className="font-editorial text-xl font-bold">Pull-Quote Candidates</h3>
          </div>
          {audit.pullQuotes.length === 0 ? (
            <p className="text-xs text-[#5b554c]">
              Add a blockquote (<code className="font-mono-code">&gt;</code>) or punchy thesis sentence to surface shareable excerpts.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {audit.pullQuotes.map((pq, idx) => (
                <li
                  key={`${pq.source}-${idx}`}
                  className="rounded-xl border border-[#ece5d8] bg-[#fcf9f3] p-3"
                >
                  <p className="font-editorial text-sm italic text-[#25221e]">“{pq.text}”</p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#5b554c]">
                    <span className="font-mono-code uppercase">{pq.source} · {pq.wordCount}w</span>
                    <button
                      type="button"
                      onClick={() => void handleCopy(`pq-${idx}`, pq.text)}
                      className="inline-flex items-center gap-1 font-semibold text-[#9e351f] hover:underline"
                    >
                      {copiedId === `pq-${idx}` ? <Check size={12} /> : <Copy size={12} />}
                      {copiedId === `pq-${idx}` ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
