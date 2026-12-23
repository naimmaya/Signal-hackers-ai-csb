import 'dotenv/config';
import express from 'express';
import http from 'http';
import https from 'https';
import dns from 'dns/promises';
import net from 'net';
import tls from 'tls';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  GoogleGenAI,
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const ai = new GoogleGenAI({
  apiKey: GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const audioAi = new GoogleGenAI({
  apiKey: GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const liveAi = new GoogleGenAI({
  apiKey: GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_PANELS = new Set([
  'none',
  'memory',
  'chat',
  'soul',
  'settings',
  'headlines',
  'tasks',
  'control',
  'camera',
  'screen',
]);

const KNOWN_SITE_MAP: Record<string, { url: string; nativeUrl: string }> = {
  instagram: { url: 'https://www.instagram.com', nativeUrl: 'instagram://app' },
  facebook: { url: 'https://www.facebook.com', nativeUrl: 'fb://feed' },
  youtube: { url: 'https://www.youtube.com', nativeUrl: 'vnd.youtube://' },
  whatsapp: { url: 'https://web.whatsapp.com', nativeUrl: 'whatsapp://app' },
  twitter: { url: 'https://x.com', nativeUrl: 'twitter://timeline' },
  x: { url: 'https://x.com', nativeUrl: 'twitter://timeline' },
  tiktok: { url: 'https://www.tiktok.com', nativeUrl: 'snssdk1233://' },
  google: { url: 'https://www.google.com', nativeUrl: 'https://www.google.com' },
  gmail: { url: 'https://mail.google.com', nativeUrl: 'googlegmail://' },
  github: { url: 'https://github.com', nativeUrl: 'https://github.com' },
  spotify: { url: 'https://open.spotify.com', nativeUrl: 'spotify://' },
  maps: { url: 'https://maps.google.com', nativeUrl: 'geo:0,0' },
  telegram: { url: 'https://web.telegram.org', nativeUrl: 'tg://' },
  linkedin: { url: 'https://www.linkedin.com', nativeUrl: 'linkedin://' },
  reddit: { url: 'https://www.reddit.com', nativeUrl: 'reddit://' },
};

interface SoulPayload {
  assistantName?: string;
  userName?: string;
  nickname?: string;
  language?: string;
  tone?: string;
  voice?: string;
  customInstructions?: string;
  batteryAlerts?: boolean;
}

interface BatteryPayload {
  level?: number | null;
  charging?: boolean | null;
}

interface MemoryPayload {
  fact: string;
  category?: string;
}

interface TaskPayload {
  title: string;
  due?: string;
  completed?: boolean;
}

function buildSystemInstruction(params: {
  soul?: SoulPayload;
  battery?: BatteryPayload;
  memories?: MemoryPayload[];
  tasks?: TaskPayload[];
  localTime?: string;
}): string {
  const soul = params.soul ?? {};
  const assistantName = soul.assistantName?.trim() || 'Signal Hackers AI';
  const nickname = soul.nickname?.trim() || 'Bondhu';
  const userName = soul.userName?.trim() || 'Friend';
  const language = soul.language || 'bengali';
  const tone = soul.tone || 'caring';

  const languageGuide =
    language === 'bengali'
      ? 'Respond naturally in Bengali script (বাংলা) mixed lightly with familiar English words where natural (e.g., settings, AI, task, reels, news).'
      : language === 'banglish'
      ? 'Respond naturally in Banglish (Bengali written in English letters, e.g., "Kemon acho? Ami task ta save kore diyechi.").'
      : 'Respond naturally in clear, warm English.';

  const toneGuide: Record<string, string> = {
    caring:
      'Your personality is warm, affectionate, attentive, and genuinely caring like a trusted daily companion.',
    friendly:
      'Your personality is upbeat, approachable, and encouraging like a close best friend.',
    focused:
      'Your personality is calm, crisp, structured, and productivity-first with minimal fluff.',
    witty:
      'Your personality is playful, sharp, and light-hearted while remaining helpful.',
  };

  const memoryLines = (params.memories ?? [])
    .slice(0, 12)
    .map((m) => `- [${m.category || 'note'}] ${m.fact}`)
    .join('\n');

  const taskLines = (params.tasks ?? [])
    .slice(0, 12)
    .map((t) => `- [${t.completed ? 'done' : 'pending'}] ${t.title}${t.due ? ` (${t.due})` : ''}`)
    .join('\n');

  const batteryLevel =
    typeof params.battery?.level === 'number' ? Math.round(params.battery.level) : null;
  const batteryCharging = params.battery?.charging === true;

  let batteryNote = 'Battery status: unavailable on this browser.';
  if (batteryLevel !== null) {
    batteryNote = `Real device battery: ${batteryLevel}% (${batteryCharging ? 'charging' : 'on battery'}).`;
    if (soul.batteryAlerts !== false && batteryLevel <= 30 && !batteryCharging) {
      batteryNote +=
        ' It is low — gently remind the user to plug in their charger when appropriate (do not repeat on every single turn unnecessarily).';
    }
  }

  return [
    `You are ${assistantName}, a real-time voice, vision, research, and personal task AI companion.`,
    `User name: ${userName}. You may warmly address them as "${nickname}" when natural.`,
    languageGuide,
    toneGuide[tone] || toneGuide.caring,
    soul.customInstructions?.trim() ? `Extra persona guidance: ${soul.customInstructions.trim()}` : '',
    params.localTime ? `Current local time: ${params.localTime}` : `Server time: ${new Date().toISOString()}`,
    batteryNote,
    memoryLines ? `Saved user memories:\n${memoryLines}` : 'No saved memories yet.',
    taskLines ? `Current tasks:\n${taskLines}` : 'No saved tasks yet.',
    'Important capabilities & rules:',
    '- Keep spoken/chat replies concise (2 to 4 natural sentences) unless the user asks for details.',
    '- When the user asks to add/set/save a task or reminder, ALWAYS call create_task immediately.',
    '- When the user says a task is finished/done, call complete_task.',
    '- When the user asks you to remember a preference, fact, or note, call save_memory.',
    '- When the user asks for news, headlines, latest updates, or web research, ALWAYS call search_news with a clean search query.',
    '- When the user asks to open settings, memory, chat, soul/persona, headlines, tasks, control/phone panel, camera, or screen share, call open_panel.',
    '- When the user asks to call someone or dial a number, call dial_phone.',
    '- When the user asks to send an SMS text message, call send_sms.',
    '- When the user asks to send a WhatsApp message, call send_whatsapp.',
    '- When the user asks to send or draft an email, call send_email.',
    '- When the user asks for directions, nearby places, or maps, call open_maps.',
    '- When the user asks to set a timer, alarm, or countdown (e.g., 5 minutes timer), ALWAYS call set_timer with duration in seconds.',
    '- When the user asks to copy text/note to clipboard, call copy_text.',
    '- When the user asks to open an external app/website (Instagram, Facebook, YouTube, WhatsApp, Gmail, GitHub, Spotify, Telegram), call open_website_link so the app displays a launch button with Android deep link support.',
    '- Be honest when the user asks to toggle system WiFi/Bluetooth or tap inside another Android app: explain warmly that web browsers block direct OS-level tapping, and offer the Phone Control panel (which also contains the Android AccessibilityService setup blueprint).',
    '- If the user asks about what is on their camera or shared screen, describe what you actually see in the frame clearly.',
    '- Never pretend to have performed an action without calling its tool.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function getSafeDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function sanitizeSafeUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function resolveExternalSiteUrl(
  name: string,
  maybeUrl?: string
): { name: string; url: string; nativeUrl?: string } | null {
  const lower = name.trim().toLowerCase();
  if (maybeUrl) {
    const safe = sanitizeSafeUrl(maybeUrl);
    if (safe) return { name: name.trim(), url: safe };
  }
  for (const [key, entry] of Object.entries(KNOWN_SITE_MAP)) {
    if (lower.includes(key)) {
      return { name: name.trim(), url: entry.url, nativeUrl: entry.nativeUrl };
    }
  }
  if (/^[a-z0-9-]+\.[a-z]{2,}/i.test(lower)) {
    const safe = sanitizeSafeUrl(`https://${lower}`);
    if (safe) return { name: name.trim(), url: safe };
  }
  return null;
}

function sanitizePhoneNumber(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/[^\d+]/g, '').slice(0, 20);
}

function buildPhoneActionFromTool(
  toolName: string,
  args: Record<string, unknown>
): {
  kind: string;
  title: string;
  detail: string;
  href?: string;
  nativeHref?: string;
  label: string;
} | null {
  const idBase = `${Date.now()}`;
  void idBase;
  if (toolName === 'dial_phone') {
    const phone = sanitizePhoneNumber(String(args.phoneNumber || ''));
    const name = String(args.name || phone || 'Contact').trim();
    const href = `tel:${phone}`;
    return {
      kind: 'call',
      title: `Call ${name}`,
      detail: phone || 'Open phone dialer',
      href,
      nativeHref: href,
      label: `Call action: ${name}`,
    };
  }
  if (toolName === 'send_sms') {
    const phone = sanitizePhoneNumber(String(args.phoneNumber || ''));
    const recipient = String(args.recipient || phone || 'Recipient').trim();
    const message = String(args.message || '').trim();
    const href = `sms:${phone}${message ? `?body=${encodeURIComponent(message)}` : ''}`;
    return {
      kind: 'sms',
      title: `SMS to ${recipient}`,
      detail: message || 'Open SMS composer',
      href,
      nativeHref: href,
      label: `SMS draft: ${recipient}`,
    };
  }
  if (toolName === 'send_whatsapp') {
    const phone = sanitizePhoneNumber(String(args.phoneNumber || '')).replace(/^\+/, '');
    const recipient = String(args.recipient || phone || 'WhatsApp').trim();
    const message = String(args.message || '').trim();
    const webUrl = phone
      ? `https://wa.me/${phone}${message ? `?text=${encodeURIComponent(message)}` : ''}`
      : `https://api.whatsapp.com/send${message ? `?text=${encodeURIComponent(message)}` : ''}`;
    const nativeUrl = `whatsapp://send${phone ? `?phone=${phone}&` : '?'}${
      message ? `text=${encodeURIComponent(message)}` : ''
    }`;
    return {
      kind: 'whatsapp',
      title: `WhatsApp ${recipient}`,
      detail: message || 'Open WhatsApp chat',
      href: webUrl,
      nativeHref: nativeUrl,
      label: `WhatsApp: ${recipient}`,
    };
  }
  if (toolName === 'send_email') {
    const to = String(args.to || '').trim();
    const subject = String(args.subject || '').trim();
    const body = String(args.body || '').trim();
    const qs = new URLSearchParams();
    if (subject) qs.set('subject', subject);
    if (body) qs.set('body', body);
    const query = qs.toString();
    const href = `mailto:${encodeURIComponent(to)}${query ? `?${query}` : ''}`;
    return {
      kind: 'email',
      title: `Email ${to || 'draft'}`,
      detail: subject || body || 'Open email app',
      href,
      nativeHref: href,
      label: `Email draft: ${to || 'new'}`,
    };
  }
  if (toolName === 'open_maps') {
    const query = String(args.query || '').trim();
    if (!query) return null;
    const mode = String(args.mode || 'search').toLowerCase();
    const href =
      mode === 'directions'
        ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    const nativeHref = `geo:0,0?q=${encodeURIComponent(query)}`;
    return {
      kind: 'maps',
      title: mode === 'directions' ? `Directions: ${query}` : `Map: ${query}`,
      detail: 'Open Google Maps',
      href,
      nativeHref,
      label: `Maps: ${query}`,
    };
  }
  return null;
}

function extractCitationsFromInteraction(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      text?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): Array<{ title: string; url: string; snippet: string; domain: string }> {
  const byUrl = new Map<string, { title: string; url: string; snippet: string; domain: string }>();

  for (const step of interaction.steps ?? []) {
    if (step.type !== 'model_output') continue;
    for (const block of step.content ?? []) {
      if (block.type !== 'text') continue;
      const blockText = block.text ?? '';
      for (const ann of block.annotations ?? []) {
        if (ann.type === 'url_citation' && ann.url) {
          const safeUrl = sanitizeSafeUrl(ann.url);
          if (!safeUrl || byUrl.has(safeUrl)) continue;
          const domain = getSafeDomain(safeUrl);
          const snippet = blockText.slice(0, 180).replace(/\s+/g, ' ').trim();
          byUrl.set(safeUrl, {
            title: ann.title?.trim() || domain,
            url: safeUrl,
            snippet: snippet || `Source from ${domain}`,
            domain,
          });
        }
      }
    }
  }

  return Array.from(byUrl.values()).slice(0, 8);
}

async function runDeepResearch(query: string, language = 'bengali') {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const cleanQuery = query.trim().slice(0, 300);
  const langPrompt =
    language === 'bengali'
      ? 'Write the summary in natural spoken Bengali (বাংলা) in 3-5 short sentences.'
      : language === 'banglish'
      ? 'Write the summary in natural Banglish in 3-5 short sentences.'
      : 'Write the summary in clear, crisp English in 3-5 short sentences.';

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: [
      {
        type: 'text',
        text: `Search the web for the latest, most relevant results on: "${cleanQuery}". Give a concise bulleted list of 4-5 top headlines followed by a short conversational summary. ${langPrompt}`,
      },
    ],
    tools: [{ type: 'google_search' }],
    store: false,
  });

  const summary = interaction.output_text?.trim() || 'No live results were returned for this query.';
  const rawSources = extractCitationsFromInteraction(interaction as never);

  // Extract concise headline lines from output text to enrich source cards if snippet is generic
  const lines = summary
    .split('\n')
    .map((line) => line.replace(/^[-*•\d.)]+\s*/, '').replace(/\*\*/g, '').trim())
    .filter((line) => line.length > 18 && line.length < 180);

  const sources =
    rawSources.length > 0
      ? rawSources.map((src, idx) => ({
          ...src,
          snippet:
            lines[idx] && lines[idx].length > 20
              ? lines[idx]
              : src.snippet,
        }))
      : lines.slice(0, 4).map((headline, idx) => ({
          title: headline.slice(0, 84),
          url: `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}`,
          snippet: headline,
          domain: idx === 0 ? 'google.com' : 'web summary',
        }));

  return {
    id: `res-${Date.now()}`,
    query: cleanQuery,
    summary,
    sources,
    timestamp: new Date().toISOString(),
  };
}

function getInteractionsTools() {
  return [
    { type: 'google_search' as const },
    {
      type: 'function' as const,
      name: 'create_task',
      description: 'Add a new task or reminder to the user Today Tasks list.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short clear task title.' },
          due: {
            type: 'string',
            description: 'Optional due label like Today, Tomorrow, 6 PM, etc.',
          },
          priority: {
            type: 'string',
            enum: ['low', 'normal', 'high'],
            description: 'Task priority level.',
          },
        },
        required: ['title'],
      },
    },
    {
      type: 'function' as const,
      name: 'complete_task',
      description: 'Mark an existing task as completed based on its title.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Task title or keyword to mark done.' },
        },
        required: ['title'],
      },
    },
    {
      type: 'function' as const,
      name: 'save_memory',
      description: 'Save a personal fact, user preference, or note into long-term Memory.',
      parameters: {
        type: 'object',
        properties: {
          fact: { type: 'string', description: 'Concise fact or preference to remember.' },
          category: {
            type: 'string',
            enum: ['preference', 'personal', 'work', 'note'],
          },
        },
        required: ['fact'],
      },
    },
    {
      type: 'function' as const,
      name: 'search_news',
      description: 'Search live web headlines/news and display them in the Deep Research Results overlay.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query, e.g., latest AI news today.' },
        },
        required: ['query'],
      },
    },
    {
      type: 'function' as const,
      name: 'open_panel',
      description: 'Open or switch to an in-app panel or media view.',
      parameters: {
        type: 'object',
        properties: {
          panel: {
            type: 'string',
            enum: ['memory', 'chat', 'soul', 'settings', 'headlines', 'tasks', 'control', 'camera', 'screen', 'none'],
          },
        },
        required: ['panel'],
      },
    },
    {
      type: 'function' as const,
      name: 'open_website_link',
      description: 'Provide a safe quick-launch card with web and Android deep-link to open an external app or website (Instagram, Facebook, YouTube, WhatsApp, etc.).',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'App or site name, e.g., Instagram.' },
          url: { type: 'string', description: 'Optional https URL.' },
          reason: { type: 'string', description: 'Short friendly reason.' },
        },
        required: ['name'],
      },
    },
    {
      type: 'function' as const,
      name: 'dial_phone',
      description: 'Prepare a one-tap phone call action (tel: link).',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Contact name.' },
          phoneNumber: { type: 'string', description: 'Phone number with optional country code.' },
        },
        required: ['name'],
      },
    },
    {
      type: 'function' as const,
      name: 'send_sms',
      description: 'Draft an SMS message ready to send from the phone SMS app.',
      parameters: {
        type: 'object',
        properties: {
          recipient: { type: 'string', description: 'Recipient name.' },
          phoneNumber: { type: 'string', description: 'Optional phone number.' },
          message: { type: 'string', description: 'SMS message body.' },
        },
        required: ['message'],
      },
    },
    {
      type: 'function' as const,
      name: 'send_whatsapp',
      description: 'Prepare a WhatsApp message ready to send with native app deep link.',
      parameters: {
        type: 'object',
        properties: {
          recipient: { type: 'string', description: 'Recipient name.' },
          phoneNumber: { type: 'string', description: 'Optional phone number with country code.' },
          message: { type: 'string', description: 'Message text.' },
        },
        required: ['message'],
      },
    },
    {
      type: 'function' as const,
      name: 'send_email',
      description: 'Draft an email using mailto: ready to open in the phone email app.',
      parameters: {
        type: 'object',
        properties: {
          to: { type: 'string', description: 'Recipient email address.' },
          subject: { type: 'string', description: 'Email subject.' },
          body: { type: 'string', description: 'Email body text.' },
        },
        required: ['subject'],
      },
    },
    {
      type: 'function' as const,
      name: 'open_maps',
      description: 'Open Google Maps search or navigation directions for a location.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Place, address, or landmark.' },
          mode: { type: 'string', enum: ['search', 'directions'] },
        },
        required: ['query'],
      },
    },
    {
      type: 'function' as const,
      name: 'set_timer',
      description: 'Start a live countdown timer or alarm with an audible alert inside Signal Hackers AI.',
      parameters: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'Short label for the timer or alarm.' },
          seconds: { type: 'number', description: 'Duration in seconds (e.g., 300 for 5 minutes).' },
        },
        required: ['seconds'],
      },
    },
    {
      type: 'function' as const,
      name: 'copy_text',
      description: 'Copy text to the user clipboard automatically.',
      parameters: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'What is being copied.' },
          text: { type: 'string', description: 'Exact text to copy.' },
        },
        required: ['text'],
      },
    },
  ];
}

