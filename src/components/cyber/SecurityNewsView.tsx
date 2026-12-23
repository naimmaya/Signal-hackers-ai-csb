import { useState } from 'react';
import { ExternalLink, Loader2, Newspaper, Search } from 'lucide-react';
import { apiUrl, isStaticFrontendOnly, readJsonSafe } from '../../config/api';
import { ModuleModeNote } from './ModuleBadge';

interface CveEntry {
  id: string;
  description: string;
  severity: string;
  score?: number;
  published?: string;
}

const TRUSTED_SOURCES = [
  { name: 'CISA Cybersecurity Advisories', url: 'https://www.cisa.gov/news-events/cybersecurity-advisories', desc: 'Official U.S. government vulnerability alerts & mitigation guidance.' },
  { name: 'NVD (National Vulnerability Database)', url: 'https://nvd.nist.gov/', desc: 'Authoritative CVE severity ratings and technical records.' },
  { name: 'OWASP Foundation', url: 'https://owasp.org/', desc: 'Web application security standards, Top 10, and cheat sheets.' },
  { name: 'BD e-GOV CIRT', url: 'https://www.cirt.gov.bd/', desc: 'Bangladesh national cyber incident response advisories and alerts.' },
  { name: 'The Hacker News', url: 'https://thehackernews.com/', desc: 'Daily cybersecurity reporting and breach updates.' },
  { name: 'BleepingComputer', url: 'https://www.bleepingcomputer.com/', desc: 'Breaking ransomware, patch, and vulnerability news.' },
];

export function SecurityNewsView({
  onRunAiNews,
  isResearching,
}: {
  onRunAiNews: (query: string) => void;
  isResearching: boolean;
}) {
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cves, setCves] = useState<CveEntry[]>([]);

  const searchCves = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = keyword.trim() || 'openssl';
    setLoading(true);
    setError(null);
    setCves([]);

    try {
      type NvdResponse = {
        vulnerabilities?: Array<{
          cve?: {
            id?: string;
            published?: string;
            descriptions?: Array<{ lang?: string; value?: string }>;
            metrics?: {
              cvssMetricV31?: Array<{ cvssData?: { baseScore?: number; baseSeverity?: string } }>;
            };
          };
        }>;
      };

      let rawJson: NvdResponse | null = null;

      if (!isStaticFrontendOnly()) {
        const res = await fetch(apiUrl(`/api/cyber/cve?q=${encodeURIComponent(q)}`));
        const parsed = await readJsonSafe<NvdResponse>(res);
        if (parsed.data && res.ok) rawJson = parsed.data;
      }

      if (!rawJson) {
        const res = await fetch(
          `https://services.nvd.nist.gov/rest/json/cves/2.0?keywordSearch=${encodeURIComponent(q)}&resultsPerPage=8`,
          { signal: AbortSignal.timeout(7000) }
        );
        if (!res.ok) throw new Error('NVD feed returned an error.');
        rawJson = (await res.json()) as NvdResponse;
      }

      const items: CveEntry[] = [];
      for (const v of rawJson?.vulnerabilities || []) {
        const c = v.cve;
        if (!c?.id) continue;
        const desc =
          c.descriptions?.find((d) => d.lang === 'en')?.value ||
          c.descriptions?.[0]?.value ||
          'No description provided.';
        const metric = c.metrics?.cvssMetricV31?.[0]?.cvssData;
        items.push({
          id: c.id,
          description: desc.slice(0, 240),
          severity: metric?.baseSeverity || 'UNSCORED',
          score: metric?.baseScore,
          published: c.published,
        });
      }

      setCves(items);
      if (items.length === 0) {
        setError('No matching CVE records were found for that keyword.');
      }
    } catch {
      setError(
        'Could not reach the live NVD CVE feed from this browser network. Use the trusted advisory links below or run the optional backend server.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Security News &amp; CVEs</h2>
          <p className="mt-1 text-sm text-slate-400">
            Search official NVD vulnerability records and open trusted cybersecurity advisory feeds.
          </p>
        </div>
        <ModuleModeNote mode="hybrid" label="NVD CVE + trusted links · AI summaries use optional backend" />
      </div>

      <section className="archer-panel space-y-3 rounded-2xl p-5">
        <form onSubmit={searchCves} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Search CVEs (e.g., nginx, openssl, wordpress, apache)"
              className="w-full rounded-xl border border-cyan-500/25 bg-[#030e15] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-50 whitespace-nowrap"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search CVEs'}
            </button>
            <button
              type="button"
              disabled={isResearching}
              onClick={() => onRunAiNews(keyword.trim() ? `${keyword.trim()} cybersecurity advisory` : 'latest cybersecurity advisories and CVEs today')}
              className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-50 whitespace-nowrap"
            >
              {isResearching ? 'Searching…' : 'AI Summary'}
            </button>
          </div>
        </form>

        {error && (
          <div className="rounded-xl border border-amber-400/30 bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-100">
            {error}
          </div>
        )}

        {cves.length > 0 && (
          <ul className="divide-y divide-cyan-500/10 pt-2">
            {cves.map((cve) => (
              <li key={cve.id} className="py-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={`https://nvd.nist.gov/vuln/detail/${encodeURIComponent(cve.id)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-cyan-300 hover:underline"
                  >
                    {cve.id}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <span className="font-mono text-xs text-amber-300">
                    {cve.severity} {cve.score !== undefined ? `(${cve.score})` : ''}
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-slate-300">{cve.description}</p>
                {cve.published && (
                  <p className="mt-1 font-mono text-[11px] text-slate-500">
                    Published: {new Date(cve.published).toLocaleDateString()}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Newspaper className="h-4 w-4 text-emerald-300" />
          Trusted Advisory &amp; News Feeds
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {TRUSTED_SOURCES.map((src) => (
            <a
              key={src.url}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="archer-panel flex items-start justify-between gap-3 rounded-2xl p-4 hover:border-emerald-400/50 transition-colors"
            >
              <div>
                <div className="text-sm font-semibold text-white">{src.name}</div>
                <p className="mt-1 text-xs text-slate-400">{src.desc}</p>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-cyan-300" />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
