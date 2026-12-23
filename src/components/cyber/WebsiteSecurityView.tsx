import { useState } from 'react';
import { Globe, Loader2, Lock, Save, ShieldAlert, ShieldCheck } from 'lucide-react';
import { apiUrl, isStaticFrontendOnly, readJsonSafe } from '../../config/api';
import { analyzeHttpHeaders, parseRawHeaders, type HeaderCheckResult } from '../../utils/securityHeaders';
import type { SecurityFinding, SecurityReport } from '../../types';
import { ModuleModeNote, SeverityText } from './ModuleBadge';

interface WebsiteCheckResponse {
  hostname: string;
  resolvedIp: string;
  checkedAt: string;
  dns: Record<string, string[]>;
  ssl: {
    authorized: boolean;
    authorizationError: string | null;
    protocol: string;
    cipher: string;
    subject: string;
    issuer: string;
    validFrom: string | null;
    validTo: string | null;
    daysRemaining: number | null;
    san: string;
  } | null;
  httpStatus: number;
  headers: Record<string, string>;
  error?: string;
}

async function lookupDnsOverHttps(hostname: string): Promise<Record<string, string[]>> {
  const types = ['A', 'AAAA', 'MX', 'TXT', 'NS'] as const;
  const result: Record<string, string[]> = {};
  await Promise.all(
    types.map(async (t) => {
      try {
        const res = await fetch(
          `https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=${t}`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (!res.ok) {
          result[t] = [];
          return;
        }
        const json = (await res.json()) as { Answer?: Array<{ data: string }> };
        result[t] = (json.Answer || []).map((a) => a.data).slice(0, 10);
      } catch {
        result[t] = [];
      }
    })
  );
  return result;
}

function cleanHostname(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return url.hostname.toLowerCase();
  } catch {
    return trimmed.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase();
  }
}

