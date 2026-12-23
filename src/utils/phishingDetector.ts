import type { FindingSeverity, SecurityFinding } from '../types';

const SUSPICIOUS_TLDS = new Set([
  'zip', 'mov', 'tk', 'ml', 'ga', 'cf', 'gq', 'top', 'xyz', 'click', 'rest', 'work', 'support', 'buzz',
]);

const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'rb.gy', 'is.gd', 'ow.ly', 'shorturl.at',
]);

const BRAND_TARGETS = [
  'paypal', 'google', 'microsoft', 'apple', 'facebook', 'instagram', 'whatsapp',
  'netflix', 'amazon', 'binance', 'bkash', 'nagad', 'rocket', 'dutchbangla', 'dbbl', 'bank',
];

const PHISHING_PATH_KEYWORDS = [
  'login', 'signin', 'verify', 'verification', 'account', 'update', 'secure',
  'password', 'reset', 'confirm', 'wallet', 'kyc', 'unlock', 'suspended', 'bonus', 'claim',
];

const MESSAGE_PATTERNS: Array<{
  id: string;
  regex: RegExp;
  severity: FindingSeverity;
  title: string;
  description: string;
  recommendation: string;
}> = [
  {
    id: 'msg-otp',
    regex: /\b(otp|pin|cvv|password|passcode|verification code)\b|ওটিপি|পিন|পাসওয়ার্ড|ভেরিফিকেশন কোড/i,
    severity: 'critical',
    title: 'Requests sensitive credentials or OTP',
    description: 'The message asks for a password, PIN, CVV, or one-time verification code.',
    recommendation: 'Never share OTPs, PINs, or passwords via chat, SMS, or phone calls.',
  },
  {
    id: 'msg-urgency',
    regex: /\b(urgent|immediately|within 24 hours|suspended|blocked|locked|expire|last warning|act now)\b|জরুরি|বন্ধ হয়ে যাবে|ব্লক|স্থগিত|শেষ সতর্কতা|এখনই/i,
    severity: 'high',
    title: 'High-pressure urgency or fear language',
    description: 'Attackers push victims to act quickly before checking whether the alert is genuine.',
    recommendation: 'Pause and verify directly inside the official app or website.',
  },
  {
    id: 'msg-prize',
    regex: /\b(congratulations|lottery|winner|free gift|cash prize|won \$|jackpot|bonus claim)\b|লটারি|জিতেছেন|পুরস্কার|ফ্রি টাকা|অভিনন্দন/i,
    severity: 'high',
    title: 'Unrealistic prize, lottery, or free-money claim',
    description: 'Unexpected reward offers are commonly used to lure clicks to credential or fee scams.',
    recommendation: 'Ignore unsolicited prize claims and avoid paying "processing fees".',
  },
  {
    id: 'msg-money',
    regex: /\b(wire transfer|gift card|crypto transfer|send money|processing fee|bkash fee|refund fee)\b|টাকা পাঠান|গিফট কার্ড|প্রসেসিং ফি/i,
    severity: 'high',
    title: 'Unusual payment or fee request',
    description: 'Requests for urgent transfers, gift cards, or upfront fees are strong scam indicators.',
    recommendation: 'Confirm the sender through an independent phone call or official support channel.',
  },
  {
    id: 'msg-generic',
    regex: /\b(dear customer|dear user|valued member|kindly click)\b/i,
    severity: 'low',
    title: 'Generic impersonal greeting',
    description: 'Mass phishing messages often avoid your real name and rely on vague greetings.',
    recommendation: 'Check the sender email domain and headers carefully before replying.',
  },
];

export interface PhishingAnalysis {
  riskLevel: FindingSeverity | 'safe';
  score: number;
  extractedUrls: string[];
  findings: SecurityFinding[];
  summary: string;
}

