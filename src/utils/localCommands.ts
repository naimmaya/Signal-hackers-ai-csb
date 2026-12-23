import type { AppView, ClientToolAction, PanelType, QuickLaunchAction, SoulConfig } from '../types';
import { answerCyberQuestion } from './cyberKnowledge';

export interface LocalCommandResult {
  reply: string;
  actions: ClientToolAction[];
  actionLabels: string[];
  quickLaunch?: QuickLaunchAction[];
  handled: boolean;
  requiresConfirmation?: boolean;
}

const KNOWN_APPS: Array<{
  keywords: string[];
  name: string;
  url: string;
  nativeUrl?: string;
}> = [
  { keywords: ['youtube', 'ইউটিউব'], name: 'YouTube', url: 'https://www.youtube.com', nativeUrl: 'vnd.youtube://' },
  { keywords: ['facebook', 'ফেসবুক', 'fb'], name: 'Facebook', url: 'https://www.facebook.com', nativeUrl: 'fb://feed' },
  { keywords: ['instagram', 'ইনস্টাগ্রাম', 'insta'], name: 'Instagram', url: 'https://www.instagram.com', nativeUrl: 'instagram://app' },
  { keywords: ['whatsapp', 'হোয়াটসঅ্যাপ'], name: 'WhatsApp', url: 'https://web.whatsapp.com', nativeUrl: 'whatsapp://send' },
  { keywords: ['google', 'গুগল'], name: 'Google', url: 'https://www.google.com' },
  { keywords: ['github', 'গিটহাব'], name: 'GitHub', url: 'https://github.com' },
  { keywords: ['gmail', 'mail', 'জিমেইল'], name: 'Gmail', url: 'https://mail.google.com', nativeUrl: 'googlegmail://' },
];

const PANEL_MATCHES: Array<{ keywords: string[]; panel: PanelType; label: string }> = [
  { keywords: ['setting', 'সেটিং'], panel: 'settings', label: 'Settings' },
  { keywords: ['memory', 'মেমোরি'], panel: 'memory', label: 'Memory' },
  { keywords: ['task', 'টাস্ক'], panel: 'tasks', label: 'Tasks' },
  { keywords: ['soul', 'persona', 'সোল'], panel: 'soul', label: 'Soul' },
  { keywords: ['headline', 'হেডলাইন'], panel: 'headlines', label: 'Headlines' },
  { keywords: ['phone control', 'control hub', 'ফোন কন্ট্রোল'], panel: 'control', label: 'Phone Control' },
];

const VIEW_MATCHES: Array<{ keywords: string[]; view: AppView; label: string }> = [
  { keywords: ['website security', 'ssl', 'header', 'ওয়েবসাইট সিকিউরিটি', 'ওয়েবসাইট সিকিউরিটি'], view: 'website', label: 'Website Security Center' },
  { keywords: ['ip intel', 'ip lookup', 'dns lookup', 'আইপি'], view: 'ip', label: 'IP Intelligence' },
  { keywords: ['code scan', 'code security', 'কোড স্ক্যান'], view: 'code', label: 'Code Security Scanner' },
  { keywords: ['network', 'নেটওয়ার্ক', 'নেটওয়ার্ক', 'inventory'], view: 'network', label: 'Network Security Center' },
  { keywords: ['phishing', 'ফিশিং', 'url check'], view: 'phishing', label: 'Phishing Detector' },
  { keywords: ['malware', 'ম্যালওয়্যার', 'ম্যালওয়্যার', 'static file'], view: 'malware', label: 'Malware Education' },
  { keywords: ['linux', 'terminal', 'লিনাক্স', 'টার্মিনাল'], view: 'linux', label: 'Linux Learning Lab' },
  { keywords: ['ctf', 'challenge', 'সিটিএফ'], view: 'ctf', label: 'CTF Training Lab' },
  { keywords: ['security news', 'cve', 'advisory', 'নিউজ'], view: 'news', label: 'Security News' },
  { keywords: ['report', 'pdf', 'রিপোর্ট'], view: 'reports', label: 'Report Center' },
  { keywords: ['dashboard', 'overview', 'home', 'ড্যাশবোর্ড'], view: 'overview', label: 'Overview' },
];

