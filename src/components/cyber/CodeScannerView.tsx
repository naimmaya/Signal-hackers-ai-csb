import { useState } from 'react';
import { Code2, Save, ShieldCheck, Upload } from 'lucide-react';
import {
  detectLanguageFromFilename,
  scanSourceCode,
  type SupportedScanLang,
} from '../../utils/codeScanner';
import type { SecurityFinding, SecurityReport } from '../../types';
import { ModuleModeNote, SeverityText } from './ModuleBadge';

const SAMPLE_SNIPPETS: Record<SupportedScanLang, string> = {
  javascript: `const userInput = location.hash.slice(1);\ndocument.getElementById('out').innerHTML = userInput;\nconst token = Math.random().toString(36).slice(2);\nconst q = "SELECT * FROM users WHERE name = '" + userInput + "'";\nlocalStorage.setItem('auth_token', token);`,
  python: `import os, pickle, subprocess\napi_key = "demo_secret_1234567890"\nDEBUG = True\ndef run_check(host):\n    os.system("ping -c 1 " + host)\n    return pickle.loads(b"sample")`,
  html: `<a href="https://example.com" target="_blank">External site</a>\n<button onclick="alert('clicked')">Click</button>\n<script src="http://cdn.example.com/app.js"></script>`,
  css: `@import url("http://fonts.example.com/main.css");\n.legacy { width: expression(document.body.clientWidth); }`,
};

export function CodeScannerView({
  onSaveReport,
  onNotify,
}: {
  onSaveReport: (report: SecurityReport) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [lang, setLang] = useState<SupportedScanLang>('javascript');
  const [fileName, setFileName] = useState('snippet.js');
  const [code, setCode] = useState('');
  const [scanResult, setScanResult] = useState<{
    findings: SecurityFinding[];
    score: number;
    riskLevel: SecurityReport['riskLevel'];
  } | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const detected = detectLanguageFromFilename(file.name);
    setFileName(file.name);
    setLang(detected);
    setCode(text.slice(0, 120_000));
    setScanResult(scanSourceCode(text.slice(0, 120_000), detected));
    onNotify(`Loaded & scanned ${file.name}`, 'info');
  };

  const handleScan = () => {
    if (!code.trim()) {
      onNotify('Paste code or upload a file to scan.', 'info');
      return;
    }
    setScanResult(scanSourceCode(code, lang));
  };

  const handleSave = () => {
    if (!scanResult) return;
    onSaveReport({
      id: `rep-code-${Date.now()}`,
      module: 'code',
      title: `Code Scan — ${fileName}`,
      target: `${fileName} (${lang})`,
      summary: `Security score ${scanResult.score}/100 with ${scanResult.findings.length} finding(s) across ${code.split(/\r?\n/).length} lines.`,
      riskLevel: scanResult.riskLevel,
      score: scanResult.score,
      findings: scanResult.findings,
      metadata: {
        File: fileName,
        Language: lang.toUpperCase(),
        Lines: String(code.split(/\r?\n/).length),
      },
      createdAt: new Date().toISOString(),
    });
    onNotify('Code scan report saved to Report Center.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Code Security Scanner</h2>
          <p className="mt-1 text-sm text-slate-400">
            Static defensive scanner for HTML, CSS, JavaScript/TypeScript, and Python with secure fix guidance.
          </p>
        </div>
        <ModuleModeNote mode="local" />
      </div>

      <div className="archer-panel space-y-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-xl bg-[#030d14] p-1">
            {(['javascript', 'python', 'html', 'css'] as SupportedScanLang[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setLang(item);
                  setFileName(
                    item === 'python'
                      ? 'app.py'
                      : item === 'html'
                      ? 'index.html'
                      : item === 'css'
                      ? 'styles.css'
                      : 'app.js'
                  );
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  lang === item
                    ? 'bg-cyan-500/25 text-cyan-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCode(SAMPLE_SNIPPETS[lang]);
                setScanResult(scanSourceCode(SAMPLE_SNIPPETS[lang], lang));
              }}
              className="rounded-lg border border-cyan-500/30 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/15"
            >
              Load Sample
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-100 hover:bg-cyan-500/25">
              <Upload className="h-3.5 w-3.5" />
              Upload File
              <input
                type="file"
                accept=".html,.htm,.css,.js,.jsx,.ts,.tsx,.py,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <textarea
          rows={10}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={`Paste ${lang} source code here to scan for insecure patterns…`}
          className="w-full rounded-xl border border-cyan-500/20 bg-[#030e15] p-4 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs text-slate-400">
            Active file: {fileName} · Analysis never executes uploaded code
          </span>
          <button
            type="button"
            onClick={handleScan}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-300 transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            Scan Code
          </button>
        </div>
      </div>

      {!scanResult && (
        <div className="archer-panel rounded-2xl p-8 text-center">
          <Code2 className="mx-auto h-7 w-7 text-cyan-400/70" />
          <p className="mt-3 text-sm font-medium text-slate-200">No scan run yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Upload a file, paste source code, or click Load Sample to inspect common vulnerabilities and fixes.
          </p>
        </div>
      )}

      {scanResult && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-sm">
              <span className="font-mono font-bold tabular-nums text-white">
                Score: {scanResult.score} / 100
              </span>
              <span className="text-slate-600">·</span>
              <SeverityText severity={scanResult.riskLevel} />
              <span className="text-slate-600">·</span>
              <span className="text-xs text-slate-400">
                {scanResult.findings.length} finding(s)
              </span>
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

          {scanResult.findings.length === 0 ? (
            <div className="archer-panel rounded-2xl p-6 text-sm text-emerald-300">
              No common risky patterns matched our static rule set. Remember to pair static checks with code review and dependency audits.
            </div>
          ) : (
            <ul className="space-y-3">
              {scanResult.findings.map((f) => (
                <li key={f.id} className="archer-panel space-y-2 rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">
                      {f.line ? `Line ${f.line}: ` : ''}
                      {f.title}
                    </h3>
                    <SeverityText severity={f.severity} />
                  </div>
                  <p className="text-xs leading-relaxed text-slate-400">{f.description}</p>
                  {f.evidence && (
                    <pre className="overflow-x-auto rounded-lg border border-rose-500/20 bg-[#0b1016] p-3 font-mono text-[11px] text-rose-200">
                      {f.evidence}
                    </pre>
                  )}
                  <p className="text-xs text-emerald-300">Recommendation: {f.recommendation}</p>
                  {f.fixSnippet && (
                    <pre className="overflow-x-auto rounded-lg border border-emerald-500/25 bg-[#041614] p-3 font-mono text-[11px] text-emerald-200">
                      {f.fixSnippet}
                    </pre>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