export function analyzeUrlIndicators(rawUrl: string): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  const trimmed = rawUrl.trim();
  if (!trimmed) return findings;

  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    findings.push({
      id: 'url-malformed',
      title: 'Malformed or obfuscated URL syntax',
      severity: 'medium',
      description: 'The link does not follow standard URL formatting.',
      recommendation: 'Avoid opening malformed links sent from unknown senders.',
      evidence: trimmed.slice(0, 120),
    });
    return findings;
  }

  const host = parsed.hostname.toLowerCase();
  const labels = host.split('.');
  const tld = labels[labels.length - 1] || '';

  if (trimmed.toLowerCase().startsWith('http://')) {
    findings.push({
      id: 'url-http',
      title: 'Unencrypted HTTP link',
      severity: 'medium',
      description: 'The link uses plain HTTP rather than HTTPS encryption.',
      recommendation: 'Never enter credentials or personal details on HTTP pages.',
      evidence: trimmed.slice(0, 120),
    });
  }

  if (parsed.username || parsed.password || trimmed.includes('@')) {
    findings.push({
      id: 'url-at-trick',
      title: 'Misleading "@" symbol in URL',
      severity: 'critical',
      description: 'Text before "@" in a URL can disguise the true destination domain after "@".',
      recommendation: 'Do not click; verify the real domain immediately following "@".',
      evidence: host,
    });
  }

  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.startsWith('[')) {
    findings.push({
      id: 'url-ip-host',
      title: 'Uses raw IP address instead of a domain name',
      severity: 'high',
      description: 'Legitimate consumer portals rarely ask users to sign in via a bare IP address.',
      recommendation: 'Treat unexpected IP-based links with extreme caution.',
      evidence: host,
    });
  }

  if (host.includes('xn--')) {
    findings.push({
      id: 'url-punycode',
      title: 'Internationalized punycode domain (homograph risk)',
      severity: 'high',
      description: 'Punycode domains ("xn--") can visually imitate trusted Latin-alphabet brands.',
      recommendation: 'Inspect the decoded domain carefully before trusting it.',
      evidence: host,
    });
  }

  if (SHORTENERS.has(host)) {
    findings.push({
      id: 'url-shortener',
      title: 'Shortened link hides the true destination',
      severity: 'medium',
      description: 'URL shorteners mask the final website before clicking.',
      recommendation: 'Only open shortened links from verified senders or check with a safe expander.',
      evidence: host,
    });
  }

  if (SUSPICIOUS_TLDS.has(tld)) {
    findings.push({
      id: 'url-tld',
      title: `High-risk top-level domain (.${tld})`,
      severity: 'medium',
      description: 'Low-cost or newly abused TLDs appear frequently in disposable phishing campaigns.',
      recommendation: 'Verify the exact official domain from a bookmark or search engine.',
      evidence: host,
    });
  }

  if (labels.length >= 4) {
    findings.push({
      id: 'url-subdomains',
      title: 'Excessive subdomain chaining',
      severity: 'medium',
      description: 'Long chains of subdomains often hide the real registered domain at the end.',
      recommendation: 'Focus strictly on the last two domain labels (e.g., example.com).',
      evidence: host,
    });
  }

  const rootLabel = labels.length >= 2 ? labels[labels.length - 2] : host;
  for (const brand of BRAND_TARGETS) {
    if (host.includes(brand) && rootLabel !== brand && !host.endsWith(`.${brand}.com`) && !host.endsWith(`.${brand}.com.bd`)) {
      findings.push({
        id: `url-brand-${brand}`,
        title: `Possible brand impersonation (${brand})`,
        severity: 'high',
        description: `The URL mentions "${brand}" outside the primary domain "${rootLabel}.${tld}".`,
        recommendation: `Visit the official ${brand} app or website directly instead of clicking this link.`,
        evidence: host,
      });
      break;
    }
  }

  const fullPath = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const matchedKeywords = PHISHING_PATH_KEYWORDS.filter((kw) => fullPath.includes(kw));
  if (matchedKeywords.length >= 1 && (findings.length > 0 || matchedKeywords.length >= 2)) {
    findings.push({
      id: 'url-path-kw',
      title: 'Account/verification keywords in URL path',
      severity: matchedKeywords.length >= 2 ? 'medium' : 'low',
      description: `The URL path contains sensitive lures: ${matchedKeywords.slice(0, 4).join(', ')}.`,
      recommendation: 'Double-check the domain spelling before entering any credentials.',
      evidence: parsed.pathname.slice(0, 100),
    });
  }

  if ((trimmed.match(/%[0-9a-f]{2}/gi) || []).length >= 5) {
    findings.push({
      id: 'url-encoding',
      title: 'Heavy URL percent-encoding detected',
      severity: 'low',
      description: 'Excessive encoded characters can obfuscate suspicious redirects or parameters.',
      recommendation: 'Be cautious with heavily obscured URLs from untrusted messages.',
    });
  }

  return findings;
}

export function analyzePhishingContent(urlInput: string, messageInput: string): PhishingAnalysis {
  const findings: SecurityFinding[] = [];
  const urlsFromMessage = (messageInput.match(/https?:\/\/[^\s"'<>]+/gi) || []).slice(0, 5);
  const allUrls = Array.from(
    new Set([urlInput.trim(), ...urlsFromMessage].filter(Boolean))
  );

  for (const u of allUrls) {
    const urlFindings = analyzeUrlIndicators(u);
    urlFindings.forEach((f, idx) => {
      findings.push({ ...f, id: `${f.id}-${allUrls.indexOf(u)}-${idx}` });
    });
  }

  for (const pat of MESSAGE_PATTERNS) {
    if (pat.regex.test(messageInput)) {
      findings.push({
        id: pat.id,
        title: pat.title,
        severity: pat.severity,
        description: pat.description,
        recommendation: pat.recommendation,
      });
    }
  }

  const penalty: Record<FindingSeverity, number> = {
    critical: 40,
    high: 25,
    medium: 14,
    low: 6,
    info: 0,
  };
  const score = Math.min(100, findings.reduce((sum, f) => sum + penalty[f.severity], 0));

  const riskLevel: FindingSeverity | 'safe' =
    score >= 70
      ? 'critical'
      : score >= 40
      ? 'high'
      : score >= 20
      ? 'medium'
      : score > 0
      ? 'low'
      : 'safe';

  const summary =
    riskLevel === 'safe'
      ? 'No obvious phishing indicators were matched locally. Always verify unexpected senders directly.'
      : riskLevel === 'critical' || riskLevel === 'high'
      ? `Detected ${findings.length} strong phishing indicator${findings.length === 1 ? '' : 's'}. Do NOT open links or share OTP/passwords.`
      : `Detected ${findings.length} cautious indicator${findings.length === 1 ? '' : 's'}. Verify the sender through an official channel.`;

  return {
    riskLevel,
    score,
    extractedUrls: allUrls,
    findings,
    summary,
  };
}
