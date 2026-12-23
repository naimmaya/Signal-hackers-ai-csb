import type { FindingSeverity, SecurityFinding } from '../types';

export type SupportedScanLang = 'html' | 'css' | 'javascript' | 'python';

interface ScanRule {
  id: string;
  languages: SupportedScanLang[];
  pattern: RegExp;
  title: string;
  severity: FindingSeverity;
  description: string;
  recommendation: string;
  fixSnippet: string;
}

const RULES: ScanRule[] = [
  {
    id: 'js-innerhtml',
    languages: ['javascript', 'html'],
    pattern: /\.(innerHTML|outerHTML)\s*=/i,
    title: 'Potential DOM XSS via innerHTML / outerHTML',
    severity: 'high',
    description:
      'Directly assigning dynamic HTML strings to innerHTML or outerHTML can execute untrusted scripts in a visitor browser.',
    recommendation: 'Use textContent for plain text or sanitize markup with a strict allowlist library.',
    fixSnippet: 'el.textContent = userInput;',
  },
  {
    id: 'js-doc-write',
    languages: ['javascript', 'html'],
    pattern: /document\.write(ln)?\s*\(/i,
    title: 'Unsafe document.write() call',
    severity: 'high',
    description: 'document.write() can inject untrusted HTML and block page rendering.',
    recommendation: 'Create DOM nodes safely using document.createElement() and textContent.',
    fixSnippet: 'const node = document.createElement("p");\nnode.textContent = message;\ncontainer.appendChild(node);',
  },
  {
    id: 'js-dangerous-html',
    languages: ['javascript'],
    pattern: /dangerouslySetInnerHTML/i,
    title: 'React dangerouslySetInnerHTML usage',
    severity: 'high',
    description: 'Rendering raw HTML strings in React bypasses built-in escaping and risks XSS.',
    recommendation: 'Render JSX directly or sanitize strictly with DOMPurify before passing HTML.',
    fixSnippet: '<div>{plainText}</div>',
  },
  {
    id: 'js-eval',
    languages: ['javascript', 'html'],
    pattern: /\beval\s*\(|new\s+Function\s*\(/i,
    title: 'Dynamic code execution (eval / new Function)',
    severity: 'critical',
    description: 'Executing dynamic strings as code allows arbitrary script injection if input is untrusted.',
    recommendation: 'Use JSON.parse() for data or explicit lookup maps instead of dynamic code execution.',
    fixSnippet: 'const data = JSON.parse(rawText);',
  },
  {
    id: 'js-timeout-str',
    languages: ['javascript'],
    pattern: /set(Timeout|Interval)\s*\(\s*['"`]/i,
    title: 'String passed to setTimeout / setInterval',
    severity: 'medium',
    description: 'Passing a string to timer functions behaves like eval() and weakens CSP compatibility.',
    recommendation: 'Pass a function reference instead of a code string.',
    fixSnippet: 'setTimeout(() => handleRefresh(), 1000);',
  },
  {
    id: 'js-sql-concat',
    languages: ['javascript'],
    pattern: /(SELECT|INSERT|UPDATE|DELETE)\s+.+(\+\s*\w+|\$\{)/i,
    title: 'Possible SQL injection via string concatenation',
    severity: 'critical',
    description: 'Concatenating variables directly into SQL query strings lets attackers alter query logic.',
    recommendation: 'Always use parameterized queries or prepared statements.',
    fixSnippet: 'const rows = await db.query("SELECT * FROM users WHERE id = $1", [userId]);',
  },
  {
    id: 'js-child-exec',
    languages: ['javascript'],
    pattern: /\bchild_process\b|\bexecSync\s*\(|\bexec\s*\(/,
    title: 'Potential OS command execution risk',
    severity: 'high',
    description: 'Passing untrusted input to shell execution commands can lead to command injection.',
    recommendation: 'Prefer execFile/spawn with an argument array and shell: false, validating inputs strictly.',
    fixSnippet: 'execFile("git", ["status", "--short"], { shell: false }, cb);',
  },
  {
    id: 'js-weak-rand',
    languages: ['javascript'],
    pattern: /Math\.random\s*\(\)/,
    title: 'Weak randomness (Math.random)',
    severity: 'low',
    description: 'Math.random() is predictable and unsuitable for security tokens, OTPs, or session IDs.',
    recommendation: 'Use Web Crypto crypto.getRandomValues() or Node crypto.randomBytes().',
    fixSnippet: 'const token = crypto.randomUUID();',
  },
  {
    id: 'js-storage-token',
    languages: ['javascript'],
    pattern: /localStorage\.setItem\s*\(\s*['"`][^'"`]*(token|jwt|auth|secret|pass)/i,
    title: 'Sensitive token stored in localStorage',
    severity: 'medium',
    description: 'Values in localStorage are readable by any script on the origin if XSS occurs.',
    recommendation: 'Use HttpOnly Secure cookies or keep short-lived tokens strictly in memory.',
    fixSnippet: '// Keep bearer tokens in React state/memory or HttpOnly cookies.',
  },
  {
    id: 'all-secret',
    languages: ['javascript', 'python', 'html', 'css'],
    pattern: /(api[_-]?key|secret|password|private[_-]?key|auth[_-]?token)\s*[:=]\s*['"`][A-Za-z0-9_\-./+]{8,}['"`]/i,
    title: 'Possible hardcoded secret or credential',
    severity: 'critical',
    description: 'Storing API keys, tokens, or passwords in source code exposes them in repositories and bundles.',
    recommendation: 'Move secrets to server-side environment variables and rotate any exposed credentials.',
    fixSnippet: 'const apiKey = process.env.SERVICE_API_KEY;',
  },
  {
    id: 'all-provider-key',
    languages: ['javascript', 'python', 'html'],
    pattern: /(AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,})/,
    title: 'Recognized API key format detected',
    severity: 'critical',
    description: 'A string matching a known cloud or code-host API key pattern appears in the source.',
    recommendation: 'Revoke this key immediately and keep credentials strictly in server-side env secrets.',
    fixSnippet: '# Store secret only in server environment (.env excluded from git).',
  },
  {
    id: 'all-http-url',
    languages: ['javascript', 'python', 'html', 'css'],
    pattern: /http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0)[a-z0-9.-]+/i,
    title: 'Unencrypted HTTP endpoint reference',
    severity: 'low',
    description: 'Plain HTTP traffic can be intercepted or modified in transit.',
    recommendation: 'Upgrade external resource and API links to HTTPS.',
    fixSnippet: 'https://example.com/resource',
  },
  {
    id: 'html-inline-handler',
    languages: ['html'],
    pattern: /\son(click|load|error|mouseover|focus|input|submit)\s*=\s*['"]/i,
    title: 'Inline HTML event handler',
    severity: 'medium',
    description: 'Inline event handlers complicate Content Security Policy (CSP) hardening and increase XSS risk.',
    recommendation: 'Attach event listeners via external JavaScript with addEventListener().',
    fixSnippet: 'button.addEventListener("click", handleAction);',
  },
  {
    id: 'html-target-blank',
    languages: ['html'],
    pattern: /target\s*=\s*['"]_blank['"](?![^>]*rel\s*=\s*['"][^'"]*noopener)/i,
    title: 'External target="_blank" link missing rel="noopener"',
    severity: 'low',
    description: 'Older browsers allow opened tabs to access window.opener unless rel="noopener noreferrer" is set.',
    recommendation: 'Always include rel="noopener noreferrer" with target="_blank".',
    fixSnippet: '<a href="https://example.com" target="_blank" rel="noopener noreferrer">Open</a>',
  },
  {
    id: 'css-expression',
    languages: ['css', 'html'],
    pattern: /expression\s*\(|javascript\s*:/i,
    title: 'Unsafe CSS expression or javascript: URI',
    severity: 'high',
    description: 'Legacy CSS expressions and javascript: URIs can execute unintended script code.',
    recommendation: 'Remove dynamic expressions and restrict url() values to safe relative or HTTPS paths.',
    fixSnippet: 'background-image: url("/assets/banner.png");',
  },
  {
    id: 'css-import-http',
    languages: ['css'],
    pattern: /@import\s+url\(\s*['"]?http:\/\//i,
    title: 'Insecure stylesheet @import over HTTP',
    severity: 'medium',
    description: 'Loading external CSS over plain HTTP allows tampering with page layout or exfiltration.',
    recommendation: 'Host fonts/styles locally or load exclusively over HTTPS.',
    fixSnippet: '@import url("https://example.com/styles.css");',
  },
  {
    id: 'py-eval-exec',
    languages: ['python'],
    pattern: /\b(eval|exec)\s*\(/,
    title: 'Python dynamic code execution (eval / exec)',
    severity: 'critical',
    description: 'Calling eval() or exec() on untrusted input grants arbitrary code execution.',
    recommendation: 'Use ast.literal_eval() for safe literal parsing or explicit dictionaries.',
    fixSnippet: 'import ast\ndata = ast.literal_eval(raw_value)',
  },
  {
    id: 'py-pickle',
    languages: ['python'],
    pattern: /\bpickle\.(load|loads)\s*\(/,
    title: 'Unsafe deserialization via pickle',
    severity: 'critical',
    description: 'Unpickling untrusted data can execute arbitrary Python code during deserialization.',
    recommendation: 'Use JSON or strictly typed schemas instead of pickle for external data.',
    fixSnippet: 'import json\npayload = json.loads(raw_text)',
  },
  {
    id: 'py-yaml',
    languages: ['python'],
    pattern: /yaml\.load\s*\((?![^)]*SafeLoader)/,
    title: 'Unsafe PyYAML yaml.load() without SafeLoader',
    severity: 'high',
    description: 'Using yaml.load() with the default loader can instantiate arbitrary Python objects.',
    recommendation: 'Use yaml.safe_load() instead.',
    fixSnippet: 'data = yaml.safe_load(stream)',
  },
  {
    id: 'py-subprocess-shell',
    languages: ['python'],
    pattern: /subprocess\.\w+\([^)]*shell\s*=\s*True|os\.system\s*\(/,
    title: 'Command injection risk (shell=True / os.system)',
    severity: 'critical',
    description: 'Running shell strings allows attackers to inject extra commands with shell metacharacters.',
    recommendation: 'Pass command arguments as a list with shell=False.',
    fixSnippet: 'subprocess.run(["ls", "-l", safe_path], shell=False, check=True)',
  },
  {
    id: 'py-sql-fstring',
    languages: ['python'],
    pattern: /execute\s*\(\s*(f['"]|['"][^'"]*%\s|['"][^'"]*\.format\()/,
    title: 'Possible SQL injection in Python query',
    severity: 'critical',
    description: 'Formatting variables directly into SQL statements allows injection attacks.',
    recommendation: 'Use parameterized placeholders supported by your database driver.',
    fixSnippet: 'cursor.execute("SELECT * FROM users WHERE email = %s", (email,))',
  },
  {
    id: 'py-verify-false',
    languages: ['python'],
    pattern: /verify\s*=\s*False/,
    title: 'TLS certificate verification disabled',
    severity: 'high',
    description: 'Setting verify=False makes HTTPS requests vulnerable to interception and spoofing.',
    recommendation: 'Keep certificate verification enabled and configure trusted CA bundles properly.',
    fixSnippet: 'requests.get("https://example.com", timeout=10, verify=True)',
  },
  {
    id: 'py-debug',
    languages: ['python'],
    pattern: /\bdebug\s*=\s*True\b/i,
    title: 'Debug mode enabled in Python app',
    severity: 'medium',
    description: 'Debug mode can expose stack traces, secrets, or interactive debuggers in production.',
    recommendation: 'Control debug mode using an environment variable defaulting to False.',
    fixSnippet: 'DEBUG = os.getenv("APP_DEBUG", "false").lower() == "true"',
  },
  {
    id: 'py-hash-weak',
    languages: ['python'],
    pattern: /hashlib\.(md5|sha1)\s*\(/,
    title: 'Weak cryptographic hash algorithm (MD5 / SHA-1)',
    severity: 'medium',
    description: 'MD5 and SHA-1 are vulnerable to collisions and unsafe for passwords or integrity verification.',
    recommendation: 'Use SHA-256 for integrity checks and Argon2/scrypt/bcrypt for passwords.',
    fixSnippet: 'digest = hashlib.sha256(data).hexdigest()',
  },
];

export function detectLanguageFromFilename(name: string): SupportedScanLang {
  const lower = name.toLowerCase();
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  return 'javascript';
}

export function scanSourceCode(
  code: string,
  language: SupportedScanLang
): { findings: SecurityFinding[]; score: number; riskLevel: FindingSeverity | 'safe' } {
  const lines = code.split(/\r?\n/);
  const findings: SecurityFinding[] = [];
  const seenLineRule = new Set<string>();

  for (const rule of RULES) {
    if (!rule.languages.includes(language)) continue;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;
      if (rule.pattern.test(line)) {
        const key = `${rule.id}:${i}`;
        if (seenLineRule.has(key)) continue;
        seenLineRule.add(key);
        findings.push({
          id: `${rule.id}-${i + 1}`,
          title: rule.title,
          severity: rule.severity,
          description: rule.description,
          recommendation: rule.recommendation,
          line: i + 1,
          evidence: line.trim().slice(0, 140),
          fixSnippet: rule.fixSnippet,
        });
      }
    }
  }

  const penalty: Record<FindingSeverity, number> = {
    critical: 28,
    high: 18,
    medium: 10,
    low: 4,
    info: 0,
  };
  const totalPenalty = findings.reduce((acc, f) => acc + penalty[f.severity], 0);
  const score = Math.max(0, 100 - totalPenalty);

  const hasCritical = findings.some((f) => f.severity === 'critical');
  const hasHigh = findings.some((f) => f.severity === 'high');
  const hasMedium = findings.some((f) => f.severity === 'medium');
  const hasLow = findings.some((f) => f.severity === 'low');

  const riskLevel: FindingSeverity | 'safe' = hasCritical
    ? 'critical'
    : hasHigh
    ? 'high'
    : hasMedium
    ? 'medium'
    : hasLow
    ? 'low'
    : 'safe';

  return { findings, score, riskLevel };
}
