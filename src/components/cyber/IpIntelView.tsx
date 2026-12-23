import { useState } from 'react';
import { Loader2, Radar, Save, Search } from 'lucide-react';
import { apiUrl, isStaticFrontendOnly, readJsonSafe } from '../../config/api';
import type { SecurityReport } from '../../types';
import { ModuleModeNote } from './ModuleBadge';

function classifyIpScope(ip: string): string {
  const clean = ip.trim().toLowerCase();
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(clean)) return 'Private RFC1918 LAN';
  if (/^(127\.|::1$)/.test(clean)) return 'Loopback (localhost)';
  if (/^(169\.254\.|fe80:)/.test(clean)) return 'Link-local address';
  if (/^(100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(clean)) return 'Carrier-grade NAT';
  if (clean.includes(':')) return 'Public IPv6 (estimated)';
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(clean)) return 'Public IPv4 (estimated)';
  return 'Domain / Hostname';
}

interface RdapSummary {
  ldhName?: string;
  status?: string[];
  events?: Array<{ eventAction?: string; eventDate?: string }>;
}

interface ReputationResponse {
  ip: string | null;
  isPrivate: boolean | null;
  reputationAvailable: boolean;
  note?: string;
  reputation?: {
    abuseConfidenceScore: number;
    totalReports: number;
    isp: string;
    countryCode: string;
    usageType: string;
  };
}

