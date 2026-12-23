import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Battery,
  BatteryCharging,
  Brain,
  Bug,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Code2,
  ExternalLink,
  FileText,
  Flag,
  Globe,
  LayoutDashboard,
  Loader2,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  Network,
  Newspaper,
  Radar,
  Send,
  Settings,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Square,
  Terminal,
  VideoOff,
  X,
} from 'lucide-react';
import { ParticleGlobe } from './components/ParticleGlobe';
import { ModulePanels } from './components/ModulePanels';
import { PhoneControlPanel } from './components/PhoneControlPanel';
import { DeepResearchOverlay } from './components/DeepResearchOverlay';
import { ConfirmActionModal } from './components/cyber/ConfirmActionModal';
import { WebsiteSecurityView } from './components/cyber/WebsiteSecurityView';
import { IpIntelView } from './components/cyber/IpIntelView';
import { CodeScannerView } from './components/cyber/CodeScannerView';
import { NetworkSecurityView } from './components/cyber/NetworkSecurityView';
import { PhishingDetectorView } from './components/cyber/PhishingDetectorView';
import { MalwareEduView } from './components/cyber/MalwareEduView';
import { LinuxLabView } from './components/cyber/LinuxLabView';
import { CtfLabView } from './components/cyber/CtfLabView';
import { SecurityNewsView } from './components/cyber/SecurityNewsView';
import { ReportCenterView } from './components/cyber/ReportCenterView';
import { useArcherLive } from './hooks/useArcherLive';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { apiUrl, isStaticFrontendOnly, markBackendUnavailable, readJsonSafe } from './config/api';
import { runLocalCommand } from './utils/localCommands';
import {
  DEFAULT_SOUL,
  INITIAL_MEMORIES,
  INITIAL_TASKS,
  type AppView,
  type BatteryInfo,
  type ChatMessage,
  type ClientToolAction,
  type DeviceTrust,
  type MemoryCategory,
  type MemoryItem,
  type NetworkDevice,
  type PanelType,
  type PendingConfirmation,
  type PhoneActionRecord,
  type QuickLaunchAction,
  type ResearchSession,
  type SecurityReport,
  type SoulConfig,
  type TaskItem,
  type TimerItem,
} from './types';

const APP_LOGO_IMAGE = `${import.meta.env.BASE_URL}assets/aistudio/file_0000000084b881f485286a78bbfab9eb_d9989093.png`;

const STORAGE_KEYS = {
  memories: 'archer_memories_v1',
  tasks: 'archer_tasks_v1',
  soul: 'archer_soul_v1',
  messages: 'archer_messages_v1',
  research: 'archer_research_v1',
  actions: 'archer_phone_actions_v1',
  reports: 'sh_cyber_reports_v1',
  devices: 'sh_network_devices_v1',
  linuxDone: 'sh_linux_exercises_v1',
  ctfSolved: 'sh_ctf_solved_v1',
};

function loadArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function loadObject<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as T;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (event: string, listener: () => void) => void;
  removeEventListener: (event: string, listener: () => void) => void;
}

const NAV_GROUPS: Array<{
  heading: string;
  items: Array<{ id: AppView; label: string; shortDesc: string; icon: React.ReactNode }>;
}> = [
  {
    heading: 'Command',
    items: [
      { id: 'overview', label: 'Overview & AI', shortDesc: 'Voice, vision & quick hub', icon: <LayoutDashboard className="h-4 w-4" /> },
    ],
  },
  {
    heading: 'Defense Tools',
    items: [
      { id: 'website', label: 'Website Security', shortDesc: 'SSL, headers & DNS', icon: <Globe className="h-4 w-4" /> },
      { id: 'ip', label: 'IP Intelligence', shortDesc: 'Public IP, DNS & RDAP', icon: <Radar className="h-4 w-4" /> },
      { id: 'code', label: 'Code Scanner', shortDesc: 'HTML, CSS, JS & Python', icon: <Code2 className="h-4 w-4" /> },
      { id: 'network', label: 'Network Security', shortDesc: 'Inventory & hardening', icon: <Network className="h-4 w-4" /> },
      { id: 'phishing', label: 'Phishing Detector', shortDesc: 'Safe URL & SMS check', icon: <ShieldAlert className="h-4 w-4" /> },
      { id: 'malware', label: 'Malware Education', shortDesc: 'Static file metadata', icon: <Bug className="h-4 w-4" /> },
    ],
  },
  {
    heading: 'Labs & Intel',
    items: [
      { id: 'linux', label: 'Linux Lab', shortDesc: 'Interactive terminal', icon: <Terminal className="h-4 w-4" /> },
      { id: 'ctf', label: 'CTF Training Lab', shortDesc: 'Web, crypto & forensics', icon: <Flag className="h-4 w-4" /> },
      { id: 'news', label: 'Security News', shortDesc: 'CVEs & advisories', icon: <Newspaper className="h-4 w-4" /> },
      { id: 'reports', label: 'Report Center', shortDesc: 'History & PDF export', icon: <FileText className="h-4 w-4" /> },
    ],
  },
];

