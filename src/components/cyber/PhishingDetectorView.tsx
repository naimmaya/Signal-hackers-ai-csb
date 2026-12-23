import { useState } from 'react';
import { Save, ShieldAlert, ShieldCheck } from 'lucide-react';
import { analyzePhishingContent, type PhishingAnalysis } from '../../utils/phishingDetector';
import type { SecurityReport } from '../../types';
import { ModuleModeNote, SeverityText } from './ModuleBadge';

export function PhishingDetectorView({
  onSaveReport,
  onNotify,
}: {
  onSaveReport: (report: SecurityReport) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [urlInput, setUrlInput] = useState('');
  const [msgInput, setMsgInput] = useState('');
  const [result, setResult] = useState<PhishingAnalysis | null>(null);

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim() && !msgInput.trim()) {
      onNotify('Enter a suspicious URL or message text to analyze.', 'info');
      return;
    }
    setResult(analyzePhishingContent(urlInput, msgInput));
  };

  const handleLoadExample = () => {
    const sampleUrl = 'http://bkash-verify-kyc.login-update.xyz/claim?user=123';
    const sampleMsg =
      'URGENT: আপনার অ্যাকাউন্ট ২৪ ঘন্টার মধ্যে বন্ধ হয়ে যাবে! Verify করতে এখনই OTP দিন: ' + sampleUrl;
    setUrlInput(sampleUrl);
    setMsgInput(sampleMsg);
    setResult(analyzePhishingContent(sampleUrl, sampleMsg));
  };

  const handleSave = () => {
    if (!result) return;
    onSaveReport({
      id: `rep-phish-${Date.now()}`,
      module: 'phishing',
      title: `Phishing Check — ${urlInput.trim().slice(0, 48) || 'Message analysis'}`,
      target: urlInput.trim() || 'Message text',
      summary: result.summary,
      riskLevel: result.riskLevel,
      score: 100 - result.score,
      findings: result.findings,
      metadata: {
        'Risk Score': `${result.score} / 100`,
        'Extracted URLs': String(result.extractedUrls.length),
      },
      createdAt: new Date().toISOString(),
    });
    onNotify('Phishing analysis saved to Report Center.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Phishing Detector</h2>
          <p className="mt-1 text-sm text-slate-400">
            Inspect suspicious URLs and SMS/email messages safely in English or Bengali. Links are never visited.
          </p>
        </div>
        <ModuleModeNote mode="local" label="Safe offline analysis · Never opens links" />
      </div>

      <form onSubmit={handleAnalyze} className="archer-panel space-y-4 rounded-2xl p-5">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-300">Suspicious URL (optional)</label>
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://suspicious-example.xyz/login"
            className="w-full rounded-xl border border-cyan-500/25 bg-[#030e15] px-4 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-300">Suspicious SMS / Email / Chat Message (optional)</label>
          <textarea
            rows={4}
            value={msgInput}
            onChange={(e) => setMsgInput(e.target.value)}
            placeholder="Paste the message text in Bengali, Banglish, or English…"
            className="w-full rounded-xl border border-cyan-500/25 bg-[#030e15] p-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleLoadExample}
            className="rounded-lg border border-cyan-500/30 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/15"
          >
            Load Safe Example
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-300 transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            Analyze Safely
          </button>
        </div>
      </form>

      {!result && (
        <div className="archer-panel rounded-2xl p-8 text-center">
          <ShieldAlert className="mx-auto h-7 w-7 text-cyan-400/70" />
          <p className="mt-3 text-sm font-medium text-slate-200">No link or message checked yet</p>
          <p className="mt-1 text-xs text-slate-400">
            All inspection runs strictly as text parsing inside your browser — zero network requests are made to suspicious URLs.
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <div className="archer-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-lg font-bold tabular-nums text-white">
                  Risk Score: {result.score} / 100
                </span>
                <SeverityText severity={result.riskLevel} />
              </div>
              <p className="mt-1 text-xs text-slate-300">{result.summary}</p>
            </div>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Save className="h-3.5 w-3.5" />
              Save Report
            </button>
          </div>

          {result.findings.length > 0 && (
            <ul className="space-y-3">
              {result.findings.map((f) => (
                <li key={f.id} className="archer-panel rounded-2xl p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">{f.title}</span>
                    <SeverityText severity={f.severity} />
                  </div>
                  <p className="mt-1 text-slate-400">{f.description}</p>
                  {f.evidence && (
                    <div className="mt-1.5 break-all font-mono text-[11px] text-amber-200/90">
                      Observed: {f.evidence}
                    </div>
                  )}
                  <p className="mt-1 text-emerald-300/90">Action: {f.recommendation}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
