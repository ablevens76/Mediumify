import React, { useEffect, useMemo, useState } from 'react';
import type {
  ArticleMetadataInput,
  CoverAspectId,
  CoverPatternId,
  CoverThemeId,
  SampleArticle,
  TypographyPreset,
} from './types.ts';
import { analyzeArticle, createDefaultMetadata } from './core/analyze.ts';
import { SAMPLE_ARTICLES } from './core/samples.ts';
import { loadPersistedState, persistState } from './utils/browser.ts';
import { StudioHeader, type WorkspaceView } from './components/StudioHeader.tsx';
import { EditorPane } from './components/EditorPane.tsx';
import { PreviewPane } from './components/PreviewPane.tsx';
import { InspectorPane } from './components/InspectorPane.tsx';
import { CoverStudio } from './components/CoverStudio.tsx';
import { ExportModal } from './components/ExportModal.tsx';

function getInitialDraft(): { markdown: string; metadata: ArticleMetadataInput } {
  const persisted = loadPersistedState();
  const sample = SAMPLE_ARTICLES[0]!;
  const defaults = createDefaultMetadata();

  if (persisted.markdown !== undefined && persisted.markdown.trim().length > 0) {
    return {
      markdown: persisted.markdown,
      metadata: {
        ...defaults,
        ...(persisted.meta ?? {}),
      },
    };
  }

  return {
    markdown: sample.markdown,
    metadata: {
      ...defaults,
      author: sample.author,
      handle: sample.handle,
    },
  };
}

const App: React.FC = () => {
  const initial = useMemo(() => getInitialDraft(), []);
  const [markdown, setMarkdown] = useState<string>(initial.markdown);
  const [metadata, setMetadata] = useState<ArticleMetadataInput>(initial.metadata);
  const [activeView, setActiveView] = useState<WorkspaceView>('split');
  const [preset, setPreset] = useState<TypographyPreset>('editorial');
  const [exportOpen, setExportOpen] = useState(false);
  const [savedLabel, setSavedLabel] = useState('Saved locally');

  // Cover Studio state kept at app level so Export Bundle uses the exact chosen cover
  const [coverTheme, setCoverTheme] = useState<CoverThemeId>('broadsheet');
  const [coverPattern, setCoverPattern] = useState<CoverPatternId>('grid');
  const [coverAspect, setCoverAspect] = useState<CoverAspectId>('og');
  const [coverKicker, setCoverKicker] = useState('DEEP DIVE');

  const analysis = useMemo(() => analyzeArticle(markdown, metadata), [markdown, metadata]);

  // Debounced auto-save to localStorage (100% local, zero network)
  useEffect(() => {
    setSavedLabel('Saving…');
    const timer = window.setTimeout(() => {
      persistState(markdown, metadata);
      setSavedLabel('Saved locally');
    }, 400);
    return () => window.clearTimeout(timer);
  }, [markdown, metadata]);

  // Keyboard shortcut: Ctrl/Cmd + E opens Export Bundle, Escape closes it
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setExportOpen((prev) => !prev);
      } else if (e.key === 'Escape' && exportOpen) {
        setExportOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exportOpen]);

  const handleUpdateMetadata = (patch: Partial<ArticleMetadataInput>) => {
    setMetadata((prev) => ({ ...prev, ...patch }));
  };

  const handleLoadSample = (sample: SampleArticle) => {
    setMarkdown(sample.markdown);
    setMetadata({
      ...createDefaultMetadata(),
      author: sample.author,
      handle: sample.handle,
    });
  };

  const handleClearDraft = () => {
    setMarkdown('');
    setMetadata(createDefaultMetadata());
  };

  const handleAddTag = (tag: string) => {
    setMetadata((prev) => {
      const existing = prev.customTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      if (existing.some((t) => t.toLowerCase() === tag.toLowerCase())) {
        return {
          ...prev,
          customTags: existing.filter((t) => t.toLowerCase() !== tag.toLowerCase()).join(', '),
        };
      }
      return {
        ...prev,
        customTags: [...existing, tag].join(', '),
      };
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f2ea] text-[#171614]">
      <StudioHeader
        activeView={activeView}
        onChangeView={setActiveView}
        onOpenExport={() => setExportOpen(true)}
        score={analysis.audit.score}
        grade={analysis.audit.grade}
        wordCount={analysis.readability.words}
        readingTimeMinutes={analysis.readability.readingTime.minutes}
        savedLabel={savedLabel}
      />

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 sm:px-6">
        {activeView === 'split' && (
          <div className="grid grid-cols-1 gap-5 lg:h-[calc(100vh-140px)] lg:min-h-[600px] lg:grid-cols-2">
            <EditorPane
              markdown={markdown}
              onChangeMarkdown={setMarkdown}
              metadata={metadata}
              onChangeMetadata={handleUpdateMetadata}
              samples={SAMPLE_ARTICLES}
              onLoadSample={handleLoadSample}
              onClearDraft={handleClearDraft}
              derivedTitle={analysis.document.derivedTitle}
              truncated={analysis.document.truncated}
            />
            <PreviewPane
              analysis={analysis}
              preset={preset}
              onChangePreset={setPreset}
            />
          </div>
        )}

        {activeView === 'write' && (
          <div className="mx-auto max-w-4xl lg:h-[calc(100vh-140px)] lg:min-h-[600px]">
            <EditorPane
              markdown={markdown}
              onChangeMarkdown={setMarkdown}
              metadata={metadata}
              onChangeMetadata={handleUpdateMetadata}
              samples={SAMPLE_ARTICLES}
              onLoadSample={handleLoadSample}
              onClearDraft={handleClearDraft}
              derivedTitle={analysis.document.derivedTitle}
              truncated={analysis.document.truncated}
            />
          </div>
        )}

        {activeView === 'preview' && (
          <div className="mx-auto max-w-4xl lg:h-[calc(100vh-140px)] lg:min-h-[600px]">
            <PreviewPane
              analysis={analysis}
              preset={preset}
              onChangePreset={setPreset}
            />
          </div>
        )}

        {activeView === 'inspect' && (
          <InspectorPane analysis={analysis} onAddTag={handleAddTag} />
        )}

        {activeView === 'cover' && (
          <CoverStudio
            analysis={analysis}
            theme={coverTheme}
            onChangeTheme={setCoverTheme}
            pattern={coverPattern}
            onChangePattern={setCoverPattern}
            aspect={coverAspect}
            onChangeAspect={setCoverAspect}
            kicker={coverKicker}
            onChangeKicker={setCoverKicker}
          />
        )}
      </main>

      <footer className="no-print border-t border-[#dfd8cb] bg-[#f1ece2]/70 px-6 py-3 text-center text-[11px] text-[#5b554c]">
        Mediumify v2.0 — 100% local &amp; offline editorial studio by{' '}
        <span className="font-semibold text-[#171614]">Aaron Blevens (ablevens76)</span> · Zero API keys · Press{' '}
        <kbd className="rounded border border-[#cfc6b6] bg-white px-1 py-0.5 font-mono-code text-[10px]">
          Ctrl/⌘ + E
        </kbd>{' '}
        to export.
      </footer>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        analysis={analysis}
        preset={preset}
        coverTheme={coverTheme}
        coverPattern={coverPattern}
        coverAspect={coverAspect}
        coverKicker={coverKicker}
      />
    </div>
  );
};

export default App;
