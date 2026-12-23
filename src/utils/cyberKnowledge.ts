import type { SoulLanguage } from '../types';

interface CyberTopic {
  keywords: string[];
  en: string;
  bn: string;
}

const TOPICS: CyberTopic[] = [
  {
    keywords: ['xss', 'cross site scripting', 'ক্রস সাইট'],
    en: 'Cross-Site Scripting (XSS) happens when untrusted input executes as script in a browser.\n1. Escape output and prefer textContent over innerHTML.\n2. Deploy a strict Content-Security-Policy (CSP).\n3. Validate input length and types on the server.\n4. Use HttpOnly cookies for session tokens.',
    bn: 'Cross-Site Scripting (XSS) হয় যখন অবিশ্বস্ত ইনপুট ব্রাউজারে স্ক্রিপ্ট হিসেবে রান করে।\n১. innerHTML-এর বদলে textContent ব্যবহার করুন।\n২. শক্তিশালী Content-Security-Policy (CSP) চালু করুন।\n৩. সার্ভারে ইনপুট যাচাই করুন।\n৪. সেশন কুকিতে HttpOnly ও Secure ফ্ল্যাগ দিন।',
  },
  {
    keywords: ['sql injection', 'sqli', 'এসকিউএল'],
    en: 'SQL Injection occurs when user input is concatenated into database queries.\n1. Always use parameterized queries or prepared statements.\n2. Apply least-privilege database user accounts.\n3. Validate expected data types before querying.\n4. Disable verbose SQL error messages in production.',
    bn: 'SQL Injection ঘটে যখন ইউজার ইনপুট সরাসরি ডাটাবেজ কুয়েরিতে যোগ করা হয়।\n১. সবসময় parameterized query বা prepared statement ব্যবহার করুন।\n২. ডাটাবেজ ইউজারের অনুমতি সীমিত রাখুন (least privilege)।\n৩. কুয়েরির আগে ইনপুট টাইপ যাচাই করুন।\n৪. প্রোডাকশনে বিস্তারিত SQL এরর লুকিয়ে রাখুন।',
  },
  {
    keywords: ['phishing', 'ফিশিং', 'scam', 'প্রতারণা'],
    en: 'Phishing tricks people into revealing OTPs, passwords, or clicking fake login links.\n1. Check the exact root domain before signing in.\n2. Never share OTP, PIN, or passwords via SMS/chat.\n3. Watch for urgency ("account blocked") or prize lures.\n4. Enable hardware-key or authenticator-app 2FA.',
    bn: 'ফিশিং-এ প্রতারকরা ভুয়া লিংক বা জরুরি বার্তা দিয়ে OTP ও পাসওয়ার্ড হাতিয়ে নেয়।\n১. লগইন করার আগে আসল ডোমেইন নাম ভালোভাবে দেখুন।\n২. কখনোই SMS বা চ্যাটে OTP/PIN শেয়ার করবেন না।\n৩. "অ্যাকাউন্ট বন্ধ হবে" বা লটারির লোভ দেখানো বার্তা এড়িয়ে চলুন।\n৪. টু-ফ্যাক্টর অথেনটিকেশন (2FA) চালু রাখুন।',
  },
  {
    keywords: ['csrf', 'সিএসআরএফ'],
    en: 'CSRF tricks a signed-in browser into sending an unintended request.\n1. Use SameSite cookie settings appropriately.\n2. Require anti-CSRF tokens or verify Origin/Host headers.\n3. Avoid performing state changes with GET requests.',
    bn: 'CSRF আক্রমণে লগইন করা ব্রাউজার দিয়ে অজান্তেই অনাকাঙ্ক্ষিত রিকোয়েস্ট পাঠানো হয়।\n১. উপযুক্ত SameSite কুকি সেটিং ব্যবহার করুন।\n২. CSRF টোকেন অথবা Origin হেডার যাচাই করুন।\n৩. ডাটা পরিবর্তনের কাজে GET রিকোয়েস্ট ব্যবহার করবেন না।',
  },
  {
    keywords: ['ssrf', 'এসএসআরএফ'],
    en: 'SSRF tricks a server into fetching internal or metadata URLs.\n1. Allowlist trusted hostnames and restrict to http/https.\n2. Block loopback, private RFC1918, and 169.254.169.254 metadata IPs.\n3. Resolve DNS and validate the target IP before connecting.',
    bn: 'SSRF আক্রমণে সার্ভারকে অভ্যন্তরীণ বা প্রাইভেট অ্যাড্রেসে রিকোয়েস্ট পাঠাতে বাধ্য করা হয়।\n১. বিশ্বস্ত ডোমেইন allowlist ব্যবহার করুন।\n২. localhost, private IP ও 169.254.169.254 ব্লক করুন।\n৩. কানেক্ট করার আগে DNS রেজলভ করে IP যাচাই করুন।',
  },
  {
    keywords: ['owasp', 'ওআসপ'],
    en: 'OWASP Top 10 highlights the most critical web risks including Broken Access Control, Cryptographic Failures, Injection, Insecure Design, Security Misconfiguration, and SSRF. Use our Code Scanner and Website Security Center to check your own apps defensively.',
    bn: 'OWASP Top 10 হলো ওয়েব অ্যাপের প্রধান ১০টি নিরাপত্তা ঝুঁকির তালিকা (যেমন Broken Access Control, Injection, Misconfiguration, SSRF)। নিজের অ্যাপ যাচাই করতে আমাদের Code Scanner ও Website Security Center ব্যবহার করুন।',
  },
  {
    keywords: ['password', '2fa', 'mfa', 'পাসওয়ার্ড', 'টু-ফ্যাক্টর'],
    en: 'Account hardening checklist:\n1. Use unique 14+ character passphrases in a password manager.\n2. Turn on authenticator-app or passkey 2FA.\n3. Review active sessions and revoke unknown devices.\n4. Store passwords server-side with Argon2, scrypt, or bcrypt.',
    bn: 'অ্যাকাউন্ট সুরক্ষার চেকলিস্ট:\n১. প্রতিটি অ্যাকাউন্টে আলাদা ও ১৪+ অক্ষরের শক্ত পাসওয়ার্ড ব্যবহার করুন।\n২. Authenticator অ্যাপ বা passkey ভিত্তিক 2FA চালু করুন।\n৩. অচেনা লগইন সেশন রিমুভ করুন।\n৪. সার্ভারে পাসওয়ার্ড সবসময় Argon2, scrypt বা bcrypt দিয়ে হ্যাশ করুন।',
  },
  {
    keywords: ['ethical hacking', 'ইথিক্যাল হ্যাকিং', 'roadmap', 'কীভাবে শিখবো', 'how to learn'],
    en: 'Ethical hacking learning roadmap (authorized & defensive):\n1. Networking basics (TCP/IP, DNS, HTTP, TLS).\n2. Linux fundamentals (try our Linux Learning Lab!).\n3. Web security & OWASP Top 10.\n4. Cryptography & log forensics (practice in our CTF Training Lab!).\n5. Always test strictly on systems you own or have written permission to assess.',
    bn: 'ইথিক্যাল হ্যাকিং শেখার নিরাপদ রোডম্যাপ:\n১. নেটওয়ার্কিং বেসিক (TCP/IP, DNS, HTTP, TLS)।\n২. Linux কমান্ড ও ফাইল পারমিশন (Linux Learning Lab-এ অনুশীলন করুন)।\n৩. ওয়েব সিকিউরিটি ও OWASP Top 10।\n৪. ক্রিপ্টোগ্রাফি ও ফরেনসিক্স (CTF Training Lab-এ প্র্যাকটিস করুন)।\n৫. সবসময় কেবল নিজের বা লিখিত অনুমতিপ্রাপ্ত সিস্টেমে টেস্ট করুন।',
  },
  {
    keywords: ['ssl', 'tls', 'https', 'certificate', 'সার্টিফিকেট'],
    en: 'TLS/SSL encrypts traffic between browsers and servers.\n1. Enforce HTTPS with HSTS.\n2. Renew certificates before expiry (automate with ACME).\n3. Disable legacy TLS 1.0/1.1 protocols.\n4. Verify certificate chains and hostname SAN matches.',
    bn: 'TLS/SSL ব্রাউজার ও সার্ভারের মধ্যকার ডাটা এনক্রিপ্ট করে।\n১. HSTS দিয়ে HTTPS বাধ্যতামূলক করুন।\n২. মেয়াদ শেষ হওয়ার আগেই সার্টিফিকেট রিনিউ করুন।\n৩. পুরনো TLS 1.0/1.1 বন্ধ রাখুন।\n৪. সার্টিফিকেট চেইন ও ডোমেইন নাম ম্যাচ আছে কিনা দেখুন।',
  },
  {
    keywords: ['linux', 'লিনাক্স', 'chmod', 'grep'],
    en: 'Core defensive Linux commands: ls -la (inspect hidden files), chmod (restrict file permissions), grep -rn (search logs), ps/ss (inspect processes and listening ports). Open the Linux Learning Lab in the sidebar to practice safely.',
    bn: 'গুরুত্বপূর্ণ Linux ডিফেন্সিভ কমান্ড: ls -la (হিডেন ফাইল দেখা), chmod (ফাইল পারমিশন সীমিত করা), grep -rn (লগ খোঁজা), ps/ss (প্রসেস ও পোর্ট দেখা)। নিরাপদে প্র্যাকটিস করতে সাইডবার থেকে Linux Learning Lab খুলুন।',
  },
  {
    keywords: ['malware', 'ransomware', 'ম্যালওয়্যার', 'র‍্যানসমওয়্যার'],
    en: 'Malware defense basics:\n1. Never run unknown executables or double-extension files (.pdf.exe).\n2. Keep OS, browser, and antivirus patched.\n3. Maintain offline 3-2-1 backups against ransomware.\n4. Use our Malware Analysis Education module to inspect static metadata safely without executing files.',
    bn: 'ম্যালওয়্যার প্রতিরোধের নিয়ম:\n১. অচেনা ফাইল বা ডাবল এক্সটেনশন (.pdf.exe) কখনোই ওপেন করবেন না।\n২. OS, ব্রাউজার ও অ্যান্টিভাইরাস আপডেটেড রাখুন।\n৩. র‍্যানসমওয়্যার থেকে বাঁচতে অফলাইন ব্যাকআপ রাখুন।\n৪. ফাইল রান না করে আমাদের Malware Education মডিউলে নিরাপদে মেটাডেটা যাচাই করুন।',
  },
  {
    keywords: ['incident', 'hacked', 'হ্যাক', 'রিসপন্স', 'breach'],
    en: 'Incident response steps if you suspect a compromise:\n1. Disconnect the affected device from the network to contain spread.\n2. Change passwords and revoke active sessions from a clean device.\n3. Preserve logs and note timestamps before wiping.\n4. Report to your organization CERT / BD e-GOV CIRT if critical.',
    bn: 'হ্যাক হয়েছে সন্দেহ হলে করণীয়:\n১. ক্ষতি ছড়ানো রোধে আক্রান্ত ডিভাইস নেটওয়ার্ক থেকে বিচ্ছিন্ন করুন।\n২. নিরাপদ অন্য ডিভাইস থেকে পাসওয়ার্ড বদলান ও সেশন লগআউট করুন।\n৩. রিসেটের আগে লগ ও সময় লিখে রাখুন।\n৪. গুরুতর হলে সংশ্লিষ্ট CERT / BD e-GOV CIRT-এ রিপোর্ট করুন।',
  },
];

export function answerCyberQuestion(input: string, language: SoulLanguage): string | null {
  const lower = input.toLowerCase();
  for (const topic of TOPICS) {
    if (topic.keywords.some((kw) => lower.includes(kw))) {
      return language === 'bengali' ? topic.bn : topic.en;
    }
  }
  return null;
}