export function IpIntelView({
  onSaveReport,
  onNotify,
}: {
  onSaveReport: (report: SecurityReport) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [myIp, setMyIp] = useState<string | null>(null);

  const [result, setResult] = useState<{
    target: string;
    scope: string;
    dns: Record<string, string[]>;
    rdap: RdapSummary | null;
    reputation: ReputationResponse | null;
  } | null>(null);

  const fetchMyPublicIp = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('https://api.ipify.org?format=json', {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error('Public IP service unavailable.');
      const data = (await res.json()) as { ip?: string };
      if (!data.ip) throw new Error('Could not read public IP.');
      setMyIp(data.ip);
      setQuery(data.ip);
    } catch {
      setError('Could not retrieve your public IP (check network or ad-blocker settings).');
    } finally {
      setLoading(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = query.trim().replace(/^https?:\/\//i, '').split('/')[0];
    if (!target) {
      setError('Enter a public IP address or domain name.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const isIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(target) || target.includes(':');
      const scope = classifyIpScope(target);
      const dns: Record<string, string[]> = {};

      if (isIp) {
        if (!scope.includes('Private') && !scope.includes('Loopback') && !scope.includes('Link-local')) {
          const ptr = target.includes('.') ? `${target.split('.').reverse().join('.')}.in-addr.arpa` : '';
          if (ptr) {
            try {
              const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(ptr)}&type=PTR`);
              const j = (await r.json()) as { Answer?: Array<{ data: string }> };
              dns.PTR = (j.Answer || []).map((a) => a.data);
            } catch {
              dns.PTR = [];
            }
          }
        }
      } else {
        await Promise.all(
          (['A', 'AAAA', 'MX', 'NS', 'TXT'] as const).map(async (t) => {
            try {
              const r = await fetch(
                `https://dns.google/resolve?name=${encodeURIComponent(target)}&type=${t}`,
                { signal: AbortSignal.timeout(5000) }
              );
              const j = (await r.json()) as { Answer?: Array<{ data: string }> };
              dns[t] = (j.Answer || []).map((a) => a.data).slice(0, 8);
            } catch {
              dns[t] = [];
            }
          })
        );
      }

      // Optional public RDAP domain registration lookup (no API key needed)
      let rdap: RdapSummary | null = null;
      if (!isIp && target.includes('.')) {
        try {
          const r = await fetch(`https://rdap.org/domain/${encodeURIComponent(target)}`, {
            signal: AbortSignal.timeout(5000),
          });
          if (r.ok) {
            rdap = (await r.json()) as RdapSummary;
          }
        } catch {
          rdap = null;
        }
      }

      // Optional backend reputation check (never exposes API keys in browser)
      let reputation: ReputationResponse | null = null;
      const ipForRep = isIp ? target : dns.A?.[0] || '';
      if (ipForRep && !isStaticFrontendOnly()) {
        try {
          const repRes = await fetch(apiUrl(`/api/cyber/ip-info?ip=${encodeURIComponent(ipForRep)}`));
          const parsed = await readJsonSafe<ReputationResponse>(repRes);
          if (parsed.data) reputation = parsed.data;
        } catch {
          reputation = null;
        }
      }

      setResult({ target, scope, dns, rdap, reputation });
    } catch {
      setError('Lookup failed. Please check the domain or IP address and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    if (!result) return;
    onSaveReport({
      id: `rep-ip-${Date.now()}`,
      module: 'ip',
      title: `IP Intelligence — ${result.target}`,
      target: result.target,
      summary: `Scope: ${result.scope}. DNS record types collected: ${Object.keys(result.dns).join(', ') || 'None'}.`,
      riskLevel:
        result.reputation?.reputation && result.reputation.reputation.abuseConfidenceScore >= 50
          ? 'high'
          : 'info',
      findings: result.reputation?.reputation
        ? [
            {
              id: 'rep-score',
              title: `Reputation score: ${result.reputation.reputation.abuseConfidenceScore}% confidence`,
              severity: result.reputation.reputation.abuseConfidenceScore >= 50 ? 'high' : 'info',
              description: `${result.reputation.reputation.totalReports} reports · ISP: ${result.reputation.reputation.isp} · Country: ${result.reputation.reputation.countryCode}`,
              recommendation: 'Block or rate-limit consistently abusive sources at your firewall.',
            },
          ]
        : [],
      metadata: {
        Target: result.target,
        Classification: result.scope,
        Registrar: result.rdap?.ldhName || 'N/A',
      },
      createdAt: new Date().toISOString(),
    });
    onNotify('IP intelligence report saved.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">IP Intelligence</h2>
          <p className="mt-1 text-sm text-slate-400">
            Public IP lookup, DNS-over-HTTPS resolution, RDAP registration data, and optional reputation checks.
          </p>
        </div>
        <ModuleModeNote mode="hybrid" label="DNS/IP/RDAP run in browser · Reputation uses optional backend API" />
      </div>

      <div className="archer-panel space-y-3 rounded-2xl p-5">
        <form onSubmit={handleLookup} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="8.8.8.8 or example.com"
              className="w-full rounded-xl border border-cyan-500/25 bg-[#030e15] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={fetchMyPublicIp}
              disabled={loading}
              className="rounded-xl border border-cyan-500/35 bg-[#061c28] px-4 py-2.5 text-xs font-semibold text-cyan-200 hover:border-cyan-400/60 disabled:opacity-50 whitespace-nowrap"
            >
              My Public IP
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-50 whitespace-nowrap"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Lookup'}
            </button>
          </div>
        </form>
        {myIp && (
          <p className="text-xs text-slate-300">
            Your current public IP: <span className="font-mono font-semibold text-emerald-300">{myIp}</span>
          </p>
        )}
        {error && (
          <div className="rounded-xl border border-rose-400/35 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>

      {!result && !loading && (
        <div className="archer-panel rounded-2xl p-8 text-center">
          <Radar className="mx-auto h-7 w-7 text-cyan-400/70" />
          <p className="mt-3 text-sm font-medium text-slate-200">Ready for lookup</p>
          <p className="mt-1 text-xs text-slate-400">
            Check your own public IP, inspect DNS records, or look up public RDAP domain details.
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-slate-200">
              <span className="font-mono font-semibold text-white">{result.target}</span>
              <span className="mx-2 text-slate-600">·</span>
              <span className="text-xs text-cyan-300">{result.scope}</span>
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

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="archer-panel rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-white">DNS Resolution</h3>
              <div className="mt-3 space-y-2.5 text-xs">
                {Object.entries(result.dns).map(([t, vals]) => (
                  <div key={t} className="border-b border-cyan-500/10 pb-2 last:border-b-0">
                    <div className="font-mono font-semibold text-cyan-300">{t}</div>
                    <div className="mt-1 break-all font-mono text-slate-300">
                      {vals.length > 0 ? vals.join(' · ') : 'No records'}
                    </div>
                  </div>
                ))}
                {Object.keys(result.dns).length === 0 && (
                  <p className="text-slate-400">No DNS resolution applies to this address.</p>
                )}
              </div>
            </section>

            <section className="archer-panel space-y-4 rounded-2xl p-5">
              <div>
                <h3 className="text-sm font-semibold text-white">Domain Registration (RDAP)</h3>
                {result.rdap ? (
                  <div className="mt-2 space-y-1.5 text-xs text-slate-300">
                    <div>Domain: <span className="font-mono text-white">{result.rdap.ldhName || result.target}</span></div>
                    {result.rdap.status && result.rdap.status.length > 0 && (
                      <div>Status: {result.rdap.status.slice(0, 3).join(', ')}</div>
                    )}
                    {result.rdap.events?.slice(0, 3).map((ev, i) => (
                      <div key={i} className="font-mono text-[11px] text-slate-400">
                        {ev.eventAction}: {ev.eventDate ? new Date(ev.eventDate).toLocaleDateString() : '—'}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-400">
                    No RDAP record returned for this target (IP addresses and some ccTLDs omit public RDAP).
                  </p>
                )}
              </div>

              <div className="border-t border-cyan-500/15 pt-4">
                <h3 className="text-sm font-semibold text-white">IP Reputation</h3>
                {result.reputation?.reputationAvailable && result.reputation.reputation ? (
                  <dl className="mt-2 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Abuse Confidence</dt>
                      <dd className="font-mono font-semibold text-amber-300">
                        {result.reputation.reputation.abuseConfidenceScore}%
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Total Reports (90d)</dt>
                      <dd className="font-mono text-slate-100">{result.reputation.reputation.totalReports}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">ISP / Country</dt>
                      <dd className="text-right text-slate-100">
                        {result.reputation.reputation.isp} ({result.reputation.reputation.countryCode})
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <div className="mt-2 space-y-1 text-xs leading-relaxed">
                    <p className="font-medium text-amber-300">
                      {result.reputation?.note || 'API key not configured.'}
                    </p>
                    <p className="text-slate-400">
                      AbuseIPDB reputation is optional and disabled here. Public IP, DNS, and RDAP lookups remain active.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
