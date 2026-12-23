export type ExecutionMode = 'local' | 'hybrid' | 'backend';

export function ModuleModeNote({
  mode,
  label,
}: {
  mode: ExecutionMode;
  label?: string;
}) {
  const defaultLabel =
    mode === 'local'
      ? 'Runs locally in browser'
      : mode === 'hybrid'
      ? 'Browser + optional backend API'
      : 'Requires backend server';

  const tone =
    mode === 'local'
      ? 'text-emerald-300/90'
      : mode === 'hybrid'
      ? 'text-cyan-300/90'
      : 'text-amber-300/90';

  return (
    <span className={`text-xs font-medium ${tone}`}>
      {label || defaultLabel}
    </span>
  );
}

export function SeverityText({
  severity,
}: {
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info' | 'safe';
}) {
  const color =
    severity === 'critical'
      ? 'text-rose-400'
      : severity === 'high'
      ? 'text-orange-400'
      : severity === 'medium'
      ? 'text-amber-300'
      : severity === 'low'
      ? 'text-cyan-300'
      : severity === 'safe'
      ? 'text-emerald-400'
      : 'text-slate-400';

  return (
    <span className={`font-mono text-xs font-semibold uppercase tracking-wider ${color}`}>
      {severity}
    </span>
  );
}
