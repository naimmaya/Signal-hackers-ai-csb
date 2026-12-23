import { useState } from 'react';
import { Download, FileText, Printer, Trash2 } from 'lucide-react';
import type { ReportModule, SecurityReport } from '../../types';
import { ModuleModeNote, SeverityText } from './ModuleBadge';

export function ReportCenterView({
  reports,
  onDeleteReport,
  onClearAll,
  onNotify,
}: {
  reports: SecurityReport[];
  onDeleteReport: (id: string) => void;
  onClearAll: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [filter, setFilter] = useState<'all' | ReportModule>('all');
  const [selectedId, setSelectedId] = useState<string | null>(reports[0]?.id || null);

  const visible = filter === 'all' ? reports : reports.filter((r) => r.module === filter);
  const selected = visible.find((r) => r.id === selectedId) || visible[0] || null;

  const exportMarkdown = (report: SecurityReport) => {
    const lines = [
      `# ${report.title}`,
      `- Target: ${report.target}`,
      `- Module: ${report.module}`,
      `- Risk Level: ${report.riskLevel.toUpperCase()}`,
      `- Date: ${new Date(report.createdAt).toLocaleString()}`,
      '',
      `## Summary`,
      report.summary,
      '',
    ];
    if (report.findings.length > 0) {
      lines.push('## Findings');
      report.findings.forEach((f, idx) => {
        lines.push(`${idx + 1}. **[${f.severity.toUpperCase()}] ${f.title}**`);
        lines.push(`   - ${f.description}`);
        lines.push(`   - Fix: ${f.recommendation}`);
      });
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Markdown report downloaded.', 'success');
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Report Center</h2>
          <p className="mt-1 text-sm text-slate-400">
            Saved security assessments with printable PDF export and Markdown downloads.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {reports.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="rounded-lg border border-rose-500/35 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/15"
            >
              Clear All
            </button>
          )}
          <ModuleModeNote mode="local" label="Saved locally · Browser Print to PDF" />
        </div>
      </div>

      <div className="no-print flex flex-wrap items-center gap-1 rounded-xl bg-[#030d14] p-1 w-fit">
        {(['all', 'website', 'ip', 'code', 'network', 'phishing', 'malware'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setFilter(m)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
              filter === m ? 'bg-cyan-500/25 text-cyan-100' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="archer-panel rounded-2xl p-8 text-center">
          <FileText className="mx-auto h-7 w-7 text-cyan-400/70" />
          <p className="mt-3 text-sm font-medium text-slate-200">No saved reports yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Run any check inside Website Security, IP Intelligence, Code Scanner, Network Center, Phishing Detector, or Malware Education and click Save Report.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <ul className="no-print space-y-2.5 lg:col-span-4">
            {visible.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                    selected?.id === r.id
                      ? 'border-cyan-400/70 bg-[#082536]'
                      : 'border-cyan-500/20 bg-[#051520]/85 hover:border-cyan-400/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-white">{r.title}</span>
                    <SeverityText severity={r.riskLevel} />
                  </div>
                  <div className="mt-1 text-xs text-slate-400 capitalize">
                    {r.module} · {new Date(r.createdAt).toLocaleDateString()}
                  </div>
                </button>
              </li>
            ))}
          </ul>

          {selected && (
            <article className="print-report archer-panel space-y-4 rounded-2xl p-6 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cyan-500/15 pb-4">
                <div>
                  <div className="text-xs font-medium uppercase tracking-wider text-cyan-300">
                    Signal Hackers AI Security Report
                  </div>
                  <h3 className="mt-1 text-lg font-bold text-white">{selected.title}</h3>
                  <div className="mt-1 text-xs text-slate-400">
                    {new Date(selected.createdAt).toLocaleString()} · <SeverityText severity={selected.riskLevel} />
                    {selected.score !== undefined ? ` · Score ${selected.score}/100` : ''}
                  </div>
                </div>

                <div className="no-print flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Export PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => exportMarkdown(selected)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .MD
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteReport(selected.id)}
                    aria-label="Delete report"
                    className="rounded-xl border border-rose-500/35 p-2 text-rose-300 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-200">{selected.summary}</p>

              {selected.metadata && Object.keys(selected.metadata).length > 0 && (
                <dl className="grid grid-cols-1 gap-2.5 border-t border-cyan-500/15 pt-4 text-xs sm:grid-cols-2">
                  {Object.entries(selected.metadata).map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-slate-400">{k}</dt>
                      <dd className="break-all font-mono text-slate-100">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="border-t border-cyan-500/15 pt-4">
                <h4 className="text-sm font-semibold text-white">
                  Findings ({selected.findings.length})
                </h4>
                {selected.findings.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400">No adverse findings recorded in this report.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-cyan-500/10">
                    {selected.findings.map((f) => (
                      <li key={f.id} className="py-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-white">{f.title}</span>
                          <SeverityText severity={f.severity} />
                        </div>
                        <p className="mt-1 text-slate-400">{f.description}</p>
                        <p className="mt-1 text-emerald-300/90">Fix: {f.recommendation}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
}
