import { useState } from 'react';
import { Check, Network, Plus, Save, Trash2 } from 'lucide-react';
import type {
  DeviceCategory,
  DeviceTrust,
  NetworkDevice,
  SecurityFinding,
  SecurityReport,
} from '../../types';
import { ModuleModeNote, SeverityText } from './ModuleBadge';

const HARDENING_CHECKLIST = [
  { id: 'wpa3', label: 'Wi-Fi uses WPA3 or WPA2-AES (no WEP/TKIP)' },
  { id: 'admin-pw', label: 'Default router/switch admin passwords replaced' },
  { id: 'upnp', label: 'UPnP disabled on perimeter router' },
  { id: 'guest-vlan', label: 'IoT & guest devices separated onto a guest VLAN/network' },
  { id: 'firmware', label: 'Router and server firmware kept up to date' },
  { id: 'ssh-keys', label: 'SSH uses key authentication (password login disabled)' },
  { id: 'firewall', label: 'Inbound firewall denies unused ports by default' },
];

const COMMON_PORTS = [
  { port: '22', service: 'SSH', note: 'Remote shell; prefer key auth & restrict IP access.' },
  { port: '53', service: 'DNS', note: 'Name resolution; block open recursive resolvers.' },
  { port: '80', service: 'HTTP', note: 'Unencrypted web; redirect traffic to HTTPS.' },
  { port: '443', service: 'HTTPS', note: 'Encrypted web traffic using TLS.' },
  { port: '445', service: 'SMB', note: 'File sharing; never expose directly to the internet.' },
  { port: '3389', service: 'RDP', note: 'Remote Desktop; place behind VPN and MFA.' },
];