export default function App() {
  const [memories, setMemories] = useState<MemoryItem[]>(() =>
    loadArray<MemoryItem>(STORAGE_KEYS.memories, INITIAL_MEMORIES)
  );
  const [tasks, setTasks] = useState<TaskItem[]>(() =>
    loadArray<TaskItem>(STORAGE_KEYS.tasks, INITIAL_TASKS)
  );
  const [soul, setSoul] = useState<SoulConfig>(() => {
    const saved = loadObject<Partial<SoulConfig>>(STORAGE_KEYS.soul, DEFAULT_SOUL);
    const merged: SoulConfig = { ...DEFAULT_SOUL, ...saved };
    if (!saved.assistantName || saved.assistantName === 'Archer AI') {
      merged.assistantName = 'Signal Hackers AI';
    }
    return merged;
  });
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadArray<ChatMessage>(STORAGE_KEYS.messages, [])
  );
  const [researchHistory, setResearchHistory] = useState<ResearchSession[]>(() =>
    loadArray<ResearchSession>(STORAGE_KEYS.research, [])
  );
  const [actionHistory, setActionHistory] = useState<PhoneActionRecord[]>(() =>
    loadArray<PhoneActionRecord>(STORAGE_KEYS.actions, [])
  );
  const [reports, setReports] = useState<SecurityReport[]>(() =>
    loadArray<SecurityReport>(STORAGE_KEYS.reports, [])
  );
  const [networkDevices, setNetworkDevices] = useState<NetworkDevice[]>(() =>
    loadArray<NetworkDevice>(STORAGE_KEYS.devices, [])
  );
  const [linuxDone, setLinuxDone] = useState<string[]>(() =>
    loadArray<string>(STORAGE_KEYS.linuxDone, [])
  );
  const [ctfSolved, setCtfSolved] = useState<string[]>(() =>
    loadArray<string>(STORAGE_KEYS.ctfSolved, [])
  );

  const [timers, setTimers] = useState<TimerItem[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activePanel, setActivePanel] = useState<PanelType>('none');
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);
  const [activeResearch, setActiveResearch] = useState<ResearchSession | null>(null);
  const [researchMinimized, setResearchMinimized] = useState(false);
  const [isResearching, setIsResearching] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [quickInput, setQuickInput] = useState('');

  const [archerText, setArcherText] = useState('-');
  const [userText, setUserText] = useState('-');

  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' | 'success' } | null>(
    null
  );
  const [quickLaunchCard, setQuickLaunchCard] = useState<QuickLaunchAction | null>(null);

  const [battery, setBattery] = useState<BatteryInfo>({
    level: null,
    charging: null,
    supported: false,
  });

  // Camera / Screen share state
  const [mediaMode, setMediaMode] = useState<'none' | 'camera' | 'screen'>('none');
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (text: string, tone: 'info' | 'error' | 'success' = 'info') => {
      setToast({ text, tone });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
    },
    []
  );

  // Persist local state
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.memories, JSON.stringify(memories)); } catch { /* ignore */ }
  }, [memories]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks)); } catch { /* ignore */ }
  }, [tasks]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.soul, JSON.stringify(soul)); } catch { /* ignore */ }
  }, [soul]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages.slice(-60))); } catch { /* ignore */ }
  }, [messages]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.research, JSON.stringify(researchHistory.slice(0, 15))); } catch { /* ignore */ }
  }, [researchHistory]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.actions, JSON.stringify(actionHistory.slice(0, 30))); } catch { /* ignore */ }
  }, [actionHistory]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(reports.slice(0, 50))); } catch { /* ignore */ }
  }, [reports]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.devices, JSON.stringify(networkDevices.slice(0, 100))); } catch { /* ignore */ }
  }, [networkDevices]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.linuxDone, JSON.stringify(linuxDone)); } catch { /* ignore */ }
  }, [linuxDone]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.ctfSolved, JSON.stringify(ctfSolved)); } catch { /* ignore */ }
  }, [ctfSolved]);

  const playAlarmChime = useCallback(() => {
    try {
      const ctx = new AudioContext();
      [880, 1174.66, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.22);
        gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + idx * 0.22 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.22 + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.22);
        osc.stop(ctx.currentTime + idx * 0.22 + 0.21);
      });
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (timers.length === 0) return;
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      setTimers((prev) => {
        let triggered: string | null = null;
        const next = prev.map((t) => {
          if (!t.completed && current >= t.endsAt) {
            triggered = t.label;
            return { ...t, completed: true };
          }
          return t;
        });
        if (triggered) {
          playAlarmChime();
          showToast(`Timer finished: ${triggered}`, 'success');
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playAlarmChime, showToast, timers.length]);

  const startTimer = useCallback(
    (label: string, seconds: number) => {
      const dur = Math.max(5, Math.min(86400, Math.round(seconds)));
      const now = Date.now();
      setTimers((prev) => [
        { id: `tmr-${now}-${Math.random().toString(36).slice(2, 5)}`, label, durationSec: dur, endsAt: now + dur * 1000, completed: false },
        ...prev,
      ]);
      setNowMs(now);
      setActionHistory((prev) => [
        {
          id: `act-${now}`,
          kind: 'timer',
          title: `Timer: ${label}`,
          detail: `${Math.round(dur / 60) >= 1 ? `${Math.round(dur / 60)} min` : `${dur} sec`}`,
          timestamp: new Date(now).toISOString(),
        },
        ...prev.slice(0, 29),
      ]);
      showToast(`Timer started: ${label}`, 'success');
    },
    [showToast]
  );

  const deleteTimer = useCallback((id: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
    if (!nav.getBattery) return;
    let batteryObj: BatteryManagerLike | null = null;
    const syncBattery = () => {
      if (!batteryObj) return;
      setBattery({ level: batteryObj.level * 100, charging: batteryObj.charging, supported: true });
    };
    nav.getBattery()
      .then((bat) => {
        batteryObj = bat;
        syncBattery();
        bat.addEventListener('levelchange', syncBattery);
        bat.addEventListener('chargingchange', syncBattery);
      })
      .catch(() => { /* unsupported */ });
    return () => {
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', syncBattery);
        batteryObj.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, []);

  const addMemory = useCallback(
    (fact: string, category: MemoryCategory = 'note') => {
      const item: MemoryItem = {
        id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fact: fact.trim(),
        category,
        createdAt: new Date().toISOString(),
      };
      setMemories((prev) => [item, ...prev]);
      showToast(`Saved memory: ${item.fact.slice(0, 42)}`, 'success');
    },
    [showToast]
  );

  const deleteMemory = useCallback((id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const addTask = useCallback(
    (title: string, due = 'Today', priority: 'low' | 'normal' | 'high' = 'normal') => {
      const item: TaskItem = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim(),
        due,
        priority,
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => [item, ...prev]);
      showToast(`Task added: ${item.title}`, 'success');
    },
    [showToast]
  );

  const toggleTask = useCallback((id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)));
  }, []);

  const completeTaskByTitle = useCallback(
    (keyword: string) => {
      const lower = keyword.toLowerCase();
      setTasks((prev) => prev.map((t) => (t.title.toLowerCase().includes(lower) ? { ...t, completed: true } : t)));
      showToast(`Completed task matching "${keyword}"`, 'success');
    },
    [showToast]
  );

  const deleteTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const saveReport = useCallback((report: SecurityReport) => {
    setReports((prev) => [report, ...prev.slice(0, 49)]);
  }, []);

  const addNetworkDevice = useCallback((d: Omit<NetworkDevice, 'id' | 'lastChecked'>) => {
    const item: NetworkDevice = {
      ...d,
      id: `dev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      lastChecked: new Date().toISOString(),
    };
    setNetworkDevices((prev) => [item, ...prev]);
    showToast(`Added device: ${item.name}`, 'success');
  }, [showToast]);

  const updateDeviceTrust = useCallback((id: string, trust: DeviceTrust) => {
    setNetworkDevices((prev) =>
      prev.map((d) => (d.id === id ? { ...d, trust, lastChecked: new Date().toISOString() } : d))
    );
  }, []);

  const deleteNetworkDevice = useCallback((id: string) => {
    setNetworkDevices((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const stopMedia = useCallback(() => {
    if (frameIntervalRef.current) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    setMediaStream((prev) => {
      if (prev) prev.getTracks().forEach((t) => t.stop());
      return null;
    });
    setMediaMode('none');
  }, []);

  const startCamera = useCallback(async () => {
    if (mediaMode === 'camera') {
      stopMedia();
      return;
    }
    stopMedia();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      setMediaStream(stream);
      setMediaMode('camera');
      setActiveView('overview');
      showToast('Live camera connected', 'success');
    } catch {
      showToast('Camera permission denied or unavailable', 'error');
    }
  }, [mediaMode, showToast, stopMedia]);

  const startScreenShare = useCallback(async () => {
    if (mediaMode === 'screen') {
      stopMedia();
      return;
    }
    stopMedia();
    if (!navigator.mediaDevices?.getDisplayMedia) {
      showToast('Screen sharing is not supported on this browser', 'error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      stream.getVideoTracks()[0]?.addEventListener('ended', () => stopMedia());
      setMediaStream(stream);
      setMediaMode('screen');
      setActiveView('overview');
      showToast('Screen sharing started', 'success');
    } catch {
      showToast('Screen share canceled', 'info');
    }
  }, [mediaMode, showToast, stopMedia]);

  useEffect(() => {
    if (videoRef.current && mediaStream) {
      videoRef.current.srcObject = mediaStream;
    }
  }, [mediaStream]);

  const captureFrameBase64 = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return null;
    const canvas = document.createElement('canvas');
    const maxW = 512;
    const scale = Math.min(1, maxW / Math.max(1, video.videoWidth));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72).split(',')[1] || null;
  }, []);

  const executeClientAction = useCallback(
    (action: ClientToolAction) => {
      const p = action.payload;
      if (action.type === 'create_task') {
        const title = String(p.title || '').trim();
        if (title) {
          addTask(
            title,
            String(p.due || 'Today'),
            p.priority === 'high' || p.priority === 'low' ? p.priority : 'normal'
          );
        }
      } else if (action.type === 'complete_task') {
        const title = String(p.title || '').trim();
        if (title) completeTaskByTitle(title);
      } else if (action.type === 'save_memory') {
        const fact = String(p.fact || '').trim();
        const cat = String(p.category || 'note');
        if (fact) {
          addMemory(fact, cat === 'preference' || cat === 'personal' || cat === 'work' ? cat : 'note');
        }
      } else if (action.type === 'open_panel') {
        setActivePanel(String(p.panel || 'none') as PanelType);
      } else if (action.type === 'open_view') {
        const view = String(p.view || 'overview') as AppView;
        setActiveView(view);
        setSidebarOpen(false);
      } else if (action.type === 'open_camera') {
        startCamera();
      } else if (action.type === 'open_screen') {
        startScreenShare();
      } else if (action.type === 'open_website_link') {
        const card: QuickLaunchAction = {
          id: String(p.id || `launch-${Date.now()}`),
          name: String(p.name || 'Link'),
          url: String(p.url || ''),
          nativeUrl: typeof p.nativeUrl === 'string' ? p.nativeUrl : undefined,
          kind: 'app',
          reason: typeof p.reason === 'string' ? p.reason : undefined,
        };
        if (card.url) {
          setQuickLaunchCard(card);
          setActionHistory((prev) => [
            {
              id: card.id,
              kind: 'app',
              title: `Open ${card.name}`,
              detail: card.nativeUrl ? 'Android app & web ready' : card.url,
              href: card.url,
              nativeHref: card.nativeUrl,
              timestamp: new Date().toISOString(),
            },
            ...prev.slice(0, 29),
          ]);
        }
      } else if (action.type === 'phone_action') {
        const rec = p as unknown as PhoneActionRecord;
        if (rec?.title) {
          setActionHistory((prev) => [rec, ...prev.slice(0, 29)]);
          if (rec.href) {
            setQuickLaunchCard({
              id: rec.id,
              name: rec.title,
              url: rec.href,
              nativeUrl: rec.nativeHref,
              kind: rec.kind,
              reason: rec.detail,
            });
          }
          showToast(`Prepared: ${rec.title}`, 'info');
        }
      } else if (action.type === 'set_timer') {
        startTimer(String(p.label || 'Timer'), Number(p.seconds || 60));
      } else if (action.type === 'copy_text') {
        const text = String(p.text || '');
        const label = String(p.label || 'Note');
        if (text) {
          navigator.clipboard?.writeText(text).catch(() => {});
          setActionHistory((prev) => [
            {
              id: `clip-${Date.now()}`,
              kind: 'clipboard',
              title: `Copied: ${label}`,
              detail: text.slice(0, 80),
              timestamp: new Date().toISOString(),
            },
            ...prev.slice(0, 29),
          ]);
          showToast(`Copied to clipboard: ${label}`, 'success');
        }
      } else if (action.type === 'research_result') {
        const session = p as unknown as ResearchSession;
        if (session?.query && Array.isArray(session?.sources)) {
          setResearchHistory((prev) => [session, ...prev.slice(0, 14)]);
          setActiveResearch(session);
          setResearchMinimized(false);
        }
      }
    },
    [addMemory, addTask, completeTaskByTitle, showToast, startCamera, startScreenShare, startTimer]
  );

  const {
    status,
    setStatus,
    isLive,
    isMuted,
    audioLevelRef,
    startLive,
    stopLive,
    toggleMute,
    sendVideoFrame,
    speakWithTts,
    stopOutputAudio,
  } = useArcherLive({
    soul,
    battery,
    memories,
    tasks,
    onUserTranscript: (text, isFinal) => {
      setUserText(text);
      if (isFinal && text) {
        setMessages((prev) => [
          ...prev,
          { id: `u-${Date.now()}`, role: 'user', text, timestamp: new Date().toISOString() },
        ]);
      }
    },
    onAssistantTranscript: (text, isFinal) => {
      setArcherText(text);
      if (isFinal && text) {
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', text, timestamp: new Date().toISOString() },
        ]);
      }
    },
    onAction: executeClientAction,
    onError: (msg) => showToast(msg, 'error'),
    onNotice: (msg) => showToast(msg, 'info'),
  });

  useEffect(() => {
    if (frameIntervalRef.current) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    if (isLive && mediaMode !== 'none' && mediaStream) {
      frameIntervalRef.current = window.setInterval(() => {
        const frame = captureFrameBase64();
        if (frame) sendVideoFrame(frame);
      }, 1100);
    }
    return () => {
      if (frameIntervalRef.current) {
        window.clearInterval(frameIntervalRef.current);
        frameIntervalRef.current = null;
      }
    };
  }, [captureFrameBase64, isLive, mediaMode, mediaStream, sendVideoFrame]);

  const sendChatMessage = useCallback(
    async (text: string, includeMediaFrame = false) => {
      const cleanText = text.trim();
      if (!cleanText || isSending) return;

      const frame = includeMediaFrame || mediaMode !== 'none' ? captureFrameBase64() : null;
      setMessages((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          role: 'user',
          text: cleanText,
          timestamp: new Date().toISOString(),
          imagePreview: frame ? `data:image/jpeg;base64,${frame}` : undefined,
        },
      ]);
      setUserText(cleanText);

      const finishWithLocalFallback = () => {
        const local = runLocalCommand(cleanText, soul);
        setArcherText(local.reply);

        if (local.requiresConfirmation && local.actions.length > 0) {
          setConfirmation({
            title: 'Confirm Sensitive Action',
            description: `${local.reply} Continue and prepare this action?`,
            confirmLabel: 'Confirm & Prepare',
            tone: 'warning',
            onConfirm: () => {
              local.actions.forEach(executeClientAction);
            },
          });
        } else {
          local.actions.forEach(executeClientAction);
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: local.reply,
            timestamp: new Date().toISOString(),
            quickLaunch: local.quickLaunch,
            actions: local.actionLabels.length > 0 ? local.actionLabels : undefined,
          },
        ]);
        if (soul.autoSpeak && !isLive) {
          speakWithTts(local.reply);
        } else {
          setStatus(isLive ? 'listening' : 'idle');
        }
      };

      if (isStaticFrontendOnly()) {
        finishWithLocalFallback();
        return;
      }

      setIsSending(true);
      setStatus('thinking');

      try {
        const res = await fetch(apiUrl('/api/chat'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: cleanText,
            history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
            soul,
            battery,
            memories,
            tasks,
            localTime: new Date().toLocaleString(),
            imageBase64: frame || undefined,
            imageMimeType: frame ? 'image/jpeg' : undefined,
          }),
        });

        const parsed = await readJsonSafe<{
          reply?: string;
          error?: string;
          actions?: ClientToolAction[];
          quickLaunch?: QuickLaunchAction[];
          sources?: ResearchSession['sources'];
          actionLabels?: string[];
        }>(res);

        if (parsed.unavailable) {
          finishWithLocalFallback();
          return;
        }
        if (!parsed.data || !res.ok) {
          throw new Error(parsed.data?.error || parsed.errorMessage || 'Could not reach Signal Hackers AI.');
        }

        const reply = parsed.data.reply || 'Done.';
        setArcherText(reply);
        if (Array.isArray(parsed.data.actions)) {
          parsed.data.actions.forEach(executeClientAction);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: reply,
            timestamp: new Date().toISOString(),
            sources: parsed.data?.sources,
            quickLaunch: parsed.data?.quickLaunch,
            actions: parsed.data?.actionLabels,
          },
        ]);
        if (soul.autoSpeak && !isLive) speakWithTts(reply);
        else setStatus(isLive ? 'listening' : 'idle');
      } catch (err) {
        if (err instanceof TypeError) {
          markBackendUnavailable();
          finishWithLocalFallback();
          return;
        }
        showToast(err instanceof Error ? err.message : 'Something went wrong.', 'error');
        setStatus('error');
        setTimeout(() => setStatus(isLive ? 'listening' : 'idle'), 1800);
      } finally {
        setIsSending(false);
      }
    },
    [battery, captureFrameBase64, executeClientAction, isLive, isSending, mediaMode, memories, messages, setStatus, showToast, soul, speakWithTts, tasks]
  );

  // Browser Web Speech API recognition (works in Bengali & English even without backend!)
  const speechRec = useSpeechRecognition({
    language: soul.language,
    onTranscript: (transcript, isFinal) => {
      setUserText(transcript);
      if (isFinal) {
        setQuickInput('');
        sendChatMessage(transcript);
      } else {
        setQuickInput(transcript);
      }
    },
    onNotice: (msg) => showToast(msg, 'info'),
  });

  const runResearch = useCallback(
    async (query: string) => {
      const clean = query.trim();
      if (!clean || isResearching) return;

      if (isStaticFrontendOnly()) {
        showToast('Live AI web summaries require the optional backend. Use Security News for CVE records and trusted feeds.', 'info');
        setActiveView('news');
        return;
      }

      setIsResearching(true);
      setStatus('thinking');
      setUserText(clean);

      try {
        const res = await fetch(apiUrl('/api/research'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: clean, language: soul.language }),
        });
        const parsed = await readJsonSafe<ResearchSession & { error?: string }>(res);
        if (parsed.unavailable) {
          showToast('Live AI web summaries require the optional backend.', 'info');
          setStatus(isLive ? 'listening' : 'idle');
          return;
        }
        if (!parsed.data || !res.ok) {
          throw new Error(parsed.data?.error || parsed.errorMessage || 'Failed to fetch live headlines.');
        }

        setResearchHistory((prev) => [parsed.data!, ...prev.slice(0, 14)]);
        setActiveResearch(parsed.data);
        setResearchMinimized(false);
        setActivePanel('none');
        setArcherText(parsed.data.summary);

        if (soul.autoSpeak && !isLive) speakWithTts(parsed.data.summary);
        else setStatus(isLive ? 'listening' : 'idle');
      } catch (err) {
        if (err instanceof TypeError) {
          markBackendUnavailable();
          showToast('Live AI web summaries require the optional backend.', 'info');
        } else {
          showToast(err instanceof Error ? err.message : 'Research failed.', 'error');
        }
        setStatus(isLive ? 'listening' : 'idle');
      } finally {
        setIsResearching(false);
      }
    },
    [isLive, isResearching, setStatus, showToast, soul.autoSpeak, soul.language, speakWithTts]
  );

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed) return;
    setQuickInput('');
    sendChatMessage(trimmed);
  };

  const handleStopButton = () => {
    if (isLive) stopLive();
    else if (status === 'speaking') {
      stopOutputAudio();
      setStatus('idle');
    } else if (!isStaticFrontendOnly()) {
      startLive();
    } else {
      speechRec.toggleListening();
    }
  };

  const handleClearHistory = () => {
    setConfirmation({
      title: 'Clear Conversation History',
      description: 'This will remove all saved chat messages from this browser.',
      confirmLabel: 'Clear Chat',
      tone: 'danger',
      onConfirm: () => {
        setMessages([]);
        setArcherText('-');
        setUserText('-');
        showToast('Conversation cleared', 'info');
      },
    });
  };

  const handleResetAll = () => {
    setConfirmation({
      title: 'Reset All Local Data',
      description: 'This clears memories, tasks, saved reports, network inventory, and lab progress stored on this device.',
      confirmLabel: 'Reset Everything',
      tone: 'danger',
      onConfirm: () => {
        setMemories(INITIAL_MEMORIES);
        setTasks(INITIAL_TASKS);
        setSoul(DEFAULT_SOUL);
        setMessages([]);
        setResearchHistory([]);
        setReports([]);
        setNetworkDevices([]);
        setLinuxDone([]);
        setCtfSolved([]);
        setActiveResearch(null);
        setArcherText('-');
        setUserText('-');
        showToast('All local data reset to defaults', 'info');
      },
    });
  };

  const remainingTasks = tasks.filter((t) => !t.completed).length;
  const completedTasks = tasks.filter((t) => t.completed).length;
  const taskProgress = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const latestHeadlines = researchHistory[0]?.sources ?? [];

  const moduleNodes: Array<{
    id: PanelType;
    label: string;
    icon: React.ReactNode;
    accentBox: string;
    accentStroke: string;
    yDesktop: number;
  }> = [
    {
      id: 'memory',
      label: 'MEMORY',
      icon: <Brain className="h-4 w-4 text-slate-950" />,
      accentBox: 'bg-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.4)]',
      accentStroke: '#22d3ee',
      yDesktop: 52,
    },
    {
      id: 'chat',
      label: 'CHAT',
      icon: <MessageSquare className="h-4 w-4 text-slate-950" />,
      accentBox: 'bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.4)]',
      accentStroke: '#10b981',
      yDesktop: 122,
    },
    {
      id: 'soul',
      label: 'SOUL',
      icon: <Sparkles className="h-4 w-4 text-slate-950" />,
      accentBox: 'bg-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.4)]',
      accentStroke: '#f59e0b',
      yDesktop: 192,
    },
    {
      id: 'settings',
      label: 'SETTING',
      icon: <Settings className="h-4 w-4 text-slate-950" />,
      accentBox: 'bg-slate-300 shadow-[0_0_12px_rgba(148,163,184,0.3)]',
      accentStroke: '#94a3b8',
      yDesktop: 262,
    },
  ];

  const statusLabel = speechRec.isListening
    ? 'LISTENING (MIC)'
    : status === 'connecting'
    ? 'CONNECTING'
    : status === 'listening'
    ? 'LISTENING'
    : status === 'thinking'
    ? 'THINKING'
    : status === 'speaking'
    ? 'SPEAKING'
    : status === 'error'
    ? 'ERROR'
    : isStaticFrontendOnly()
    ? 'STANDALONE'
    : 'STANDBY';

  const quickModules = NAV_GROUPS.flatMap((g) => g.items).filter((i) => i.id !== 'overview');

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#030d14]/95">
      <div className="flex items-center justify-between gap-2 border-b border-cyan-500/20 px-4 py-4">
        <button
          type="button"
          onClick={() => {
            setActiveView('overview');
            setSidebarOpen(false);
          }}
          className="flex min-w-0 items-center gap-2.5 text-left"
        >
          <img
            src={APP_LOGO_IMAGE}
            alt="Signal Hackers AI"
            className="h-10 w-10 shrink-0 rounded-xl border border-cyan-400/60 object-cover shadow-[0_0_14px_rgba(34,211,238,0.35)]"
          />
          <div className="min-w-0">
            <div className="truncate text-xs font-bold tracking-[0.12em] text-white">
              SIGNAL HACKERS
            </div>
            <div className="truncate text-[10px] font-medium tracking-wider text-emerald-300">
              CYBERSECURITY AI
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-400 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="archer-scroll flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading}>
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {group.heading}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-400/40'
                        : 'text-slate-300 hover:bg-cyan-500/10 hover:text-white'
                    }`}
                  >
                    <span className={active ? 'text-emerald-300' : 'text-cyan-400/80'}>
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <div>
          <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Companion
          </div>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setActivePanel('control');
                setSidebarOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-300 hover:bg-cyan-500/10 hover:text-white whitespace-nowrap"
            >
              <Smartphone className="h-4 w-4 text-emerald-400/90" />
              <span>Phone Control</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePanel('chat');
                setSidebarOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-300 hover:bg-cyan-500/10 hover:text-white whitespace-nowrap"
            >
              <MessageSquare className="h-4 w-4 text-cyan-400/80" />
              <span>AI Chat Drawer</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePanel('settings');
                setSidebarOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-300 hover:bg-cyan-500/10 hover:text-white whitespace-nowrap"
            >
              <Settings className="h-4 w-4 text-slate-400" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </nav>
    </div>
  );

  return (
    <div className="archer-grid-bg relative flex min-h-screen w-full text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-cyan-500/20 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex bg-[#02080c]/75 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="h-full w-64 max-w-[82vw] border-r border-cyan-500/25 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (Clean, single-row, low sticky height) */}
        <header className="no-print sticky top-0 z-30 flex min-h-[64px] items-center justify-between gap-3 border-b border-cyan-500/20 bg-[#030a0f]/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-500/25 text-cyan-200 hover:border-cyan-400/60 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setLogoModalOpen(true)}
              aria-label="Preview Signal Hackers AI logo"
              className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-cyan-400/70 bg-[#031018] shadow-[0_0_16px_rgba(34,211,238,0.45)] transition-transform hover:scale-105 lg:hidden"
            >
              <img src={APP_LOGO_IMAGE} alt="Signal Hackers AI Logo" className="h-full w-full object-cover" />
            </button>

            <h1 className="truncate text-sm font-bold tracking-[0.1em] text-white sm:text-base whitespace-nowrap">
              {soul.assistantName.toUpperCase()}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {battery.supported && battery.level !== null && (
              <div className="hidden items-center gap-1.5 font-mono text-xs tabular-nums text-slate-300 sm:flex">
                {battery.charging ? (
                  <BatteryCharging className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Battery className={`h-4 w-4 ${battery.level <= 30 ? 'text-amber-400' : 'text-cyan-300'}`} />
                )}
                <span>{Math.round(battery.level)}%</span>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                setSoul((prev) => ({
                  ...prev,
                  language: prev.language === 'bengali' ? 'english' : 'bengali',
                }))
              }
              title="Toggle Bengali / English"
              className="inline-flex h-9 items-center rounded-lg border border-cyan-500/30 bg-[#061822] px-2.5 text-xs font-semibold text-cyan-200 hover:border-cyan-400/60 whitespace-nowrap"
            >
              {soul.language === 'bengali' ? 'বাংলা' : 'EN'}
            </button>

            <button
              type="button"
              onClick={handleStopButton}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                isLive || speechRec.isListening
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                  : status === 'connecting'
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
              }`}
            >
              {isLive
                ? 'LIVE'
                : speechRec.isListening
                ? 'MIC ON'
                : status === 'connecting'
                ? 'JOINING'
                : isStaticFrontendOnly()
                ? 'VOICE'
                : 'GO LIVE'}
            </button>
          </div>
        </header>

        {/* Active Module Workspace */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {activeView === 'overview' && (
            <div className="space-y-6">
              {/* Vision & Phone Quick Controls */}
              <div className="grid grid-cols-3 gap-2.5 sm:max-w-lg">
                <button
                  type="button"
                  onClick={startCamera}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold tracking-wider transition-colors whitespace-nowrap sm:text-xs ${
                    mediaMode === 'camera'
                      ? 'border-cyan-300 bg-cyan-500/25 text-white'
                      : 'border-cyan-500/25 bg-[#061822]/90 text-slate-200 hover:border-cyan-400/50'
                  }`}
                >
                  {mediaMode === 'camera' ? (
                    <VideoOff className="h-4 w-4 shrink-0 text-cyan-300" />
                  ) : (
                    <Camera className="h-4 w-4 shrink-0 text-cyan-300" />
                  )}
                  <span className="truncate">CAMERA</span>
                </button>
                <button
                  type="button"
                  onClick={startScreenShare}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold tracking-wider transition-colors whitespace-nowrap sm:text-xs ${
                    mediaMode === 'screen'
                      ? 'border-amber-300 bg-amber-500/20 text-white'
                      : 'border-cyan-500/25 bg-[#061822]/90 text-slate-200 hover:border-amber-400/50'
                  }`}
                >
                  <Monitor className="h-4 w-4 shrink-0 text-slate-200" />
                  <span className="truncate">SCREEN</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePanel('control')}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold tracking-wider transition-colors whitespace-nowrap sm:text-xs ${
                    activePanel === 'control'
                      ? 'border-emerald-300 bg-emerald-500/25 text-white'
                      : 'border-cyan-500/25 bg-[#061822]/90 text-emerald-200 hover:border-emerald-400/60'
                  }`}
                >
                  <Smartphone className="h-4 w-4 shrink-0 text-emerald-300" />
                  <span className="truncate">
                    PHONE{timers.filter((t) => !t.completed).length > 0 ? ` (${timers.filter((t) => !t.completed).length})` : ''}
                  </span>
                </button>
              </div>

              {/* Neural Hub + Live Overview */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
                <div className="flex flex-col gap-4 lg:col-span-7">
                  {/* Transcript */}
                  <section className="archer-panel rounded-2xl p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h2 className="text-[11px] font-semibold tracking-[0.16em] text-slate-300">
                        TRANSCRIPT
                      </h2>
                      <span className="font-mono text-[11px] tracking-wider text-emerald-300">
                        {statusLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold tracking-[0.14em] text-cyan-300">
                          {soul.assistantName.split(' ')[0].toUpperCase()}
                        </div>
                        <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-slate-100">
                          {archerText}
                        </p>
                      </div>
                      <div className="min-w-0 sm:text-right">
                        <div className="text-[10px] font-semibold tracking-[0.14em] text-emerald-300">
                          YOU
                        </div>
                        <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-slate-200">
                          {userText}
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* Neural Hub (preserved visual centerpiece!) */}
                  <section className="archer-panel relative overflow-hidden rounded-2xl p-4 sm:p-5">
                    <div className="relative grid grid-cols-[120px_1fr] items-center gap-2 sm:grid-cols-[164px_1fr] sm:gap-4">
                      <svg
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        viewBox="0 0 600 314"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        {moduleNodes.map((node) => {
                          const startX = 162;
                          const startY = node.yDesktop;
                          const endX = 330;
                          const endY = 157 + (node.yDesktop - 157) * 0.24;
                          const midX = 250;
                          const d = `M ${startX} ${startY} C ${midX} ${startY}, ${midX - 18} ${endY}, ${endX} ${endY}`;
                          return (
                            <g key={`wire-${node.id}`}>
                              <path d={d} fill="none" stroke={node.accentStroke} strokeOpacity={0.28} strokeWidth="2" />
                              <path
                                d={d}
                                fill="none"
                                stroke={node.accentStroke}
                                strokeOpacity={isLive || speechRec.isListening || status === 'speaking' || status === 'thinking' ? 0.95 : 0.65}
                                strokeWidth="2"
                                className="animate-circuit-flow"
                              />
                              <circle cx={startX} cy={startY} r="3.5" fill={node.accentStroke} />
                              <circle cx={endX} cy={endY} r="3.2" fill={node.accentStroke} />
                            </g>
                          );
                        })}
                      </svg>

                      <div className="relative z-10 flex flex-col gap-3">
                        {moduleNodes.map((node) => (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => setActivePanel(node.id)}
                            className={`flex min-h-[50px] w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors sm:gap-3 sm:px-3 ${
                              activePanel === node.id
                                ? 'border-cyan-300/70 bg-[#0b2a3b]'
                                : 'border-cyan-500/25 bg-[#051824]/92 hover:border-cyan-400/60 hover:bg-[#082435]'
                            }`}
                          >
                            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${node.accentBox}`}>
                              {node.icon}
                            </span>
                            <span className="truncate text-[11px] font-semibold tracking-[0.12em] text-slate-100 sm:text-xs">
                              {node.label}
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="relative z-10 flex flex-col items-center justify-center">
                        <div className="relative h-[220px] w-full max-w-[290px] sm:h-[256px] sm:max-w-[330px]">
                          <ParticleGlobe status={speechRec.isListening ? 'listening' : status} audioLevelRef={audioLevelRef} />
                        </div>

                        <div className="mt-1 flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={handleStopButton}
                            className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border px-5 text-xs font-bold tracking-[0.12em] transition-colors whitespace-nowrap ${
                              isLive || status === 'speaking' || speechRec.isListening
                                ? 'border-rose-400/70 bg-rose-600/90 text-white hover:bg-rose-500'
                                : status === 'connecting'
                                ? 'border-cyan-400/60 bg-cyan-600/30 text-cyan-100'
                                : 'border-emerald-400/60 bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                            }`}
                          >
                            {status === 'connecting' ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>CONNECTING</span>
                              </>
                            ) : isLive || status === 'speaking' || speechRec.isListening ? (
                              <>
                                <Square className="h-3 w-3 fill-current" />
                                <span>STOP</span>
                              </>
                            ) : (
                              <>
                                <Mic className="h-3.5 w-3.5" />
                                <span>START AI</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => (isLive ? toggleMute() : speechRec.toggleListening())}
                            aria-label="Toggle voice command microphone"
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              (isLive && isMuted)
                                ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                                : speechRec.isListening || isLive
                                ? 'border-emerald-400/70 bg-emerald-500/25 text-emerald-100'
                                : 'border-cyan-500/35 bg-[#07202e] text-cyan-200 hover:border-cyan-300'
                            }`}
                          >
                            {isLive && isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Quick Cyber Ask Bar with Voice Mic */}
                    <form
                      onSubmit={handleQuickSubmit}
                      className="relative z-10 mt-4 flex items-center gap-2 border-t border-cyan-500/15 pt-3.5"
                    >
                      <input
                        type="text"
                        value={quickInput}
                        onChange={(e) => setQuickInput(e.target.value)}
                        placeholder={
                          soul.language === 'bengali'
                            ? 'বাংলা বা English-এ প্রশ্ন করুন (যেমন: XSS কী? Open Linux Lab)…'
                            : 'Ask cybersecurity question or command (e.g., What is XSS?, Open CTF Lab)…'
                        }
                        className="flex-1 rounded-xl border border-cyan-500/25 bg-[#030e15]/95 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => speechRec.toggleListening()}
                        aria-label="Speak command"
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                          speechRec.isListening
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                            : 'border-cyan-500/25 bg-[#061822] text-cyan-200 hover:border-cyan-400/60'
                        }`}
                      >
                        <Mic className="h-4 w-4" />
                      </button>
                      <button
                        type="submit"
                        disabled={!quickInput.trim() || isSending}
                        aria-label="Send prompt"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-400/50 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-40 transition-colors"
                      >
                        {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      </button>
                    </form>
                  </section>
                </div>

                {/* Right Column: Live Media, Timers, Quick Launch, News & Tasks */}
                <div className="flex flex-col gap-4 lg:col-span-5">
                  {mediaMode !== 'none' && (
                    <section className="archer-panel overflow-hidden rounded-2xl">
                      <div className="flex items-center justify-between border-b border-cyan-500/20 px-4 py-2.5">
                        <span className="text-xs font-semibold tracking-wider text-cyan-200">
                          {mediaMode === 'camera' ? 'LIVE CAMERA FEED' : 'SHARED SCREEN'}
                        </span>
                        <button type="button" onClick={stopMedia} aria-label="Stop video feed" className="rounded-lg p-1 text-slate-300 hover:text-rose-200">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <video ref={videoRef} autoPlay playsInline muted className="h-48 w-full bg-black object-cover" />
                    </section>
                  )}

                  {timers.some((t) => !t.completed) && (
                    <section className="flex items-center justify-between gap-3 rounded-2xl border border-cyan-400/40 bg-[#07202b]/90 px-4 py-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Clock className="h-4 w-4 shrink-0 text-amber-300" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-white">
                            {timers.find((t) => !t.completed)?.label}
                          </div>
                          <div className="font-mono text-sm font-semibold tabular-nums text-amber-300">
                            {(() => {
                              const t = timers.find((x) => !x.completed);
                              if (!t) return '00:00';
                              const rem = Math.max(0, Math.ceil((t.endsAt - nowMs) / 1000));
                              return `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
                            })()}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActivePanel('control')}
                        className="rounded-lg border border-cyan-400/35 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/15"
                      >
                        Manage
                      </button>
                    </section>
                  )}

                  {quickLaunchCard && (
                    <section className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-[#1a1506]/90 px-4 py-3">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                          {quickLaunchCard.kind || 'Quick launch'}
                        </div>
                        <div className="truncate text-sm font-medium text-white">{quickLaunchCard.name}</div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <a
                          href={quickLaunchCard.url}
                          target={quickLaunchCard.url.startsWith('http') ? '_blank' : undefined}
                          rel={quickLaunchCard.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                        >
                          Open
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <button type="button" onClick={() => setQuickLaunchCard(null)} aria-label="Dismiss" className="p-1 text-slate-400 hover:text-white">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </section>
                  )}

                  {/* Real local workspace progress summary */}
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => setActiveView('reports')} className="archer-panel rounded-2xl p-4 text-left hover:border-cyan-400/50 transition-colors">
                      <div className="text-xs text-slate-400">Saved Reports</div>
                      <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-300">{reports.length}</div>
                    </button>
                    <button type="button" onClick={() => setActiveView('ctf')} className="archer-panel rounded-2xl p-4 text-left hover:border-emerald-400/50 transition-colors">
                      <div className="text-xs text-slate-400">CTF Solved</div>
                      <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-300">{ctfSolved.length} / 6</div>
                    </button>
                    <button type="button" onClick={() => setActiveView('linux')} className="archer-panel rounded-2xl p-4 text-left hover:border-cyan-400/50 transition-colors">
                      <div className="text-xs text-slate-400">Linux Exercises</div>
                      <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">{linuxDone.length} / 6</div>
                    </button>
                    <button type="button" onClick={() => setActiveView('network')} className="archer-panel rounded-2xl p-4 text-left hover:border-emerald-400/50 transition-colors">
                      <div className="text-xs text-slate-400">Tracked Devices</div>
                      <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">{networkDevices.length}</div>
                    </button>
                  </div>

                  {/* Today Headlines */}
                  <section className="archer-panel flex flex-col rounded-2xl p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[11px] font-semibold tracking-[0.14em] text-slate-200">
                        SECURITY &amp; HEADLINES
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveView('news')}
                        aria-label="Open security news"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-cyan-500/25 text-cyan-300 hover:border-cyan-400/60"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {latestHeadlines.length === 0 ? (
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <p className="text-xs text-slate-400">Open CVE search &amp; advisories</p>
                        <button
                          type="button"
                          onClick={() => setActiveView('news')}
                          className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap"
                        >
                          Open News
                        </button>
                      </div>
                    ) : (
                      <ul className="mt-2.5 space-y-1.5">
                        {latestHeadlines.slice(0, 3).map((src, idx) => (
                          <li key={idx}>
                            <button
                              type="button"
                              onClick={() => { setActiveResearch(researchHistory[0]); setResearchMinimized(false); }}
                              className="line-clamp-1 text-left text-xs text-cyan-100 hover:text-emerald-300"
                            >
                              {src.title}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Today Tasks */}
                  <section className="archer-panel flex flex-col rounded-2xl p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h2 className="text-[11px] font-semibold tracking-[0.14em] text-slate-200">
                          TODAY TASKS
                        </h2>
                        {tasks.length > 0 && (
                          <span className="font-mono text-[10px] tabular-nums text-amber-300">
                            {remainingTasks} left
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActivePanel('tasks')}
                        aria-label="Open tasks panel"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-cyan-500/25 text-cyan-300 hover:border-cyan-400/60"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                        style={{ width: `${taskProgress}%` }}
                      />
                    </div>
                    {tasks.length === 0 ? (
                      <div className="mt-3 flex items-center justify-between">
                        <p className="text-xs text-slate-400">Nothing saved yet</p>
                        <button
                          type="button"
                          onClick={() => setActivePanel('tasks')}
                          className="rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                        >
                          Add Task
                        </button>
                      </div>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {tasks.slice(0, 3).map((task) => (
                          <li key={task.id}>
                            <button type="button" onClick={() => toggleTask(task.id)} className="flex w-full items-center gap-2 text-left">
                              <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${task.completed ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-cyan-400/60'}`}>
                                {task.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                              </span>
                              <span className={`truncate text-xs ${task.completed ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                                {task.title}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              </div>

              {/* All Cybersecurity Modules Quick Grid */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold tracking-wider text-white">
                    CYBERSECURITY MODULES
                  </h2>
                  <span className="text-xs text-slate-400">
                    Authorized testing &amp; defensive learning only
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {quickModules.map((mod) => (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => setActiveView(mod.id)}
                      className="archer-panel flex flex-col items-start rounded-2xl p-4 text-left hover:border-emerald-400/55 transition-colors"
                    >
                      <span className="text-cyan-300">{mod.icon}</span>
                      <span className="mt-2.5 text-sm font-semibold text-white">{mod.label}</span>
                      <span className="mt-0.5 text-xs text-slate-400">{mod.shortDesc}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeView === 'website' && <WebsiteSecurityView onSaveReport={saveReport} onNotify={showToast} />}
          {activeView === 'ip' && <IpIntelView onSaveReport={saveReport} onNotify={showToast} />}
          {activeView === 'code' && <CodeScannerView onSaveReport={saveReport} onNotify={showToast} />}
          {activeView === 'network' && (
            <NetworkSecurityView
              devices={networkDevices}
              onAddDevice={addNetworkDevice}
              onUpdateTrust={updateDeviceTrust}
              onDeleteDevice={deleteNetworkDevice}
              reportsCount={reports.length}
              onSaveReport={saveReport}
              onNotify={showToast}
            />
          )}
          {activeView === 'phishing' && <PhishingDetectorView onSaveReport={saveReport} onNotify={showToast} />}
          {activeView === 'malware' && <MalwareEduView onSaveReport={saveReport} onNotify={showToast} />}
          {activeView === 'linux' && (
            <LinuxLabView
              completedExercises={linuxDone}
              onCompleteExercise={(id) =>
                setLinuxDone((prev) => (prev.includes(id) ? prev : [...prev, id]))
              }
            />
          )}
          {activeView === 'ctf' && (
            <CtfLabView
              solvedIds={ctfSolved}
              onSolve={(id) => setCtfSolved((prev) => (prev.includes(id) ? prev : [...prev, id]))}
              onNotify={showToast}
            />
          )}
          {activeView === 'news' && <SecurityNewsView onRunAiNews={runResearch} isResearching={isResearching} />}
          {activeView === 'reports' && (
            <ReportCenterView
              reports={reports}
              onDeleteReport={(id) => setReports((prev) => prev.filter((r) => r.id !== id))}
              onClearAll={() =>
                setConfirmation({
                  title: 'Clear All Security Reports',
                  description: 'Remove all saved reports from this browser?',
                  confirmLabel: 'Clear Reports',
                  tone: 'danger',
                  onConfirm: () => {
                    setReports([]);
                    showToast('All reports cleared.', 'info');
                  },
                })
              }
              onNotify={showToast}
            />
          )}
        </main>
      </div>

      {/* Existing Companion Drawers */}
      <ModulePanels
        activePanel={activePanel}
        onClose={() => setActivePanel('none')}
        memories={memories}
        onAddMemory={addMemory}
        onDeleteMemory={deleteMemory}
        messages={messages}
        onSendMessage={(text) => sendChatMessage(text)}
        isSending={isSending}
        onSpeakText={speakWithTts}
        soul={soul}
        onUpdateSoul={(next) => setSoul((prev) => ({ ...prev, ...next }))}
        tasks={tasks}
        onAddTask={addTask}
        onToggleTask={toggleTask}
        onDeleteTask={deleteTask}
        researchHistory={researchHistory}
        onRunResearch={runResearch}
        isResearching={isResearching}
        onOpenResearch={(session) => {
          setActivePanel('none');
          setActiveResearch(session);
          setResearchMinimized(false);
        }}
        battery={battery}
        onClearHistory={handleClearHistory}
        onResetAll={handleResetAll}
      />

      <PhoneControlPanel
        open={activePanel === 'control'}
        onClose={() => setActivePanel('none')}
        timers={timers}
        nowMs={nowMs}
        onStartQuickTimer={startTimer}
        onDeleteTimer={deleteTimer}
        actionHistory={actionHistory}
        onClearActions={() => setActionHistory([])}
        onRunQuickCommand={(prompt) => sendChatMessage(prompt)}
      />

      <DeepResearchOverlay
        research={activeResearch}
        minimized={researchMinimized}
        onMinimize={() => setResearchMinimized(true)}
        onRestore={() => setResearchMinimized(false)}
        onClose={() => { setActiveResearch(null); setResearchMinimized(false); }}
        onSearchAgain={runResearch}
        isSearching={isResearching}
      />

      <ConfirmActionModal confirmation={confirmation} onCancel={() => setConfirmation(null)} />

      {/* Brand Logo Modal */}
      {logoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#02080c]/85 p-4 backdrop-blur-md"
          onClick={() => setLogoModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Signal Hackers AI Logo"
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-cyan-400/50 bg-[#030d15]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-cyan-500/20 px-4 py-3">
              <span className="text-xs font-bold tracking-[0.14em] text-cyan-200">
                {soul.assistantName.toUpperCase()}
              </span>
              <button type="button" onClick={() => setLogoModalOpen(false)} aria-label="Close logo preview" className="p-1 text-slate-300 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-square w-full bg-black">
              <img src={APP_LOGO_IMAGE} alt="Signal Hackers AI Logo" className="h-full w-full object-cover" />
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="no-print fixed left-1/2 top-4 z-50 -translate-x-1/2 px-4" role="status" aria-live="polite">
          <div
            className={`rounded-xl border px-4 py-2 text-xs font-medium shadow-xl backdrop-blur-md ${
              toast.tone === 'error'
                ? 'border-rose-400/50 bg-rose-950/95 text-rose-100'
                : toast.tone === 'success'
                ? 'border-emerald-400/50 bg-[#05231b]/95 text-emerald-100'
                : 'border-cyan-400/45 bg-[#061d29]/95 text-cyan-100'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </div>
  );
}
