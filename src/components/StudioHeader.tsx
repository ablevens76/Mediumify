import React from 'react';
import {
  CheckCircle2,
  Columns2,
  Download,
  Eye,
  Image as ImageIcon,
  PenLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export type WorkspaceView = 'split' | 'write' | 'preview' | 'inspect' | 'cover';

interface StudioHeaderProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  onOpenExport: () => void;
  score: number;
  grade: string;
  wordCount: number;
  readingTimeMinutes: number;
  savedLabel: string;
}

const VIEW_ITEMS: Array<{ id: WorkspaceView; label: string; icon: React.ReactNode }> = [
  { id: 'split', label: 'Split', icon: <Columns2 size={15} /> },
  { id: 'write', label: 'Write', icon: <PenLine size={15} /> },
  { id: 'preview', label: 'Preview', icon: <Eye size={15} /> },
  { id: 'inspect', label: 'Audit', icon: <CheckCircle2 size={15} /> },
  { id: 'cover', label: 'Cover SVG', icon: <ImageIcon size={15} /> },
];

export const StudioHeader: React.FC<StudioHeaderProps> = ({
  activeView,
  onChangeView,
  onOpenExport,
  score,
  grade,
  wordCount,
  readingTimeMinutes,
  savedLabel,
}) => {
  const scoreColor =
    score >= 85
      ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
      : score >= 70
        ? 'bg-amber-100 text-amber-900 border-amber-200'
        : 'bg-rose-100 text-rose-900 border-rose-200';

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#dfd8cb] bg-[#f6f2ea]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#171614] font-editorial text-xl font-bold italic text-[#f6f2ea] shadow-sm ring-1 ring-[#c84b31]/50">
            M
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-editorial text-lg font-bold tracking-tight text-[#171614]">
                Mediumify
              </span>
              <span className="hidden items-center gap-1 rounded-full border border-[#dfd8cb] bg-white/80 px-2 py-0.5 font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#5b554c] sm:inline-flex">
                <ShieldCheck size={11} className="text-emerald-700" />
                100% Offline
              </span>
            </div>
            <p className="text-[11px] text-[#5b554c]">
              {wordCount.toLocaleString()} words · {readingTimeMinutes} min read · {savedLabel}
            </p>
          </div>
        </div>

        {/* Mode switcher */}
        <nav
          aria-label="Workspace view"
          className="flex items-center gap-1 rounded-xl border border-[#dfd8cb] bg-[#ece5d8]/80 p-1"
        >
          {VIEW_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all sm:px-3 ${
                  active
                    ? 'bg-white text-[#171614] shadow-sm'
                    : 'text-[#5b554c] hover:text-[#171614]'
                } ${item.id === 'split' ? 'hidden lg:inline-flex' : ''}`}
                aria-pressed={active}
              >
                {item.icon}
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onChangeView('inspect')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-transform hover:scale-[1.02] ${scoreColor}`}
            title="Jump to SEO & Preflight Audit"
          >
            <Sparkles size={12} />
            <span>
              {score} ({grade})
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-2 rounded-xl bg-[#171614] px-3.5 py-2 text-xs font-semibold text-[#f6f2ea] shadow-sm transition-all hover:bg-[#c84b31]"
          >
            <Download size={14} />
            <span>Export Bundle</span>
          </button>
        </div>
      </div>
    </header>
  );
};