export function NetworkSecurityView({
  devices,
  onAddDevice,
  onUpdateTrust,
  onDeleteDevice,
  reportsCount,
  onSaveReport,
  onNotify,
}: {
  devices: NetworkDevice[];
  onAddDevice: (d: Omit<NetworkDevice, 'id' | 'lastChecked'>) => void;
  onUpdateTrust: (id: string, trust: DeviceTrust) => void;
  onDeleteDevice: (id: string) => void;
  reportsCount: number;
  onSaveReport: (report: SecurityReport) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [tab, setTab] = useState<'dashboard' | 'inventory' | 'config' | 'learn'>('dashboard');
  const [name, setName] = useState('');
  const [ip, setIp] = useState('');
  const [mac, setMac] = useState('');
  const [category, setCategory] = useState<DeviceCategory>('workstation');
  const [trust, setTrust] = useState<DeviceTrust>('trusted');
  const [checkedIds, setCheckedIds] = useState<string[]>(['wpa3', 'firmware']);
  const [configPaste, setConfigPaste] = useState('');
  const [configFindings, setConfigFindings] = useState<SecurityFinding[] | null>(null);

  const trustedCount = devices.filter((d) => d.trust === 'trusted').length;
  const reviewCount = devices.filter((d) => d.trust === 'review').length;
  const quarantineCount = devices.filter((d) => d.trust === 'quarantine').length;
  const checklistScore = Math.round((checkedIds.length / HARDENING_CHECKLIST.length) * 100);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !ip.trim()) {
      onNotify('Enter a device name and local IP address.', 'info');
      return;
    }
    onAddDevice({
      name: name.trim(),
      ip: ip.trim(),
      mac: mac.trim() || undefined,
      category,
      trust,
    });
    setName('');
    setIp('');
    setMac('');
  };

  const analyzeConfig = () => {
    const findings: SecurityFinding[] = [];
    const text = configPaste.toLowerCase();

    for (const item of HARDENING_CHECKLIST) {
      if (!checkedIds.includes(item.id)) {
        findings.push({
          id: `net-chk-${item.id}`,
          title: `Unchecked: ${item.label}`,
          severity: item.id === 'admin-pw' || item.id === 'firewall' ? 'high' : 'medium',
          description: 'This hardening baseline item has not been confirmed for your authorized network.',
          recommendation: `Verify and apply: ${item.label}.`,
        });
      }
    }

    if (text) {
      if (/telnet|port\s*23\b/.test(text)) {
        findings.push({
          id: 'cfg-telnet',
          title: 'Insecure Telnet service detected',
          severity: 'critical',
          description: 'Telnet transmits credentials in plaintext.',
          recommendation: 'Disable Telnet and migrate administration to SSH.',
        });
      }
      if (/wep\b|tkip\b/.test(text)) {
        findings.push({
          id: 'cfg-wep',
          title: 'Legacy Wi-Fi encryption (WEP/TKIP)',
          severity: 'high',
          description: 'WEP and TKIP are cryptographically broken.',
          recommendation: 'Switch your access point to WPA3-SAE or WPA2-AES.',
        });
      }
      if (/upnp\s*(=|:|\s)\s*(on|true|enabled|1)/.test(text)) {
        findings.push({
          id: 'cfg-upnp',
          title: 'UPnP enabled in pasted config',
          severity: 'medium',
          description: 'UPnP allows LAN devices to open inbound router ports automatically.',
          recommendation: 'Disable UPnP unless strictly required.',
        });
      }
      if (/permitrootlogin\s+yes|passwordauthentication\s+yes/.test(text)) {
        findings.push({
          id: 'cfg-ssh',
          title: 'Weak SSH authentication settings',
          severity: 'high',
          description: 'Direct root login or password-based SSH increases brute-force risk.',
          recommendation: 'Set PermitRootLogin no and PasswordAuthentication no (use SSH keys).',
        });
      }
      if (/0\.0\.0\.0\/0.*(445|3389|22\b)/.test(text)) {
        findings.push({
          id: 'cfg-exposed-admin',
          title: 'Admin/SMB port exposed broadly (0.0.0.0/0)',
          severity: 'critical',
          description: 'Management or file-sharing ports appear open to all source networks.',
          recommendation: 'Restrict source IPs or require VPN access.',
        });
      }
    }

    setConfigFindings(findings);
  };

  const handleSaveReport = () => {
    const findings = configFindings || [];
    onSaveReport({
      id: `rep-net-${Date.now()}`,
      module: 'network',
      title: 'Authorized Network Security Review',
      target: `${devices.length} tracked device(s)`,
      summary: `Hardening checklist ${checklistScore}%. Inventory: ${trustedCount} trusted, ${reviewCount} review, ${quarantineCount} quarantined. ${findings.length} configuration finding(s).`,
      riskLevel: findings.some((f) => f.severity === 'critical')
        ? 'critical'
        : findings.some((f) => f.severity === 'high')
        ? 'high'
        : findings.length > 0
        ? 'medium'
        : 'safe',
      score: checklistScore,
      findings,
      metadata: {
        'Tracked Devices': String(devices.length),
        'Trusted Devices': String(trustedCount),
        'Checklist Completion': `${checklistScore}%`,
      },
      createdAt: new Date().toISOString(),
    });
    onNotify('Network security report saved.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Network Security Center</h2>
          <p className="mt-1 text-sm text-slate-400">
            Authorized device inventory, configuration hardening review, and defensive network learning.
          </p>
        </div>
        <ModuleModeNote mode="local" label="Browser sandbox · Track only authorized networks" />
      </div>

      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#030d14] p-1 sm:w-fit">
        {(
          [
            { id: 'dashboard', label: 'Monitoring' },
            { id: 'inventory', label: `Inventory (${devices.length})` },
            { id: 'config', label: 'Config Audit' },
            { id: 'learn', label: 'Network Basics' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === item.id ? 'bg-cyan-500/25 text-cyan-100' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'dashboard' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="archer-panel rounded-2xl p-4">
              <div className="text-xs text-slate-400">Authorized Devices</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">{devices.length}</div>
            </div>
            <div className="archer-panel rounded-2xl p-4">
              <div className="text-xs text-slate-400">Needs Review</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">{reviewCount}</div>
            </div>
            <div className="archer-panel rounded-2xl p-4">
              <div className="text-xs text-slate-400">Hardening Score</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-300">{checklistScore}%</div>
            </div>
            <div className="archer-panel rounded-2xl p-4">
              <div className="text-xs text-slate-400">Saved Reports</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-300">{reportsCount}</div>
            </div>
          </div>

          <div className="archer-panel rounded-2xl p-5 text-xs leading-relaxed text-slate-300">
            <p className="font-semibold text-white">Browser Security Boundary</p>
            <p className="mt-1.5 text-slate-400">
              Web browsers intentionally block raw packet capture, ARP discovery, and LAN port scanning. This dashboard tracks real metrics from your authorized device inventory, hardening checklist, and saved security reports.
            </p>
          </div>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="space-y-4">
          <form onSubmit={handleAdd} className="archer-panel grid grid-cols-1 gap-3 rounded-2xl p-5 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Device name (e.g. Office Router)"
              className="rounded-xl border border-cyan-500/20 bg-[#030e15] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <input
              type="text"
              value={ip}
              onChange={(e) => setIp(e.target.value)}
              placeholder="IP (e.g. 192.168.1.1)"
              className="rounded-xl border border-cyan-500/20 bg-[#030e15] px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <input
              type="text"
              value={mac}
              onChange={(e) => setMac(e.target.value)}
              placeholder="MAC (optional)"
              className="rounded-xl border border-cyan-500/20 bg-[#030e15] px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as DeviceCategory)}
              className="rounded-xl border border-cyan-500/20 bg-[#030e15] px-3 py-2 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
            >
              <option value="router">Router</option>
              <option value="server">Server</option>
              <option value="workstation">Workstation</option>
              <option value="mobile">Mobile</option>
              <option value="iot">IoT</option>
              <option value="other">Other</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Device
            </button>
          </form>

          {devices.length === 0 ? (
            <div className="archer-panel rounded-2xl p-8 text-center">
              <Network className="mx-auto h-7 w-7 text-cyan-400/70" />
              <p className="mt-3 text-sm font-medium text-slate-200">No authorized devices logged</p>
              <p className="mt-1 text-xs text-slate-400">
                Add devices from your home or office network to track trust status and notes locally.
              </p>
            </div>
          ) : (
            <div className="archer-panel overflow-x-auto rounded-2xl">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b border-cyan-500/15 text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Device</th>
                    <th className="px-4 py-3 font-medium">IP Address</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Trust State</th>
                    <th className="px-4 py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-500/10">
                  {devices.map((d) => (
                    <tr key={d.id} className="hover:bg-cyan-500/5">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">{d.name}</div>
                        {d.mac && <div className="font-mono text-[11px] text-slate-400">{d.mac}</div>}
                      </td>
                      <td className="px-4 py-3 font-mono text-cyan-200">{d.ip}</td>
                      <td className="px-4 py-3 capitalize text-slate-300">{d.category}</td>
                      <td className="px-4 py-3">
                        <select
                          value={d.trust}
                          onChange={(e) => onUpdateTrust(d.id, e.target.value as DeviceTrust)}
                          className="rounded-lg border border-cyan-500/25 bg-[#030e15] px-2.5 py-1 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                        >
                          <option value="trusted">Trusted</option>
                          <option value="review">Review</option>
                          <option value="quarantine">Quarantine</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteDevice(d.id)}
                          aria-label={`Remove ${d.name}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'config' && (
        <div className="space-y-4">
          <div className="archer-panel space-y-4 rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-white">Network Hardening Checklist</h3>
            <ul className="space-y-2.5">
              {HARDENING_CHECKLIST.map((item) => {
                const checked = checkedIds.includes(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setCheckedIds((prev) =>
                          checked ? prev.filter((x) => x !== item.id) : [...prev, item.id]
                        )
                      }
                      className="flex w-full items-center gap-3 text-left text-xs text-slate-200 hover:text-white"
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-cyan-500/40'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-cyan-500/15 pt-4">
              <label className="text-xs font-medium text-slate-300">
                Paste firewall, router, or sshd_config snippet for offline review
              </label>
              <textarea
                rows={4}
                value={configPaste}
                onChange={(e) => setConfigPaste(e.target.value)}
                placeholder={'PermitRootLogin yes\nPasswordAuthentication yes\nUPnP = enabled'}
                className="mt-2 w-full rounded-xl border border-cyan-500/20 bg-[#030e15] p-3 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={analyzeConfig}
                className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
              >
                Analyze Configuration
              </button>
              <button
                type="button"
                onClick={handleSaveReport}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25"
              >
                <Save className="h-3.5 w-3.5" />
                Save Report
              </button>
            </div>
          </div>

          {configFindings && (
            <div className="archer-panel rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-white">
                Audit Findings ({configFindings.length})
              </h3>
              {configFindings.length === 0 ? (
                <p className="mt-2 text-xs text-emerald-300">All checklist items confirmed and no risky directives detected.</p>
              ) : (
                <ul className="mt-3 divide-y divide-cyan-500/10">
                  {configFindings.map((f) => (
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
          )}
        </div>
      )}

      {tab === 'learn' && (
        <div className="archer-panel rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white">Common Ports &amp; Defensive Notes</h3>
          <div className="mt-3 divide-y divide-cyan-500/10 text-xs">
            {COMMON_PORTS.map((row) => (
              <div key={row.port} className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[80px_100px_1fr] sm:items-center">
                <span className="font-mono font-bold tabular-nums text-cyan-300">TCP {row.port}</span>
                <span className="font-semibold text-white">{row.service}</span>
                <span className="text-slate-400">{row.note}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