export function WebsiteSecurityView({
  onSaveReport,
  onNotify,
}: {
  onSaveReport: (report: SecurityReport) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [domainInput, setDomainInput] = useState('');
  const [authorized, setAuthorized] = useState(false);
  const [rawHeadersInput, setRawHeadersInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);

  const [result, setResult] = useState<{
    hostname: string;
    resolvedIp: string | null;
    dns: Record<string, string[]>;
    ssl: WebsiteCheckResponse['ssl'];
    httpStatus: number | null;
    headerChecks: HeaderCheckResult[];
    findings: SecurityFinding[];
    score: number;
    riskLevel: SecurityReport['riskLevel'];
  } | null>(null);

  const runCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const hostname = cleanHostname(domainInput);
    if (!hostname || !hostname.includes('.')) {
      setError('Enter a valid public domain (for example, example.com).');
      return;
    }
    if (!authorized) {
      setError('Confirm that you own this domain or have explicit permission to inspect it.');
      return;
    }

    setError(null);
    setLoading(true);
    setUsedFallback(false);

    try {
      if (!isStaticFrontendOnly()) {
        const res = await fetch(apiUrl('/api/cyber/website-check'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ domain: hostname, authorized: true }),
        });
        const parsed = await readJsonSafe<WebsiteCheckResponse>(res);
        if (parsed.data && res.ok && !parsed.unavailable) {
          const data = parsed.data;
          const headerAnalysis = analyzeHttpHeaders(data.headers || {});
          const findings = [...headerAnalysis.findings];
          if (data.ssl && data.ssl.daysRemaining !== null && data.ssl.daysRemaining < 21) {
            findings.unshift({
              id: 'ssl-expiry',
              title: 'TLS certificate expiring soon',
              severity: data.ssl.daysRemaining <= 0 ? 'critical' : 'medium',
              description: `Certificate validity ends in ${data.ssl.daysRemaining} day(s).`,
              recommendation: 'Renew your TLS certificate promptly and enable automatic renewal.',
            });
          }
          setResult({
            hostname: data.hostname,
            resolvedIp: data.resolvedIp,
            dns: data.dns || {},
            ssl: data.ssl,
            httpStatus: data.httpStatus || null,
            headerChecks: headerAnalysis.checks,
            findings,
            score: headerAnalysis.score,
            riskLevel: headerAnalysis.riskLevel,
          });
          setLoading(false);
          return;
        }
        if (!parsed.unavailable && parsed.data?.error) {
          throw new Error(parsed.data.error);
        }
      }

      // Standalone browser mode: live DNS-over-HTTPS + optional pasted headers analysis
      setUsedFallback(true);
      const dns = await lookupDnsOverHttps(hostname);
      const parsedHeaders = rawHeadersInput.trim() ? parseRawHeaders(rawHeadersInput) : {};
      const headerAnalysis =
        Object.keys(parsedHeaders).length > 0
          ? analyzeHttpHeaders(parsedHeaders)
          : { checks: [], findings: [], score: 0, riskLevel: 'info' as const };

      setResult({
        hostname,
        resolvedIp: dns.A?.[0] || dns.AAAA?.[0] || null,
        dns,
        ssl: null,
        httpStatus: null,
        headerChecks: headerAnalysis.checks,
        findings: headerAnalysis.findings,
        score: headerAnalysis.score,
        riskLevel: headerAnalysis.riskLevel,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete website inspection.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzePastedHeaders = () => {
    const parsed = parseRawHeaders(rawHeadersInput);
    if (Object.keys(parsed).length === 0) {
      setError('Paste valid HTTP response headers (one "Header-Name: value" per line).');
      return;
    }
    setError(null);
    const analysis = analyzeHttpHeaders(parsed);
    setResult((prev) => ({
      hostname: prev?.hostname || cleanHostname(domainInput) || 'Pasted headers',
      resolvedIp: prev?.resolvedIp || null,
      dns: prev?.dns || {},
      ssl: prev?.ssl || null,
      httpStatus: prev?.httpStatus || null,
      headerChecks: analysis.checks,
      findings: analysis.findings,
      score: analysis.score,
      riskLevel: analysis.riskLevel,
    }));
  };

  const handleSave = () => {
    if (!result) return;
    onSaveReport({
      id: `rep-web-${Date.now()}`,
      module: 'website',
      title: `Website Security — ${result.hostname}`,
      target: result.hostname,
      summary: result.ssl
        ? `TLS ${result.ssl.protocol} (${result.ssl.issuer}), header score ${result.score}/100, ${result.findings.length} finding(s).`
        : result.headerChecks.length > 0
        ? `DNS lookup completed; header score ${result.score}/100, ${result.findings.length} finding(s).`
        : `Public DNS inspection completed for ${result.hostname}.`,
      riskLevel: result.riskLevel,
      score: result.headerChecks.length > 0 ? result.score : undefined,
      findings: result.findings,
      metadata: {
        Hostname: result.hostname,
        'Resolved IP': result.resolvedIp || 'Unavailable',
        'TLS Protocol': result.ssl?.protocol || 'Requires backend server',
        'TLS Issuer': result.ssl?.issuer || 'Requires backend server',
        'Certificate Days Left':
          result.ssl?.daysRemaining !== null && result.ssl?.daysRemaining !== undefined
            ? String(result.ssl.daysRemaining)
            : 'N/A',
      },
      createdAt: new Date().toISOString(),
    });
    onNotify('Website security report saved to Report Center.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Website Security Center</h2>
          <p className="mt-1 text-sm text-slate-400">
            Authorized SSL/TLS, HTTP security headers, and public DNS inspection.
          </p>
        </div>
        <ModuleModeNote mode="hybrid" label="DNS runs in browser · SSL & live headers use backend" />
      </div>

      <form onSubmit={runCheck} className="archer-panel space-y-4 rounded-2xl p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-400" />
            <input
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="example.com"
              className="w-full rounded-xl border border-cyan-500/25 bg-[#030e15] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 text-xs font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Run Authorized Check
          </button>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={authorized}
            onChange={(e) => setAuthorized(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-cyan-500/40 bg-[#030e15] accent-emerald-400"
          />
          <span>
            I confirm I own this domain or have explicit written authorization to perform defensive checks.
          </span>
        </label>

        <div className="border-t border-cyan-500/15 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">
              Offline header analyzer (paste output from <code className="font-mono text-cyan-300">curl -I https://yourdomain</code> or DevTools)
            </span>
            <button
              type="button"
              onClick={handleAnalyzePastedHeaders}
              className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 transition-colors"
            >
              Analyze Pasted Headers
            </button>
          </div>
          <textarea
            rows={4}
            value={rawHeadersInput}
            onChange={(e) => setRawHeadersInput(e.target.value)}
            placeholder={'Strict-Transport-Security: max-age=31536000\nX-Content-Type-Options: nosniff\nServer: nginx'}
            className="mt-2 w-full rounded-xl border border-cyan-500/20 bg-[#030e15] p-3 font-mono text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-400/35 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}
      </form>

      {usedFallback && result && (
        <div className="rounded-xl border border-cyan-400/30 bg-[#06202d] px-4 py-3 text-xs text-cyan-100">
          Live DNS records loaded directly via DNS-over-HTTPS. Automated TLS handshake and remote HTTP header fetching require running the optional Node backend; paste response headers above anytime to grade headers offline.
        </div>
      )}

      {!result && !loading && (
        <div className="archer-panel rounded-2xl p-8 text-center">
          <Lock className="mx-auto h-7 w-7 text-cyan-400/70" />
          <p className="mt-3 text-sm font-medium text-slate-200">No website inspected yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Enter an authorized domain above to review DNS records, TLS certificates, and defensive HTTP headers.
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-slate-200">
              Target: <span className="font-mono font-semibold text-white">{result.hostname}</span>
              {result.resolvedIp && (
                <span className="ml-2 font-mono text-xs text-slate-400">({result.resolvedIp})</span>
              )}
              <span className="mx-2 text-slate-600">·</span>
              <SeverityText severity={result.riskLevel} />
            </div>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
            >
              <Save className="h-3.5 w-3.5" />
              Save Report
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* TLS Certificate */}
            <section className="archer-panel rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-white">SSL / TLS Certificate</h3>
              {result.ssl ? (
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between gap-3 border-b border-cyan-500/10 pb-2">
                    <dt className="text-slate-400">Trust Status</dt>
                    <dd className={result.ssl.authorized ? 'font-medium text-emerald-300' : 'font-medium text-rose-300'}>
                      {result.ssl.authorized ? 'Valid chain' : result.ssl.authorizationError || 'Untrusted'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-cyan-500/10 pb-2">
                    <dt className="text-slate-400">Protocol &amp; Cipher</dt>
                    <dd className="font-mono text-slate-100">{result.ssl.protocol} · {result.ssl.cipher}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-cyan-500/10 pb-2">
                    <dt className="text-slate-400">Issuer</dt>
                    <dd className="text-right text-slate-100">{result.ssl.issuer}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-400">Days Remaining</dt>
                    <dd className="font-mono tabular-nums text-cyan-200">
                      {result.ssl.daysRemaining ?? 'Unknown'}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-3 text-xs leading-relaxed text-slate-400">
                  Direct TLS socket inspection is restricted inside browser sandboxes. Run the full-stack server to read certificate chains automatically.
                </p>
              )}
            </section>

            {/* DNS Records */}
            <section className="archer-panel rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-white">DNS Records</h3>
              <div className="mt-3 space-y-2.5 text-xs">
                {Object.entries(result.dns).map(([type, values]) => (
                  <div key={type} className="border-b border-cyan-500/10 pb-2 last:border-b-0">
                    <div className="font-mono font-semibold text-cyan-300">{type}</div>
                    <div className="mt-1 break-all font-mono text-slate-300">
                      {values.length > 0 ? values.join(' · ') : 'None returned'}
                    </div>
                  </div>
                ))}
                {Object.keys(result.dns).length === 0 && (
                  <p className="text-slate-400">No DNS records loaded yet.</p>
                )}
              </div>
            </section>
          </div>

          {/* Security Headers Table */}
          {result.headerChecks.length > 0 && (
            <section className="archer-panel rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">HTTP Security Headers</h3>
                <span className="font-mono text-sm font-bold tabular-nums text-cyan-200">
                  Score: {result.score} / 100
                </span>
              </div>
              <div className="mt-3 divide-y divide-cyan-500/10">
                {result.headerChecks.map((check) => (
                  <div key={check.name} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white">{check.name}</div>
                      <div className="mt-0.5 break-all font-mono text-[11px] text-slate-400">
                        {check.value}
                      </div>
                      {!check.present && (
                        <div className="mt-1 text-[11px] text-amber-200/90">{check.recommendation}</div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 text-xs font-medium ${
                        check.present ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {check.present ? 'Present' : 'Missing'}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {result.findings.length > 0 && (
            <section className="archer-panel rounded-2xl p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldAlert className="h-4 w-4 text-amber-300" />
                Actionable Findings ({result.findings.length})
              </h3>
              <ul className="mt-3 divide-y divide-cyan-500/10">
                {result.findings.map((f) => (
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
            </section>
          )}
        </div>
      )}
    </div>
  );
}