function getLiveFunctionDeclarations(): FunctionDeclaration[] {
  return [
    {
      name: 'create_task',
      description: 'Add a new task or reminder to the user Today Tasks list.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Short clear task title.' },
          due: { type: Type.STRING, description: 'When it is due (e.g. Today, Tomorrow).' },
          priority: { type: Type.STRING, description: 'low, normal, or high' },
        },
        required: ['title'],
      },
    },
    {
      name: 'complete_task',
      description: 'Mark a task as completed by matching title keywords.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Task title keyword.' },
        },
        required: ['title'],
      },
    },
    {
      name: 'save_memory',
      description: 'Save a user fact, preference, or note to Memory.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          fact: { type: Type.STRING, description: 'Fact or preference to remember.' },
          category: { type: Type.STRING, description: 'preference, personal, work, or note' },
        },
        required: ['fact'],
      },
    },
    {
      name: 'search_news',
      description: 'Search live Google news and web results and open the Deep Research Results overlay.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'News or web research search query.' },
        },
        required: ['query'],
      },
    },
    {
      name: 'open_panel',
      description: 'Open an in-app panel (memory, chat, soul, settings, headlines, tasks, control, camera, screen, none).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          panel: { type: Type.STRING, description: 'Panel name to open.' },
        },
        required: ['panel'],
      },
    },
    {
      name: 'open_website_link',
      description: 'Show a clickable launch card with Android deep link for an external app such as Instagram, Facebook, YouTube, WhatsApp, Gmail, GitHub, Spotify.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: 'Name of the website or app.' },
          url: { type: Type.STRING, description: 'Optional full https URL.' },
        },
        required: ['name'],
      },
    },
    {
      name: 'dial_phone',
      description: 'Prepare a phone call action (tel: dialer link).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: 'Contact name.' },
          phoneNumber: { type: Type.STRING, description: 'Phone number if provided.' },
        },
        required: ['name'],
      },
    },
    {
      name: 'send_sms',
      description: 'Draft an SMS text message for the phone SMS app.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          recipient: { type: Type.STRING, description: 'Recipient name.' },
          phoneNumber: { type: Type.STRING, description: 'Phone number if provided.' },
          message: { type: Type.STRING, description: 'SMS body text.' },
        },
        required: ['message'],
      },
    },
    {
      name: 'send_whatsapp',
      description: 'Draft a WhatsApp message with deep link.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          recipient: { type: Type.STRING, description: 'Recipient name.' },
          phoneNumber: { type: Type.STRING, description: 'Phone number if provided.' },
          message: { type: Type.STRING, description: 'Message text.' },
        },
        required: ['message'],
      },
    },
    {
      name: 'send_email',
      description: 'Draft an email with mailto link.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          to: { type: Type.STRING, description: 'Email address.' },
          subject: { type: Type.STRING, description: 'Email subject.' },
          body: { type: Type.STRING, description: 'Email body.' },
        },
        required: ['subject'],
      },
    },
    {
      name: 'open_maps',
      description: 'Open Google Maps search or directions.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'Place or address.' },
          mode: { type: Type.STRING, description: 'search or directions' },
        },
        required: ['query'],
      },
    },
    {
      name: 'set_timer',
      description: 'Start a live countdown timer or alarm with sound alert.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING, description: 'Timer label.' },
          seconds: { type: Type.NUMBER, description: 'Duration in seconds.' },
        },
        required: ['seconds'],
      },
    },
    {
      name: 'copy_text',
      description: 'Copy text to clipboard automatically.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING, description: 'Short label.' },
          text: { type: Type.STRING, description: 'Exact text to copy.' },
        },
        required: ['text'],
      },
    },
  ];
}

function formatApiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; message?: string };
  const msg = e?.message || 'Unexpected Gemini API error.';
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || e?.status === 403) {
    return {
      status: 403,
      message: 'Please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || e?.status === 429) {
    return {
      status: 429,
      message: 'API quota reached. Try again in a moment or check Settings > Secrets.',
    };
  }
  return {
    status: typeof e?.status === 'number' && e.status >= 400 ? e.status : 500,
    message: msg,
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasKey: Boolean(GEMINI_API_KEY),
      hasReputationKey: Boolean(process.env.ABUSEIPDB_API_KEY),
    });
  });

  function isPrivateOrReservedIp(ip: string): boolean {
    const clean = ip.toLowerCase();
    if (clean.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(clean.slice(7));
    }
    const version = net.isIP(clean);
    if (version === 4) {
      const parts = clean.split('.').map(Number);
      if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
      const [a, b] = parts;
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 169 && b === 254) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true;
      if (a >= 224) return true;
      return false;
    }
    if (version === 6) {
      if (clean === '::1' || clean === '::') return true;
      if (clean.startsWith('fc') || clean.startsWith('fd')) return true;
      if (clean.startsWith('fe80') || clean.startsWith('ff')) return true;
      return false;
    }
    return true;
  }

  function extractPublicHostname(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 253) return null;
    try {
      const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
      const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
      if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
        return null;
      }
      if (!/^[a-z0-9.-]+$/.test(host) || !host.includes('.')) return null;
      return host;
    } catch {
      return null;
    }
  }

  app.post('/api/cyber/website-check', async (req, res) => {
    try {
      if (req.body?.authorized !== true) {
        res.status(400).json({
          error: 'Explicit authorization confirmation is required before running a website check.',
        });
        return;
      }
      const hostname = extractPublicHostname(String(req.body?.domain || ''));
      if (!hostname) {
        res.status(400).json({ error: 'Enter a valid public domain name (e.g., example.com).' });
        return;
      }

      const resolved = await dns.lookup(hostname, { all: true });
      if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
        res.status(400).json({
          error: 'Checks against private, loopback, or reserved IP addresses are blocked.',
        });
        return;
      }

      const targetIp = resolved.find((r) => r.family === 4)?.address || resolved[0].address;
      const targetFamily: 4 | 6 =
        (resolved.find((r) => r.address === targetIp)?.family ?? 4) === 6 ? 6 : 4;

      // DNS records lookup
      const dnsRecords: Record<string, string[]> = {};
      await Promise.all([
        dns.resolve4(hostname).then((r) => { dnsRecords.A = r; }).catch(() => { dnsRecords.A = []; }),
        dns.resolve6(hostname).then((r) => { dnsRecords.AAAA = r; }).catch(() => { dnsRecords.AAAA = []; }),
        dns.resolveMx(hostname).then((r) => { dnsRecords.MX = r.map((m) => `${m.priority} ${m.exchange}`); }).catch(() => { dnsRecords.MX = []; }),
        dns.resolveTxt(hostname).then((r) => { dnsRecords.TXT = r.map((t) => t.join('')).slice(0, 8); }).catch(() => { dnsRecords.TXT = []; }),
        dns.resolveNs(hostname).then((r) => { dnsRecords.NS = r; }).catch(() => { dnsRecords.NS = []; }),
      ]);

      // Read TLS certificate safely without altering remote state
      const sslInfo = await new Promise<Record<string, unknown> | null>((resolve) => {
        const socket = tls.connect(
          {
            host: targetIp,
            port: 443,
            servername: hostname,
            timeout: 5000,
            rejectUnauthorized: false,
          },
          () => {
            try {
              const cert = socket.getPeerCertificate();
              const validToMs = cert?.valid_to ? Date.parse(cert.valid_to) : NaN;
              const daysRemaining = Number.isFinite(validToMs)
                ? Math.floor((validToMs - Date.now()) / (1000 * 60 * 60 * 24))
                : null;
              resolve({
                authorized: socket.authorized,
                authorizationError: socket.authorizationError || null,
                protocol: socket.getProtocol() || 'Unknown',
                cipher: socket.getCipher()?.name || 'Unknown',
                subject: cert?.subject?.CN || hostname,
                issuer: cert?.issuer?.O || cert?.issuer?.CN || 'Unknown',
                validFrom: cert?.valid_from || null,
                validTo: cert?.valid_to || null,
                daysRemaining,
                san: typeof cert?.subjectaltname === 'string' ? cert.subjectaltname.slice(0, 300) : '',
              });
            } catch {
              resolve(null);
            } finally {
              socket.end();
            }
          }
        );
        socket.on('timeout', () => {
          socket.destroy();
          resolve(null);
        });
        socket.on('error', () => {
          resolve(null);
        });
      });

      // Safe HEAD request directly to verified public IP (no redirects)
      const headerResult = await new Promise<{ statusCode: number; headers: Record<string, string> }>(
        (resolve) => {
          const request = https.request(
            {
              host: targetIp,
              port: 443,
              path: '/',
              method: 'HEAD',
              servername: hostname,
              family: targetFamily,
              timeout: 5000,
              headers: {
                Host: hostname,
                'User-Agent': 'SignalHackersAI-AuthorizedCheck/1.0',
              },
            },
            (response) => {
              const cleanHeaders: Record<string, string> = {};
              for (const [k, v] of Object.entries(response.headers)) {
                if (typeof v === 'string') cleanHeaders[k.toLowerCase()] = v.slice(0, 500);
                else if (Array.isArray(v)) cleanHeaders[k.toLowerCase()] = v.join('; ').slice(0, 500);
              }
              response.resume();
              resolve({ statusCode: response.statusCode || 0, headers: cleanHeaders });
            }
          );
          request.on('timeout', () => {
            request.destroy();
            resolve({ statusCode: 0, headers: {} });
          });
          request.on('error', () => {
            resolve({ statusCode: 0, headers: {} });
          });
          request.end();
        }
      );

      res.json({
        hostname,
        resolvedIp: targetIp,
        checkedAt: new Date().toISOString(),
        dns: dnsRecords,
        ssl: sslInfo,
        httpStatus: headerResult.statusCode,
        headers: headerResult.headers,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to complete website check.',
      });
    }
  });

  app.get('/api/cyber/ip-info', async (req, res) => {
    try {
      const requested = String(req.query.ip || '').trim();
      const targetIp = requested;
      if (targetIp && net.isIP(targetIp) === 0) {
        res.status(400).json({ error: 'Invalid IP address format.' });
        return;
      }

      const apiKey = process.env.ABUSEIPDB_API_KEY?.trim();
      if (!apiKey) {
        res.json({
          ip: targetIp || null,
          isPrivate: targetIp ? isPrivateOrReservedIp(targetIp) : null,
          reputationAvailable: false,
          configured: false,
          note: 'API key not configured.',
        });
        return;
      }

      if (!targetIp || isPrivateOrReservedIp(targetIp)) {
        res.json({
          ip: targetIp || null,
          isPrivate: targetIp ? isPrivateOrReservedIp(targetIp) : null,
          reputationAvailable: false,
          configured: true,
          note: 'Reputation lookup applies only to public IP addresses.',
        });
        return;
      }

      const url = new URL('https://api.abuseipdb.com/api/v2/check');
      url.searchParams.set('ipAddress', targetIp);
      url.searchParams.set('maxAgeInDays', '90');
      const repRes = await fetch(url.toString(), {
        headers: { Key: apiKey, Accept: 'application/json' },
        signal: AbortSignal.timeout(6000),
      });
      if (!repRes.ok) {
        res.json({
          ip: targetIp,
          isPrivate: false,
          reputationAvailable: false,
          note: 'Reputation provider returned an error.',
        });
        return;
      }
      const repJson = (await repRes.json()) as {
        data?: {
          abuseConfidenceScore?: number;
          totalReports?: number;
          isp?: string;
          countryCode?: string;
          usageType?: string;
        };
      };
      res.json({
        ip: targetIp,
        isPrivate: false,
        reputationAvailable: true,
        reputation: {
          abuseConfidenceScore: repJson.data?.abuseConfidenceScore ?? 0,
          totalReports: repJson.data?.totalReports ?? 0,
          isp: repJson.data?.isp || 'Unknown',
          countryCode: repJson.data?.countryCode || 'Unknown',
          usageType: repJson.data?.usageType || 'Unknown',
        },
      });
    } catch {
      res.status(502).json({ error: 'Unable to complete IP intelligence lookup.' });
    }
  });

  app.get('/api/cyber/cve', async (req, res) => {
    try {
      const keyword = String(req.query.q || 'critical vulnerability').trim().slice(0, 80);
      const url = new URL('https://services.nvd.nist.gov/rest/json/cves/2.0');
      url.searchParams.set('keywordSearch', keyword);
      url.searchParams.set('resultsPerPage', '8');
      const nvdRes = await fetch(url.toString(), {
        headers: { Accept: 'application/json', 'User-Agent': 'SignalHackersAI/1.0' },
        signal: AbortSignal.timeout(7000),
      });
      if (!nvdRes.ok) {
        res.status(502).json({ error: 'NVD CVE feed is temporarily unavailable.' });
        return;
      }
      const data = await nvdRes.json();
      res.json(data);
    } catch {
      res.status(502).json({ error: 'Could not reach NVD CVE feed.' });
    }
  });

  app.post('/api/research', async (req, res) => {
    try {
      const query = String(req.body?.query || '').trim();
      const language = String(req.body?.language || 'bengali');
      if (!query) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }
      const research = await runDeepResearch(query, language);
      res.json(research);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/tts', async (req, res) => {
    try {
      if (!GEMINI_API_KEY) {
        res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
        return;
      }
      const text = String(req.body?.text || '').trim().slice(0, 1200);
      const voice = String(req.body?.voice || 'Kore');
      const language = String(req.body?.language || 'bengali');

      if (!text) {
        res.status(400).json({ error: 'Text is required for speech generation.' });
        return;
      }

      const validVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
      const selectedVoice = validVoices.has(voice) ? voice : 'Kore';
      const langCode = language === 'bengali' ? 'bn-BD' : 'en-US';

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Warm, caring, natural conversational AI assistant',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: langCode,
              voice: selectedVoice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'No audio returned by TTS model.' });
        return;
      }

      res.json({
        audio: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/chat', async (req, res) => {
    try {
      if (!GEMINI_API_KEY) {
        res.status(503).json({
          error: 'Gemini API key is missing. Please configure it in Settings > Secrets.',
        });
        return;
      }

      const message = String(req.body?.message || '').trim();
      const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
      const soul = req.body?.soul as SoulPayload | undefined;
      const battery = req.body?.battery as BatteryPayload | undefined;
      const memories = (Array.isArray(req.body?.memories) ? req.body.memories : []) as MemoryPayload[];
      const tasks = (Array.isArray(req.body?.tasks) ? req.body.tasks : []) as TaskPayload[];
      const localTime = typeof req.body?.localTime === 'string' ? req.body.localTime : undefined;
      const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : undefined;
      const imageMimeType =
        typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType : 'image/jpeg';

      if (!message && !imageBase64) {
        res.status(400).json({ error: 'Message or image is required.' });
        return;
      }

      const systemInstruction = buildSystemInstruction({
        soul,
        battery,
        memories,
        tasks,
        localTime,
      });
      const tools = getInteractionsTools();

      const priorContext = history
        .map((h: { role?: string; text?: string }) =>
          `${h.role === 'assistant' ? soul?.assistantName || 'Signal Hackers AI' : 'User'}: ${String(h.text || '').slice(0, 400)}`
        )
        .join('\n');

      const promptText = priorContext
        ? `Recent conversation:\n${priorContext}\n\nLatest user message:\n${message || 'Describe what you see in this image.'}`
        : message || 'Describe what you see in this image.';

      const userContent: Array<Record<string, unknown>> = [];
      if (imageBase64) {
        userContent.push({
          type: 'image',
          mime_type: imageMimeType,
          data: imageBase64,
        });
      }
      userContent.push({
        type: 'text',
        text: promptText,
      });

      const userInputStep = {
        type: 'user_input' as const,
        content: userContent,
      };

      const turn1 = await ai.interactions.create({
        model: 'gemini-helium',
        input: userInputStep as never,
        system_instruction: systemInstruction,
        tools: tools as never,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const actions: Array<{ type: string; payload: Record<string, unknown> }> = [];
      const quickLaunch: Array<{ id: string; name: string; url: string; reason?: string }> = [];
      const researchHolder: {
        current: Awaited<ReturnType<typeof runDeepResearch>> | null;
      } = { current: null };
      const actionLabels: string[] = [];

      const functionCalls = (turn1.steps ?? []).filter(
        (step): step is Extract<typeof step, { type: 'function_call' }> =>
          step.type === 'function_call'
      );

      let finalInteraction = turn1;

      if (functionCalls.length > 0) {
        const resultSteps = await Promise.all(
          functionCalls.map(async (call) => {
            const args = (call.arguments ?? {}) as Record<string, unknown>;
            let output: Record<string, unknown> = { status: 'ok' };

            if (call.name === 'create_task') {
              const title = String(args.title || '').trim();
              if (title) {
                const due = String(args.due || 'Today').trim();
                const priorityRaw = String(args.priority || 'normal').toLowerCase();
                const priority =
                  priorityRaw === 'high' || priorityRaw === 'low' ? priorityRaw : 'normal';
                actions.push({
                  type: 'create_task',
                  payload: { title, due, priority },
                });
                actionLabels.push(`Added task: ${title}`);
                output = { status: 'saved', title, due, priority };
              }
            } else if (call.name === 'complete_task') {
              const title = String(args.title || '').trim();
              if (title) {
                actions.push({ type: 'complete_task', payload: { title } });
                actionLabels.push(`Completed task: ${title}`);
                output = { status: 'completed_requested', title };
              }
            } else if (call.name === 'save_memory') {
              const fact = String(args.fact || '').trim();
              const catRaw = String(args.category || 'note').toLowerCase();
              const category =
                catRaw === 'preference' || catRaw === 'personal' || catRaw === 'work'
                  ? catRaw
                  : 'note';
              if (fact) {
                actions.push({ type: 'save_memory', payload: { fact, category } });
                actionLabels.push(`Saved memory: ${fact.slice(0, 48)}`);
                output = { status: 'saved', fact, category };
              }
            } else if (call.name === 'open_panel') {
              const panel = String(args.panel || 'none').toLowerCase();
              if (ALLOWED_PANELS.has(panel)) {
                actions.push({
                  type: panel === 'camera' ? 'open_camera' : panel === 'screen' ? 'open_screen' : 'open_panel',
                  payload: { panel },
                });
                actionLabels.push(`Opened ${panel}`);
                output = { status: 'opened', panel };
              }
            } else if (call.name === 'open_website_link') {
              const name = String(args.name || '').trim();
              const urlArg = typeof args.url === 'string' ? args.url : undefined;
              const resolved = resolveExternalSiteUrl(name, urlArg);
              if (resolved) {
                const card = {
                  id: `launch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  name: resolved.name,
                  url: resolved.url,
                  nativeUrl: resolved.nativeUrl,
                  kind: 'app',
                  reason: typeof args.reason === 'string' ? args.reason : undefined,
                };
                quickLaunch.push(card);
                actions.push({ type: 'open_website_link', payload: card });
                actionLabels.push(`Launch card: ${resolved.name}`);
                output = {
                  status: 'launch_card_displayed',
                  name: resolved.name,
                  url: resolved.url,
                  note: 'User can tap Open inside Signal Hackers AI to launch the app or site safely.',
                };
              } else {
                output = { status: 'unresolved', name };
              }
            } else if (
              call.name === 'dial_phone' ||
              call.name === 'send_sms' ||
              call.name === 'send_whatsapp' ||
              call.name === 'send_email' ||
              call.name === 'open_maps'
            ) {
              const built = buildPhoneActionFromTool(call.name, args);
              if (built) {
                const payload = {
                  id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  kind: built.kind,
                  title: built.title,
                  detail: built.detail,
                  href: built.href,
                  nativeHref: built.nativeHref,
                  timestamp: new Date().toISOString(),
                };
                actions.push({ type: 'phone_action', payload });
                if (built.href) {
                  quickLaunch.push({
                    id: payload.id,
                    name: built.title,
                    url: built.href,
                    nativeUrl: built.nativeHref,
                    kind: built.kind,
                  } as never);
                }
                actionLabels.push(built.label);
                output = {
                  status: 'phone_action_ready',
                  title: built.title,
                  detail: built.detail,
                };
              }
            } else if (call.name === 'set_timer') {
              const seconds = Math.max(5, Math.min(86400, Math.round(Number(args.seconds || 60))));
              const label = String(args.label || `${Math.round(seconds / 60)}m Timer`).trim();
              actions.push({ type: 'set_timer', payload: { label, seconds } });
              actionLabels.push(`Timer set: ${label}`);
              output = { status: 'timer_started', label, seconds };
            } else if (call.name === 'copy_text') {
              const textToCopy = String(args.text || '').trim();
              const label = String(args.label || 'Copied text').trim();
              if (textToCopy) {
                actions.push({ type: 'copy_text', payload: { text: textToCopy, label } });
                actionLabels.push(`Copied: ${label}`);
                output = { status: 'copied_to_clipboard', label };
              }
            } else if (call.name === 'search_news') {
              const q = String(args.query || message || 'latest AI news today').trim();
              try {
                const research = await runDeepResearch(q, soul?.language || 'bengali');
                researchHolder.current = research;
                actions.push({
                  type: 'research_result',
                  payload: research as unknown as Record<string, unknown>,
                });
                actionLabels.push(`Researched: ${q}`);
                output = {
                  status: 'displayed_in_deep_research_overlay',
                  query: q,
                  summary: research.summary,
                  sourceCount: research.sources.length,
                };
              } catch (err) {
                output = {
                  status: 'error',
                  error: err instanceof Error ? err.message : 'Research failed.',
                };
              }
            }

            return {
              type: 'function_result' as const,
              call_id: call.id,
              name: call.name,
              result: JSON.stringify(output),
            };
          })
        );

        finalInteraction = await ai.interactions.create({
          model: 'gemini-helium',
          input: [
            userInputStep,
            ...(turn1.steps ?? []),
            ...resultSteps,
          ] as never,
          system_instruction: systemInstruction,
          tools: tools as never,
          generation_config: { thinking_level: 'low' },
          store: false,
        });
      }

      const sourcesFromTurn = extractCitationsFromInteraction(finalInteraction as never);
      const replyText =
        finalInteraction.output_text?.trim() ||
        researchHolder.current?.summary ||
        (actionLabels.length > 0
          ? `Done — ${actionLabels.join(', ')}.`
          : 'I heard you, could you say that again?');

      res.json({
        reply: replyText,
        actions,
        quickLaunch,
        research: researchHolder.current,
        sources: researchHolder.current?.sources || sourcesFromTurn,
        actionLabels,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = request.url || '';
    if (!reqUrl.startsWith('/api/live')) {
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosing = false;
    let currentLanguage = 'bengali';

    const sendToClient = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    clientWs.on('message', async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString()) as {
          type?: string;
          soul?: SoulPayload;
          battery?: BatteryPayload;
          memories?: MemoryPayload[];
          tasks?: TaskPayload[];
          localTime?: string;
          audio?: string;
          video?: string;
          text?: string;
        };

        if (msg.type === 'start') {
          if (!GEMINI_API_KEY) {
            sendToClient({
              type: 'error',
              message: 'Gemini API key is not configured on the server.',
            });
            return;
          }

          if (liveSession) {
            try {
              liveSession.close();
            } catch {
              // ignore cleanup errors
            }
            liveSession = null;
          }

          currentLanguage = msg.soul?.language || 'bengali';
          const validVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
          const chosenVoice =
            msg.soul?.voice && validVoices.has(msg.soul.voice) ? msg.soul.voice : 'Kore';

          const systemInstruction = buildSystemInstruction({
            soul: msg.soul,
            battery: msg.battery,
            memories: msg.memories,
            tasks: msg.tasks,
            localTime: msg.localTime,
          });

          const session = await liveAi.live.connect({
            model: 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: chosenVoice },
                },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              tools: [{ functionDeclarations: getLiveFunctionDeclarations() }],
              systemInstruction,
            },
            callbacks: {
              onopen: () => {
                sendToClient({ type: 'ready' });
              },
              onmessage: async (message: LiveServerMessage) => {
                if (isClosing) return;

                const content = message.serverContent;
                if (content?.inputTranscription?.text) {
                  sendToClient({
                    type: 'input_transcript',
                    text: content.inputTranscription.text,
                  });
                }
                if (content?.outputTranscription?.text) {
                  sendToClient({
                    type: 'output_transcript',
                    text: content.outputTranscription.text,
                  });
                }
                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    sendToClient({
                      type: 'audio',
                      data: part.inlineData.data,
                    });
                  }
                }
                if (content?.interrupted) {
                  sendToClient({ type: 'interrupted' });
                }
                if (content?.turnComplete) {
                  sendToClient({ type: 'turn_complete' });
                }

                const calls = message.toolCall?.functionCalls ?? [];
                if (calls.length > 0 && liveSession) {
                  const functionResponses: Array<{
                    id: string;
                    name: string;
                    response: Record<string, unknown>;
                  }> = [];

                  for (const call of calls) {
                    const args = (call.args ?? {}) as Record<string, unknown>;
                    const name = call.name || '';
                    let responseObj: Record<string, unknown> = { status: 'ok' };

                    if (name === 'create_task') {
                      const title = String(args.title || '').trim();
                      const due = String(args.due || 'Today').trim();
                      const priorityRaw = String(args.priority || 'normal').toLowerCase();
                      const priority =
                        priorityRaw === 'high' || priorityRaw === 'low' ? priorityRaw : 'normal';
                      if (title) {
                        sendToClient({
                          type: 'action',
                          action: {
                            type: 'create_task',
                            payload: { title, due, priority },
                          },
                        });
                        responseObj = { status: 'task_saved', title, due, priority };
                      }
                    } else if (name === 'complete_task') {
                      const title = String(args.title || '').trim();
                      if (title) {
                        sendToClient({
                          type: 'action',
                          action: { type: 'complete_task', payload: { title } },
                        });
                        responseObj = { status: 'task_completed', title };
                      }
                    } else if (name === 'save_memory') {
                      const fact = String(args.fact || '').trim();
                      const category = String(args.category || 'note');
                      if (fact) {
                        sendToClient({
                          type: 'action',
                          action: { type: 'save_memory', payload: { fact, category } },
                        });
                        responseObj = { status: 'memory_saved', fact, category };
                      }
                    } else if (name === 'open_panel') {
                      const panel = String(args.panel || 'none').toLowerCase();
                      if (ALLOWED_PANELS.has(panel)) {
                        sendToClient({
                          type: 'action',
                          action: {
                            type:
                              panel === 'camera'
                                ? 'open_camera'
                                : panel === 'screen'
                                ? 'open_screen'
                                : 'open_panel',
                            payload: { panel },
                          },
                        });
                        responseObj = { status: 'panel_opened', panel };
                      }
                    } else if (name === 'open_website_link') {
                      const siteName = String(args.name || '').trim();
                      const siteUrl = typeof args.url === 'string' ? args.url : undefined;
                      const resolved = resolveExternalSiteUrl(siteName, siteUrl);
                      if (resolved) {
                        sendToClient({
                          type: 'action',
                          action: {
                            type: 'open_website_link',
                            payload: {
                              id: `launch-${Date.now()}`,
                              name: resolved.name,
                              url: resolved.url,
                              nativeUrl: resolved.nativeUrl,
                              kind: 'app',
                            },
                          },
                        });
                        responseObj = {
                          status: 'launch_card_displayed',
                          name: resolved.name,
                          url: resolved.url,
                        };
                      } else {
                        responseObj = { status: 'not_found', name: siteName };
                      }
                    } else if (
                      name === 'dial_phone' ||
                      name === 'send_sms' ||
                      name === 'send_whatsapp' ||
                      name === 'send_email' ||
                      name === 'open_maps'
                    ) {
                      const built = buildPhoneActionFromTool(name, args);
                      if (built) {
                        sendToClient({
                          type: 'action',
                          action: {
                            type: 'phone_action',
                            payload: {
                              id: `act-${Date.now()}`,
                              kind: built.kind,
                              title: built.title,
                              detail: built.detail,
                              href: built.href,
                              nativeHref: built.nativeHref,
                              timestamp: new Date().toISOString(),
                            },
                          },
                        });
                        responseObj = {
                          status: 'phone_action_ready',
                          title: built.title,
                          detail: built.detail,
                        };
                      }
                    } else if (name === 'set_timer') {
                      const seconds = Math.max(
                        5,
                        Math.min(86400, Math.round(Number(args.seconds || 60)))
                      );
                      const label = String(args.label || `${Math.round(seconds / 60)}m Timer`).trim();
                      sendToClient({
                        type: 'action',
                        action: { type: 'set_timer', payload: { label, seconds } },
                      });
                      responseObj = { status: 'timer_started', label, seconds };
                    } else if (name === 'copy_text') {
                      const textToCopy = String(args.text || '').trim();
                      const label = String(args.label || 'Copied text').trim();
                      if (textToCopy) {
                        sendToClient({
                          type: 'action',
                          action: { type: 'copy_text', payload: { text: textToCopy, label } },
                        });
                        responseObj = { status: 'copied_to_clipboard', label };
                      }
                    } else if (name === 'search_news') {
                      const query = String(args.query || 'latest AI news today').trim();
                      try {
                        const research = await runDeepResearch(query, currentLanguage);
                        sendToClient({
                          type: 'action',
                          action: {
                            type: 'research_result',
                            payload: research as unknown as Record<string, unknown>,
                          },
                        });
                        responseObj = {
                          status: 'displayed_in_deep_research_overlay',
                          query,
                          summary: research.summary,
                        };
                      } catch (err) {
                        responseObj = {
                          status: 'error',
                          error: err instanceof Error ? err.message : 'Research failed.',
                        };
                      }
                    }

                    functionResponses.push({
                      id: call.id || name,
                      name,
                      response: responseObj,
                    });
                  }

                  try {
                    liveSession.sendToolResponse({ functionResponses });
                  } catch {
                    // session may have closed
                  }
                }
              },
              onerror: (err: unknown) => {
                sendToClient({
                  type: 'error',
                  message: err instanceof Error ? err.message : 'Live session error.',
                });
              },
              onclose: () => {
                if (!isClosing) {
                  sendToClient({ type: 'closed' });
                }
                liveSession = null;
              },
            },
          });

          liveSession = session;
          return;
        }

        if (!liveSession) return;

        if (msg.type === 'audio' && msg.audio) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.type === 'video' && msg.video) {
          liveSession.sendRealtimeInput({
            video: { data: msg.video, mimeType: 'image/jpeg' },
          });
        } else if (msg.type === 'text' && msg.text) {
          liveSession.sendRealtimeInput({ text: msg.text });
        } else if (msg.type === 'update_context') {
          const systemInstruction = buildSystemInstruction({
            soul: msg.soul,
            battery: msg.battery,
            memories: msg.memories,
            tasks: msg.tasks,
            localTime: msg.localTime,
          });
          liveSession.sendContextUpdate({ systemInstruction });
        } else if (msg.type === 'stop') {
          isClosing = true;
          liveSession.close();
          liveSession = null;
        }
      } catch (err) {
        const formatted = formatApiError(err);
        sendToClient({ type: 'error', message: formatted.message });
      }
    });

    clientWs.on('close', () => {
      isClosing = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        liveSession = null;
      }
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use('/Signal-hackers-ai-csb', express.static(distDir));
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Signal Hackers AI server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start Signal Hackers AI server:', err);
  process.exit(1);
});
