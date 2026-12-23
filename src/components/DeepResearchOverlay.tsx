import { ExternalLink, Minimize2, Search, X } from 'lucide-react';
import type { ResearchSession } from '../types';

interface DeepResearchOverlayProps {
  research: ResearchSession | null;
  minimized: boolean;
  onMinimize: () => void;
  onRestore: () => void;
  onClose: () => void;
  onSearchAgain: (query: string) => void;
  isSearching?: boolean;
}

export function DeepResearchOverlay({
  research,
  minimized,
  onMinimize,
  onRestore,
  onClose,
  onSearchAgain,
  isSearching = false,
}: DeepResearchOverlayProps) {
  if (!research) return null;

  if (minimized) {
    return (
      <div className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-2xl">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/40 bg-[#051814]/95 px-4 py-2.5 shadow-xl backdrop-blur-md">
          <button
            type="button"
            onClick={onRestore}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <Search className="h-4 w-4 shrink-0 text-emerald-400" />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wider text-emerald-400">
                RESEARCH
              </div>
              <div className="truncate text-sm text-slate-100">{research.query}</div>
            </div>
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onRestore}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/15 transition-colors whitespace-nowrap"
            >
              Open
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close research bar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02080c]/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Deep Research Results"
    >
      <div className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-emerald-400/35 bg-[#041117]/95 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-emerald-500/20 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-xs font-semibold tracking-[0.14em] text-emerald-400">
              DEEP RESEARCH RESULTS
            </h2>
            <p className="mt-1 truncate text-base font-semibold text-white">
              {research.query}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onMinimize}
              aria-label="Minimize research results"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/20 text-slate-300 hover:border-emerald-400/40 hover:text-emerald-300 transition-colors"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close research results"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/20 text-slate-300 hover:border-rose-400/40 hover:text-rose-300 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="archer-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="rounded-xl border border-cyan-500/20 bg-[#061822]/85 p-4">
            <div className="mb-1.5 text-[11px] font-medium tracking-wider text-cyan-300/80">
              Summary
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-200">
              {research.summary}
            </p>
          </div>

          <div className="space-y-2.5">
            {research.sources.map((src, index) => (
              <a
                key={`${src.url}-${index}`}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block rounded-xl border border-emerald-500/20 bg-[#05181c]/80 p-4 transition-colors hover:border-emerald-400/50 hover:bg-[#072126]"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold leading-snug text-emerald-300 group-hover:text-emerald-200">
                    {src.title}
                  </h3>
                  <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400/70 transition-transform group-hover:translate-x-0.5" />
                </div>
                {src.snippet && (
                  <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-300/90">
                    {src.snippet}
                  </p>
                )}
                <div className="mt-2 truncate font-mono text-[11px] text-cyan-400/75">
                  {src.domain}
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-cyan-500/15 bg-[#030d12] px-5 py-3">
          <span className="text-xs text-slate-400">
            {research.sources.length} sources · {new Date(research.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <button
            type="button"
            disabled={isSearching}
            onClick={() => onSearchAgain(research.query)}
            className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {isSearching ? 'Refreshing…' : 'Refresh Results'}
          </button>
        </div>
      </div>
    </div>
  );
}
