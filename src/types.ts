export type PanelType =
  | 'none'
  | 'memory'
  | 'chat'
  | 'soul'
  | 'settings'
  | 'headlines'
  | 'tasks'
  | 'control';

export type AppView =
  | 'overview'
  | 'website'
  | 'ip'
  | 'code'
  | 'network'
  | 'phishing'
  | 'malware'
  | 'linux'
  | 'ctf'
  | 'news'
  | 'reports';

export type AssistantStatus =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

export type MemoryCategory = 'preference' | 'personal' | 'work' | 'note';

export interface MemoryItem {
  id: string;
  fact: string;
  category: MemoryCategory;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  due: string;
  priority: 'low' | 'normal' | 'high';
  completed: boolean;
  createdAt: string;
}

export interface TimerItem {
  id: string;
  label: string;
  durationSec: number;
  endsAt: number;
  completed: boolean;
}

export type PhoneActionKind =
  | 'call'
  | 'sms'
  | 'email'
  | 'maps'
  | 'app'
  | 'whatsapp'
  | 'timer'
  | 'clipboard';

export interface PhoneActionRecord {
  id: string;
  kind: PhoneActionKind;
  title: string;
  detail: string;
  href?: string;
  nativeHref?: string;
  timestamp: string;
}

export interface ResearchSource {
  title: string;
  url: string;
  snippet: string;
  domain: string;
}

export interface ResearchSession {
  id: string;
  query: string;
  summary: string;
  sources: ResearchSource[];
  timestamp: string;
}

export interface QuickLaunchAction {
  id: string;
  name: string;
  url: string;
  nativeUrl?: string;
  kind?: PhoneActionKind;
  reason?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  sources?: ResearchSource[];
  quickLaunch?: QuickLaunchAction[];
  imagePreview?: string;
  actions?: string[];
}

export type SoulLanguage = 'bengali' | 'banglish' | 'english';
export type SoulTone = 'caring' | 'friendly' | 'focused' | 'witty';
export type VoiceName = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

export interface SoulConfig {
  assistantName: string;
  userName: string;
  nickname: string;
  language: SoulLanguage;
  tone: SoulTone;
  voice: VoiceName;
  customInstructions: string;
  batteryAlerts: boolean;
  autoSpeak: boolean;
  proactiveGreeting: boolean;
}

export interface BatteryInfo {
  level: number | null;
  charging: boolean | null;
  supported: boolean;
}

export interface ClientToolAction {
  type:
    | 'create_task'
    | 'complete_task'
    | 'save_memory'
    | 'open_panel'
    | 'open_view'
    | 'open_camera'
    | 'open_screen'
    | 'open_website_link'
    | 'research_result'
    | 'set_timer'
    | 'phone_action'
    | 'copy_text';
  payload: Record<string, unknown>;
}

export type FindingSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export interface SecurityFinding {
  id: string;
  title: string;
  severity: FindingSeverity;
  description: string;
  recommendation: string;
  line?: number;
  evidence?: string;
  fixSnippet?: string;
}

export type ReportModule =
  | 'website'
  | 'ip'
  | 'code'
  | 'network'
  | 'phishing'
  | 'malware';

export interface SecurityReport {
  id: string;
  module: ReportModule;
  title: string;
  target: string;
  summary: string;
  riskLevel: FindingSeverity | 'safe';
  score?: number;
  findings: SecurityFinding[];
  metadata?: Record<string, string>;
  createdAt: string;
}

export type DeviceTrust = 'trusted' | 'review' | 'quarantine';
export type DeviceCategory = 'router' | 'server' | 'workstation' | 'mobile' | 'iot' | 'other';

export interface NetworkDevice {
  id: string;
  name: string;
  ip: string;
  mac?: string;
  category: DeviceCategory;
  trust: DeviceTrust;
  notes?: string;
  lastChecked: string;
}

export interface PendingConfirmation {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'warning' | 'danger';
  onConfirm: () => void;
}

export const DEFAULT_SOUL: SoulConfig = {
  assistantName: 'Signal Hackers AI',
  userName: 'Friend',
  nickname: 'Bondhu',
  language: 'bengali',
  tone: 'caring',
  voice: 'Kore',
  customInstructions:
    'Act as an ethical, defensive cybersecurity mentor and helpful daily companion. Explain concepts clearly in Bengali or English with step-by-step defensive guidance. Never provide instructions for unauthorized access, credential theft, malware, or attacks on systems without explicit authorization.',
  batteryAlerts: true,
  autoSpeak: true,
  proactiveGreeting: true,
};

export const INITIAL_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-1',
    fact: 'Prefers concise, natural Bengali or English defensive cybersecurity explanations.',
    category: 'preference',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'mem-2',
    fact: 'Focused on ethical hacking labs, web defense, and daily security advisories.',
    category: 'work',
    createdAt: new Date().toISOString(),
  },
];

export const INITIAL_TASKS: TaskItem[] = [];
