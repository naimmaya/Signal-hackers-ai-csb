import type { FindingSeverity, SecurityFinding } from '../types';

export interface HeaderCheckResult {
  name: string;
  present: boolean;
  value: string;
  severity: FindingSeverity;
  recommendation: string;
}

const RECOMMENDED_HEADERS: Array<{
  key: string;
  label: string;
  severity: FindingSeverity;
  recommendation: string;
}> = [
  {
    key: 'strict-transport-security',
    label: 'Strict-Transport-Security (HSTS)',
    severity: 'high',
    recommendation: 'Add: Strict-Transport-Security: max-age=31536000; includeSubDomains',
  },
  {
    key: 'content-security-policy',
    label: 'Content-Security-Policy (CSP)',
    severity: 'high',
    recommendation: "Define a strict default-src 'self' policy to mitigate XSS and data injection.",
  },
  {
    key: 'x-content-type-options',
    label: 'X-Content-Type-Options',
    severity: 'medium',
    recommendation: 'Add: X-Content-Type-Options: nosniff',
  },
  {
    key: 'x-frame-options',
    label: 'X-Frame-Options',
    severity: 'medium',
    recommendation: 'Add: X-Frame-Options: DENY (or frame-ancestors in CSP) to prevent clickjacking.',
  },
  {
    key: 'referrer-policy',
    label: 'Referrer-Policy',
    severity: 'low',
    recommendation: 'Add: Referrer-Policy: strict-origin-when-cross-origin',
  },
  {
    key: 'permissions-policy',
    label: 'Permissions-Policy',
    severity: 'low',
    recommendation: 'Restrict browser features like camera, microphone, and geolocation when unused.',
  },
];

export function analyzeHttpHeaders(headersMap: Record<string, string>): {
  checks: HeaderCheckResult[];
  findings: SecurityFinding[];
  score: number;
  riskLevel: FindingSeverity | 'safe';
} {
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(headersMap)) {
    normalized[k.trim().toLowerCase()] = String(v).trim();
  }

  const checks: HeaderCheckResult[] = [];
  const findings: SecurityFinding[] = [];
  let score = 100;

  for (const rec of RECOMMENDED_HEADERS) {
    const val = normalized[rec.key] || '';
    const present = Boolean(val);
    checks.push({
      name: rec.label,
      present,
      value: val || 'Missing',
      severity: present ? 'info' : rec.severity,
      recommendation: present ? 'Configured.' : rec.recommendation,
    });
    if (!present) {
      const deduct = rec.severity === 'high' ? 20 : rec.severity === 'medium' ? 12 : 6;
      score -= deduct;
      findings.push({
        id: `hdr-${rec.key}`,
        title: `Missing ${rec.label}`,
        severity: rec.severity,
        description: `The response does not include the ${rec.label} defensive header.`,
        recommendation: rec.recommendation,
      });
    }
  }

  if (normalized['server'] || normalized['x-powered-by']) {
    const disclosed = [normalized['server'], normalized['x-powered-by']].filter(Boolean).join(' · ');
    score -= 5;
    findings.push({
      id: 'hdr-version-leak',
      title: 'Server technology disclosure',
      severity: 'low',
      description: `Headers reveal backend stack details (${disclosed}).`,
      recommendation: 'Strip or minimize Server and X-Powered-By headers in production.',
      evidence: disclosed,
    });
  }

  const finalScore = Math.max(0, Math.min(100, score));
  const riskLevel: FindingSeverity | 'safe' =
    finalScore < 45
      ? 'high'
      : finalScore < 70
      ? 'medium'
      : finalScore < 95
      ? 'low'
      : 'safe';

  return { checks, findings, score: finalScore, riskLevel };
}

export function parseRawHeaders(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim();
    if (key && !key.startsWith('http/')) {
      result[key] = val;
    }
  }
  return result;
}
