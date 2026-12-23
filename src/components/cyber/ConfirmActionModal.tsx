import { AlertTriangle, X } from 'lucide-react';
import type { PendingConfirmation } from '../../types';

export function ConfirmActionModal({
  confirmation,
  onCancel,
}: {
  confirmation: PendingConfirmation | null;
  onCancel: () => void;
}) {
  if (!confirmation) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02080c]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={confirmation.title}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#05141e] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className={`h-5 w-5 shrink-0 ${
                confirmation.tone === 'danger' ? 'text-rose-400' : 'text-amber-400'
              }`}
            />
            <h2 className="text-base font-semibold text-white">{confirmation.title}</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel confirmation"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          {confirmation.description}
        </p>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-600/50 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800/70 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              const fn = confirmation.onConfirm;
              onCancel();
              fn();
            }}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              confirmation.tone === 'danger'
                ? 'bg-rose-500 text-white hover:bg-rose-400'
                : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
            }`}
          >
            {confirmation.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