export function runLocalCommand(input: string, soul: SoulConfig): LocalCommandResult {
  const raw = input.trim();
  const lower = raw.toLowerCase();
  const now = Date.now();
  const isBn = soul.language === 'bengali';

  // 1. Timer commands
  const timerMatch = lower.match(
    /(\d+)\s*(sec|secs|second|seconds|সেকেন্ড|min|mins|minute|minutes|মিনিট|hour|hours|hr|hrs|ঘণ্টা|ঘন্টা)/
  );
  if (timerMatch && /timer|টাইমার|alarm|অ্যালার্ম/.test(lower)) {
    const qty = Math.max(1, parseInt(timerMatch[1], 10));
    const unit = timerMatch[2];
    const seconds = /sec|সেকেন্ড/.test(unit)
      ? qty
      : /hour|hr|ঘণ্টা|ঘন্টা/.test(unit)
      ? qty * 3600
      : qty * 60;
    const label = `${qty} ${unit} timer`;
    return {
      handled: true,
      reply: isBn ? `${qty} ${unit} এর টাইমার চালু করা হয়েছে।` : `Timer set for ${qty} ${unit}.`,
      actions: [{ type: 'set_timer', payload: { label, seconds } }],
      actionLabels: [`Timer: ${label}`],
    };
  }

  // 2. Call commands (flagged as sensitive for explicit confirmation)
  if (/\bcall\b|কল\b|phone\b|ফোন\b/.test(lower) && !lower.includes('phone control')) {
    const numMatch = raw.match(/\+?\d[\d\s\-()]{3,}\d/);
    if (numMatch) {
      const cleanNumber = numMatch[0].replace(/[\s\-()]/g, '');
      const href = `tel:${cleanNumber}`;
      const ql: QuickLaunchAction = {
        id: `call-${now}`,
        name: `Call ${cleanNumber}`,
        url: href,
        nativeUrl: href,
        kind: 'call',
        reason: 'Open phone dialer',
      };
      return {
        handled: true,
        requiresConfirmation: true,
        reply: isBn
          ? `${cleanNumber} নম্বরে কল করার জন্য নিশ্চিতকরণ প্রয়োজন।`
          : `Prepared dialer action for ${cleanNumber}. Please confirm before opening.`,
        actions: [
          {
            type: 'phone_action',
            payload: {
              id: ql.id,
              kind: 'call',
              title: ql.name,
              detail: cleanNumber,
              href,
              nativeHref: href,
              timestamp: new Date(now).toISOString(),
            },
          },
        ],
        actionLabels: [ql.name],
        quickLaunch: [ql],
      };
    }
  }

  // 3. WhatsApp draft
  if (/whatsapp|হোয়াটসঅ্যাপ/.test(lower)) {
    const afterColon = raw.includes(':') ? raw.split(':').slice(1).join(':').trim() : '';
    const text = afterColon || raw.replace(/whatsapp\s*(e|এ)?\s*(message)?\s*(pathao|send|পাঠাও)?/i, '').trim();
    const numMatch = raw.match(/\+?\d{7,15}/);
    const phoneDigits = numMatch ? numMatch[0].replace(/\D/g, '') : '';
    const encoded = encodeURIComponent(text);
    const webUrl = phoneDigits
      ? `https://wa.me/${phoneDigits}${text ? `?text=${encoded}` : ''}`
      : `https://wa.me/${text ? `?text=${encoded}` : ''}`;
    const nativeUrl = `whatsapp://send?${phoneDigits ? `phone=${phoneDigits}&` : ''}text=${encoded}`;
    const ql: QuickLaunchAction = {
      id: `wa-${now}`,
      name: phoneDigits ? `WhatsApp ${phoneDigits}` : 'WhatsApp Draft',
      url: webUrl,
      nativeUrl,
      kind: 'whatsapp',
      reason: text || 'Open WhatsApp',
    };
    return {
      handled: true,
      requiresConfirmation: true,
      reply: isBn
        ? 'WhatsApp মেসেজ ড্রাফট প্রস্তুত। পাঠানোর আগে নিশ্চিত করুন।'
        : 'WhatsApp draft is ready. Confirm before opening externally.',
      actions: [
        {
          type: 'phone_action',
          payload: {
            id: ql.id,
            kind: 'whatsapp',
            title: ql.name,
            detail: text || 'Open WhatsApp',
            href: webUrl,
            nativeHref: nativeUrl,
            timestamp: new Date(now).toISOString(),
          },
        },
      ],
      actionLabels: [ql.name],
      quickLaunch: [ql],
    };
  }

  // 4. SMS draft
  if (/\bsms\b|এসএমএস|text message/.test(lower)) {
    const afterColon = raw.includes(':') ? raw.split(':').slice(1).join(':').trim() : '';
    const body = afterColon || '';
    const numMatch = raw.match(/\+?\d{5,15}/);
    const number = numMatch ? numMatch[0] : '';
    const href = `sms:${number}${body ? `?body=${encodeURIComponent(body)}` : ''}`;
    const ql: QuickLaunchAction = {
      id: `sms-${now}`,
      name: number ? `SMS ${number}` : 'SMS Draft',
      url: href,
      nativeUrl: href,
      kind: 'sms',
      reason: body || 'Open Messages',
    };
    return {
      handled: true,
      requiresConfirmation: true,
      reply: isBn
        ? 'SMS ড্রাফট তৈরি হয়েছে। Open চাপার আগে নিশ্চিত করুন।'
        : 'SMS draft ready. Please confirm before opening Messages.',
      actions: [
        {
          type: 'phone_action',
          payload: {
            id: ql.id,
            kind: 'sms',
            title: ql.name,
            detail: body || 'Open Messages',
            href,
            nativeHref: href,
            timestamp: new Date(now).toISOString(),
          },
        },
      ],
      actionLabels: [ql.name],
      quickLaunch: [ql],
    };
  }

  // 5. Email draft
  if (/\bemail\b|ইমেইল/.test(lower) && !/open gmail|gmail/.test(lower)) {
    const subjMatch = raw.match(/subject\s+(.+)/i);
    const subject = subjMatch ? subjMatch[1].trim() : 'Quick Message';
    const emailMatch = raw.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
    const to = emailMatch ? emailMatch[0] : '';
    const href = `mailto:${to}?subject=${encodeURIComponent(subject)}`;
    const ql: QuickLaunchAction = {
      id: `mail-${now}`,
      name: to ? `Email ${to}` : 'Email Draft',
      url: href,
      nativeUrl: href,
      kind: 'email',
      reason: subject,
    };
    return {
      handled: true,
      requiresConfirmation: true,
      reply: isBn ? `ইমেইল ড্রাফট প্রস্তুত (${subject})।` : `Email draft ready with subject "${subject}".`,
      actions: [
        {
          type: 'phone_action',
          payload: {
            id: ql.id,
            kind: 'email',
            title: ql.name,
            detail: subject,
            href,
            nativeHref: href,
            timestamp: new Date(now).toISOString(),
          },
        },
      ],
      actionLabels: [ql.name],
      quickLaunch: [ql],
    };
  }

  // 6. Maps search
  if (/\bmap\b|\bmaps\b|ম্যাপ|direction|রাস্তা/.test(lower)) {
    const cleaned = raw
      .replace(/open\s+maps?|map\s+open\s*koro|maps?\s+kholo|er\s+map|ম্যাপ\s*খোলো|ম্যাপ/gi, '')
      .trim();
    const query = cleaned || 'Dhaka';
    const href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    const ql: QuickLaunchAction = {
      id: `map-${now}`,
      name: `Maps: ${query}`,
      url: href,
      nativeUrl: `geo:0,0?q=${encodeURIComponent(query)}`,
      kind: 'maps',
      reason: 'Open Google Maps',
    };
    return {
      handled: true,
      reply: isBn ? `${query} এর ম্যাপ প্রস্তুত।` : `Maps ready for "${query}".`,
      actions: [
        {
          type: 'phone_action',
          payload: {
            id: ql.id,
            kind: 'maps',
            title: ql.name,
            detail: query,
            href,
            nativeHref: ql.nativeUrl,
            timestamp: new Date(now).toISOString(),
          },
        },
      ],
      actionLabels: [ql.name],
      quickLaunch: [ql],
    };
  }

  // 7. Add task
  if (/(add|create|set|সেট|যোগ).*(task|টাস্ক)|task\s*:/i.test(raw)) {
    const colonPart = raw.includes(':') ? raw.split(':').slice(1).join(':').trim() : '';
    const title =
      colonPart ||
      raw.replace(/আজকের জন্য একটা|add task|create task|set task|task সেট করো|task যোগ করো|টাস্ক/gi, '').trim();
    if (title) {
      return {
        handled: true,
        reply: isBn ? `টাস্ক সেভ করা হয়েছে: ${title}` : `Task saved: ${title}`,
        actions: [{ type: 'create_task', payload: { title, due: 'Today', priority: 'normal' } }],
        actionLabels: [`Added task: ${title}`],
      };
    }
  }

  // 8. Save memory
  if (/^(remember|save memory|মনে রেখো|মনে রাখো)\b/i.test(raw)) {
    const fact = raw.replace(/^(remember|save memory|মনে রেখো|মনে রাখো)\s*(that|যে|:)?\s*/i, '').trim();
    if (fact) {
      return {
        handled: true,
        reply: isBn ? `মেমোরিতে সেভ করা হয়েছে: ${fact}` : `Saved to memory: ${fact}`,
        actions: [{ type: 'save_memory', payload: { fact, category: 'preference' } }],
        actionLabels: ['Saved memory'],
      };
    }
  }

  // 9. Copy to clipboard
  if (/^copy\s+/i.test(raw)) {
    const text = raw.replace(/^copy\s*:?\s*/i, '').trim();
    if (text) {
      return {
        handled: true,
        reply: isBn ? 'ক্লিপবোর্ডে কপি করা হয়েছে।' : 'Copied to clipboard.',
        actions: [{ type: 'copy_text', payload: { label: 'Quick note', text } }],
        actionLabels: ['Copied text'],
      };
    }
  }

  // 10. Camera / Screen
  if (/open camera|ক্যামেরা/.test(lower)) {
    return {
      handled: true,
      reply: isBn ? 'ক্যামেরা চালু করা হচ্ছে।' : 'Opening camera.',
      actions: [{ type: 'open_camera', payload: {} }],
      actionLabels: ['Opened camera'],
    };
  }
  if (/share screen|open screen|স্ক্রিন/.test(lower)) {
    return {
      handled: true,
      reply: isBn ? 'স্ক্রিন শেয়ার চালু করা হচ্ছে।' : 'Starting screen share.',
      actions: [{ type: 'open_screen', payload: {} }],
      actionLabels: ['Opened screen share'],
    };
  }

  // 11. Navigate to Cybersecurity Views
  if (/open|go to|show|খোলো|ওপেন|দেখাও|navigate/.test(lower)) {
    for (const item of VIEW_MATCHES) {
      if (item.keywords.some((k) => lower.includes(k))) {
        return {
          handled: true,
          reply: isBn ? `${item.label} খোলা হয়েছে।` : `Opened ${item.label}.`,
          actions: [{ type: 'open_view', payload: { view: item.view } }],
          actionLabels: [`Opened ${item.label}`],
        };
      }
    }
    for (const item of PANEL_MATCHES) {
      if (item.keywords.some((k) => lower.includes(k))) {
        return {
          handled: true,
          reply: isBn ? `${item.label} প্যানেল খোলা হয়েছে।` : `Opened ${item.label}.`,
          actions: [{ type: 'open_panel', payload: { panel: item.panel } }],
          actionLabels: [`Opened ${item.label}`],
        };
      }
    }
    for (const app of KNOWN_APPS) {
      if (app.keywords.some((k) => lower.includes(k))) {
        const ql: QuickLaunchAction = {
          id: `app-${now}`,
          name: app.name,
          url: app.url,
          nativeUrl: app.nativeUrl,
          kind: 'app',
          reason: `Open ${app.name}`,
        };
        return {
          handled: true,
          reply: isBn ? `${app.name} খোলার লিংক প্রস্তুত।` : `Ready to open ${app.name}.`,
          actions: [
            {
              type: 'open_website_link',
              payload: { id: ql.id, name: ql.name, url: ql.url, nativeUrl: ql.nativeUrl, reason: ql.reason },
            },
          ],
          actionLabels: [`Open ${app.name}`],
          quickLaunch: [ql],
        };
      }
    }
  }

  // 12. Defensive Cybersecurity Q&A Knowledge Base (works offline in Bengali & English!)
  const cyberAnswer = answerCyberQuestion(raw, soul.language);
  if (cyberAnswer) {
    return {
      handled: true,
      reply: cyberAnswer,
      actions: [],
      actionLabels: ['Defensive Guidance'],
    };
  }

  return {
    handled: false,
    reply: isBn
      ? 'লোকাল সাইবার মোড চালু আছে। আপনি XSS, SQL Injection, Phishing, CSRF, SSRF, OWASP, Password, Linux বা Malware সম্পর্কে প্রশ্ন করতে পারেন; অথবা "Open Phishing Detector", "Open Linux Lab", "Open CTF Lab", "Open Code Scanner", "Add task: ...", "Remember ..." এবং টাইমার/কল/SMS কমান্ড দিতে পারেন।'
      : 'Local cyber mode is active. Ask about XSS, SQL Injection, Phishing, CSRF, SSRF, OWASP, Passwords, TLS, Linux, or Malware — or say "Open Code Scanner", "Open Linux Lab", "Open CTF Lab", "Open Phishing Detector", "Add task: ...", "Remember ...", or set a timer.',
    actions: [],
    actionLabels: [],
  };
}
