import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Battery,
  BatteryCharging,
  Brain,
  Camera,
  Check,
  ChevronRight,
  Clock,
  ExternalLink,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  Send,
  Settings,
  Smartphone,
  Sparkles,
  Square,
  VideoOff,
  X,
} from 'lucide-react';
import { ParticleGlobe } from './components/ParticleGlobe';
import { ModulePanels } from './components/ModulePanels';
import { PhoneControlPanel } from './components/PhoneControlPanel';
import { DeepResearchOverlay } from './components/DeepResearchOverlay';
import { useArcherLive } from './hooks/useArcherLive';
import {
  DEFAULT_SOUL,
  INITIAL_MEMORIES,
  INITIAL_TASKS,
  type BatteryInfo,
  type ChatMessage,
  type ClientToolAction,
  type MemoryCategory,
  type MemoryItem,
  type PanelType,
  type PhoneActionRecord,
  type QuickLaunchAction,
  type ResearchSession,
  type SoulConfig,
  type TaskItem,
  type TimerItem,
} from './types';

const APP_LOGO_IMAGE = '/assets/aistudio/file_0000000084b881f485286a78bbfab9eb_d9989093.png';

const STORAGE_KEYS = {
  memories: 'archer_memories_v1',
  tasks: 'archer_tasks_v1',
  soul: 'archer_soul_v1',
  messages: 'archer_messages_v1',
  research: 'archer_research_v1',
  actions: 'archer_phone_actions_v1',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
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

export default function App() {
  const [memories, setMemories] = useState<MemoryItem[]>(() =>
    loadJson<MemoryItem[]>(STORAGE_KEYS.memories, INITIAL_MEMORIES)
  );
  const [tasks, setTasks] = useState<TaskItem[]>(() =>
    loadJson<TaskItem[]>(STORAGE_KEYS.tasks, INITIAL_TASKS)
  );
  const [soul, setSoul] = useState<SoulConfig>(() => {
    const saved = loadJson<Partial<SoulConfig>>(STORAGE_KEYS.soul, DEFAULT_SOUL);
    const merged: SoulConfig = { ...DEFAULT_SOUL, ...saved };
    if (!saved.assistantName || saved.assistantName === 'Archer AI') {
      merged.assistantName = 'Signal Hackers AI';
    }
    return merged;
  });
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadJson<ChatMessage[]>(STORAGE_KEYS.messages, [])
  );
  const [researchHistory, setResearchHistory] = useState<ResearchSession[]>(() =>
    loadJson<ResearchSession[]>(STORAGE_KEYS.research, [])
  );
  const [actionHistory, setActionHistory] = useState<PhoneActionRecord[]>(() =>
    loadJson<PhoneActionRecord[]>(STORAGE_KEYS.actions, [])
  );
  const [timers, setTimers] = useState<TimerItem[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [activePanel, setActivePanel] = useState<PanelType>('none');
  const [logoModalOpen, setLogoModalOpen] = useState(false);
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
    try {
      localStorage.setItem(STORAGE_KEYS.memories, JSON.stringify(memories));
    } catch {
      // ignore quota errors
    }
  }, [memories]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
    } catch {
      // ignore
    }
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.soul, JSON.stringify(soul));
    } catch {
      // ignore
    }
  }, [soul]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages.slice(-60)));
    } catch {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.research, JSON.stringify(researchHistory.slice(0, 15)));
    } catch {
      // ignore
    }
  }, [researchHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.actions, JSON.stringify(actionHistory.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [actionHistory]);

  const playAlarmChime = useCallback(() => {
    try {
      const ctx = new AudioContext();
      const notes = [880, 1174.66, 880];
      notes.forEach((freq, idx) => {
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
    } catch {
      // ignore audio context restrictions
    }
  }, []);

  // Tick active timers every second and play chime when finished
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
      const item: TimerItem = {
        id: `tmr-${now}-${Math.random().toString(36).slice(2, 5)}`,
        label,
        durationSec: dur,
        endsAt: now + dur * 1000,
        completed: false,
      };
      setTimers((prev) => [item, ...prev]);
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

  // Read real device battery level when supported by browser
  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
    };
    if (!nav.getBattery) return;

    let batteryObj: BatteryManagerLike | null = null;
    const syncBattery = () => {
      if (!batteryObj) return;
      setBattery({
        level: batteryObj.level * 100,
        charging: batteryObj.charging,
        supported: true,
      });
    };

    nav
      .getBattery()
      .then((bat) => {
        batteryObj = bat;
        syncBattery();
        bat.addEventListener('levelchange', syncBattery);
        bat.addEventListener('chargingchange', syncBattery);
      })
      .catch(() => {
        // unsupported or blocked
      });

    return () => {
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', syncBattery);
        batteryObj.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, []);

  // Handlers for CRUD operations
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
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  }, []);

  const completeTaskByTitle = useCallback(
    (keyword: string) => {
      const lower = keyword.toLowerCase();
      setTasks((prev) =>
        prev.map((t) =>
          t.title.toLowerCase().includes(lower) ? { ...t, completed: true } : t
        )
      );
      showToast(`Completed task matching "${keyword}"`, 'success');
    },
    [showToast]
  );

  const deleteTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Media controls (Camera & Screen Share)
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
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopMedia();
      });
      setMediaStream(stream);
      setMediaMode('screen');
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
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    return dataUrl.split(',')[1] || null;
  }, []);

  // Tool action executor shared by Live API and /api/chat
  const executeClientAction = useCallback(
    (action: ClientToolAction) => {
      const p = action.payload;
      if (action.type === 'create_task') {
        const title = String(p.title || '').trim();
        if (title) {
          addTask(
            title,
            String(p.due || 'Today'),
            (p.priority === 'high' || p.priority === 'low' ? p.priority : 'normal')
          );
        }
      } else if (action.type === 'complete_task') {
        const title = String(p.title || '').trim();
        if (title) completeTaskByTitle(title);
      } else if (action.type === 'save_memory') {
        const fact = String(p.fact || '').trim();
        const cat = String(p.category || 'note');
        if (fact) {
          addMemory(
            fact,
            cat === 'preference' || cat === 'personal' || cat === 'work' ? cat : 'note'
          );
        }
      } else if (action.type === 'open_panel') {
        const panel = String(p.panel || 'none') as PanelType;
        setActivePanel(panel);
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
          showToast(`Ready: ${rec.title}`, 'success');
        }
      } else if (action.type === 'set_timer') {
        const seconds = Number(p.seconds || 60);
        const label = String(p.label || 'Timer');
        startTimer(label, seconds);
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

  // Live API hook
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
          {
            id: `u-${Date.now()}`,
            role: 'user',
            text,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    },
    onAssistantTranscript: (text, isFinal) => {
      setArcherText(text);
      if (isFinal && text) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    },
    onAction: executeClientAction,
    onError: (msg) => {
      showToast(msg, 'error');
    },
  });

  // Stream ≤ 1 FPS frames to Live API when camera/screen is active alongside Live voice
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

  // Direct text/multimodal chat via /api/chat (Gemini Interactions API + Search Grounding + Function Calling)
  const sendChatMessage = useCallback(
    async (text: string, includeMediaFrame = false) => {
      const cleanText = text.trim();
      if (!cleanText || isSending) return;

      const frame = includeMediaFrame || mediaMode !== 'none' ? captureFrameBase64() : null;
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: cleanText,
        timestamp: new Date().toISOString(),
        imagePreview: frame ? `data:image/jpeg;base64,${frame}` : undefined,
      };
      setMessages((prev) => [...prev, userMsg]);
      setUserText(cleanText);
      setIsSending(true);
      setStatus('thinking');

      try {
        const res = await fetch('/api/chat', {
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

        const data = (await res.json()) as {
          reply?: string;
          error?: string;
          actions?: ClientToolAction[];
          quickLaunch?: QuickLaunchAction[];
          research?: ResearchSession | null;
          sources?: ResearchSession['sources'];
          actionLabels?: string[];
        };

        if (!res.ok) {
          throw new Error(data.error || 'Could not reach Signal Hackers AI.');
        }

        const reply = data.reply || 'Done.';
        setArcherText(reply);

        if (Array.isArray(data.actions)) {
          data.actions.forEach(executeClientAction);
        }

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply,
          timestamp: new Date().toISOString(),
          sources: data.sources,
          quickLaunch: data.quickLaunch,
          actions: data.actionLabels,
        };
        setMessages((prev) => [...prev, assistantMsg]);

        if (soul.autoSpeak && !isLive) {
          speakWithTts(reply);
        } else {
          setStatus(isLive ? 'listening' : 'idle');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Something went wrong.';
        showToast(msg, 'error');
        setStatus('error');
        setTimeout(() => setStatus(isLive ? 'listening' : 'idle'), 1800);
      } finally {
        setIsSending(false);
      }
    },
    [
      battery,
      captureFrameBase64,
      executeClientAction,
      isLive,
      isSending,
      mediaMode,
      memories,
      messages,
      setStatus,
      showToast,
      soul,
      speakWithTts,
      tasks,
    ]
  );

  // Live Google Search grounded research endpoint
  const runResearch = useCallback(
    async (query: string) => {
      const clean = query.trim();
      if (!clean || isResearching) return;

      setIsResearching(true);
      setStatus('thinking');
      setUserText(clean);

      try {
        const res = await fetch('/api/research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: clean, language: soul.language }),
        });
        const data = (await res.json()) as ResearchSession & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Failed to fetch live headlines.');
        }

        setResearchHistory((prev) => [data, ...prev.slice(0, 14)]);
        setActiveResearch(data);
        setResearchMinimized(false);
        setActivePanel('none');
        setArcherText(data.summary);

        if (soul.autoSpeak && !isLive) {
          speakWithTts(data.summary);
        } else {
          setStatus(isLive ? 'listening' : 'idle');
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Research failed.', 'error');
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
    if (isLive) {
      stopLive();
    } else if (status === 'speaking') {
      stopOutputAudio();
      setStatus('idle');
    } else {
      startLive();
    }
  };

  const handleClearHistory = () => {
    setMessages([]);
    setArcherText('-');
    setUserText('-');
    showToast('Conversation cleared', 'info');
  };

  const handleResetAll = () => {
    setMemories(INITIAL_MEMORIES);
    setTasks(INITIAL_TASKS);
    setSoul(DEFAULT_SOUL);
    setMessages([]);
    setResearchHistory([]);
    setActiveResearch(null);
    setArcherText('-');
    setUserText('-');
    showToast('Reset to defaults', 'info');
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
    dotColor: string;
    yDesktop: number;
  }> = [
    {
      id: 'memory',
      label: 'MEMORY',
      icon: <Brain className="h-4 w-4 text-slate-950" />,
      accentBox: 'bg-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.4)]',
      accentStroke: '#22d3ee',
      dotColor: 'bg-cyan-400',
      yDesktop: 52,
    },
    {
      id: 'chat',
      label: 'CHAT',
      icon: <MessageSquare className="h-4 w-4 text-slate-950" />,
      accentBox: 'bg-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.4)]',
      accentStroke: '#f59e0b',
      dotColor: 'bg-amber-400',
      yDesktop: 122,
    },
    {
      id: 'soul',
      label: 'SOUL',
      icon: <Sparkles className="h-4 w-4 text-slate-950" />,
      accentBox: 'bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.4)]',
      accentStroke: '#10b981',
      dotColor: 'bg-emerald-400',
      yDesktop: 192,
    },
    {
      id: 'settings',
      label: 'SETTING',
      icon: <Settings className="h-4 w-4 text-slate-950" />,
      accentBox: 'bg-slate-300 shadow-[0_0_12px_rgba(148,163,184,0.3)]',
      accentStroke: '#94a3b8',
      dotColor: 'bg-slate-300',
      yDesktop: 262,
    },
  ];

  const statusLabel =
    status === 'connecting'
      ? 'CONNECTING'
      : status === 'listening'
      ? 'LISTENING'
      : status === 'thinking'
      ? 'THINKING'
      : status === 'speaking'
      ? 'SPEAKING'
      : status === 'error'
      ? 'ERROR'
      : 'STANDBY';

  return (
    <div className="archer-grid-bg relative min-h-screen w-full overflow-x-hidden text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-6 pt-3 sm:px-6 lg:px-8 lg:py-5">
        {/* Top Bar */}
        <header className="flex min-h-[72px] items-center justify-between gap-4 border-b border-cyan-500/20 py-2 sm:min-h-[80px]">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setLogoModalOpen(true)}
              aria-label="View Signal Hackers AI logo"
              className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-cyan-400/75 bg-[#031018] shadow-[0_0_20px_rgba(34,211,238,0.5)] transition-transform hover:scale-105 sm:h-16 sm:w-16"
            >
              <img
                src={APP_LOGO_IMAGE}
                alt="Signal Hackers AI Logo"
                className="h-full w-full object-cover"
              />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-[0.12em] text-white sm:text-lg whitespace-nowrap">
                {soul.assistantName.toUpperCase()}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {battery.supported && battery.level !== null && (
              <div className="hidden items-center gap-1.5 font-mono text-xs tabular-nums text-slate-300 sm:flex">
                {battery.charging ? (
                  <BatteryCharging className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Battery
                    className={`h-4 w-4 ${battery.level <= 30 ? 'text-amber-400' : 'text-cyan-300'}`}
                  />
                )}
                <span>{Math.round(battery.level)}%</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleStopButton}
              className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-xs font-semibold tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                isLive
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                  : status === 'connecting'
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-cyan-500/35 bg-[#071f2c] text-cyan-200 hover:border-cyan-400/60'
              }`}
            >
              {isLive ? 'LIVE' : status === 'connecting' ? 'JOINING' : 'GO LIVE'}
            </button>
          </div>
        </header>

        {/* Vision & Phone Control Row */}
        <div className="mt-3.5 grid grid-cols-3 gap-2.5 sm:max-w-xl">
          <button
            type="button"
            onClick={startCamera}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold tracking-wider transition-colors whitespace-nowrap sm:text-xs ${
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
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold tracking-wider transition-colors whitespace-nowrap sm:text-xs ${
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
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold tracking-wider transition-colors whitespace-nowrap sm:text-xs ${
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

        {/* Main Responsive Command Deck */}
        <main className="mt-4 flex flex-1 flex-col gap-4 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
          {/* LEFT / TOP-CENTER: Transcript + Neural Hub (Video Mobile Flow) */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            {/* TRANSCRIPT Panel */}
            <section className="archer-panel rounded-2xl p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-semibold tracking-[0.16em] text-slate-300">
                  TRANSCRIPT
                </h2>
                <span className="font-mono text-[11px] tracking-wider text-cyan-300/80">
                  {statusLabel}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold tracking-[0.14em] text-cyan-300/85">
                    {soul.assistantName.split(' ')[0].toUpperCase()}
                  </div>
                  <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-slate-100">
                    {archerText}
                  </p>
                </div>
                <div className="min-w-0 sm:text-right">
                  <div className="text-[10px] font-semibold tracking-[0.14em] text-amber-300/90">
                    YOU
                  </div>
                  <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-slate-200">
                    {userText}
                  </p>
                </div>
              </div>
            </section>

            {/* NEURAL HUB: 4 Module Cards + Animated Circuit Traces + 3D Particle Globe */}
            <section className="relative archer-panel overflow-hidden rounded-2xl p-4 sm:p-5">
              <div className="relative grid grid-cols-[124px_1fr] items-center gap-2 sm:grid-cols-[164px_1fr] sm:gap-4">
                {/* Connecting SVG Circuit Traces */}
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
                        <path
                          d={d}
                          fill="none"
                          stroke={node.accentStroke}
                          strokeOpacity={0.28}
                          strokeWidth="2"
                        />
                        <path
                          d={d}
                          fill="none"
                          stroke={node.accentStroke}
                          strokeOpacity={isLive || status === 'speaking' || status === 'thinking' ? 0.95 : 0.65}
                          strokeWidth="2"
                          className="animate-circuit-flow"
                        />
                        <circle cx={startX} cy={startY} r="3.5" fill={node.accentStroke} />
                        <circle cx={endX} cy={endY} r="3.2" fill={node.accentStroke} />
                      </g>
                    );
                  })}
                </svg>

                {/* Left Stack: 4 Module Cards */}
                <div className="relative z-10 flex flex-col gap-3">
                  {moduleNodes.map((node) => {
                    const active = activePanel === node.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setActivePanel(node.id)}
                        className={`group flex min-h-[52px] w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-all sm:gap-3 sm:px-3 ${
                          active
                            ? 'border-cyan-300/70 bg-[#0b2a3b]'
                            : 'border-cyan-500/25 bg-[#051824]/92 hover:border-cyan-400/60 hover:bg-[#082435]'
                        }`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${node.accentBox}`}
                        >
                          {node.icon}
                        </span>
                        <span className="truncate text-[11px] font-semibold tracking-[0.12em] text-slate-100 sm:text-xs">
                          {node.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Right: 3D Particle Globe + Primary Voice Controls */}
                <div className="relative z-10 flex flex-col items-center justify-center">
                  <div className="relative h-[228px] w-full max-w-[300px] sm:h-[268px] sm:max-w-[340px]">
                    <ParticleGlobe status={status} audioLevelRef={audioLevelRef} />
                  </div>

                  {/* Primary Action Buttons right below Globe */}
                  <div className="mt-1 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleStopButton}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-5 text-xs font-bold tracking-[0.12em] transition-all whitespace-nowrap ${
                        isLive || status === 'speaking'
                          ? 'border-rose-400/70 bg-rose-600/90 text-white shadow-[0_0_20px_rgba(244,63,94,0.35)] hover:bg-rose-500'
                          : status === 'connecting'
                          ? 'border-cyan-400/60 bg-cyan-600/30 text-cyan-100'
                          : 'border-emerald-400/60 bg-emerald-500/90 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.32)] hover:bg-emerald-400'
                      }`}
                    >
                      {status === 'connecting' ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>CONNECTING</span>
                        </>
                      ) : isLive || status === 'speaking' ? (
                        <>
                          <Square className="h-3 w-3 fill-current" />
                          <span>STOP AI</span>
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
                      onClick={() => (isLive ? toggleMute() : startLive())}
                      aria-label={isLive ? (isMuted ? 'Unmute microphone' : 'Mute microphone') : 'Start voice microphone'}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isLive && isMuted
                          ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                          : isLive
                          ? 'border-cyan-300/70 bg-cyan-500/25 text-cyan-100'
                          : 'border-cyan-500/35 bg-[#07202e] text-cyan-200 hover:border-cyan-300'
                      }`}
                    >
                      {isLive && isMuted ? (
                        <MicOff className="h-4 w-4" />
                      ) : (
                        <Mic className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Inline Ask Bar */}
              <form
                onSubmit={handleQuickSubmit}
                className="relative z-10 mt-4 flex items-center gap-2 border-t border-cyan-500/15 pt-3.5"
              >
                <input
                  type="text"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  placeholder="Ask in Bengali, Banglish, or English…"
                  className="flex-1 rounded-xl border border-cyan-500/25 bg-[#030e15]/95 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!quickInput.trim() || isSending}
                  aria-label="Send prompt"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-400/50 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-40 transition-colors"
                >
                  {isSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </form>
            </section>
          </div>

          {/* RIGHT / BOTTOM: Headlines, Tasks & Live Media Preview */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            {/* Live Camera or Screen Share Preview */}
            {mediaMode !== 'none' && (
              <section className="archer-panel overflow-hidden rounded-2xl">
                <div className="flex items-center justify-between border-b border-cyan-500/20 px-4 py-2.5">
                  <div className="text-xs font-semibold tracking-wider text-cyan-200">
                    {mediaMode === 'camera' ? 'LIVE CAMERA FEED' : 'SHARED SCREEN'}
                  </div>
                  <button
                    type="button"
                    onClick={stopMedia}
                    aria-label="Stop video feed"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-rose-500/20 hover:text-rose-200 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="relative bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-48 w-full object-cover sm:h-56"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <span className="text-xs text-slate-400">
                    {isLive
                      ? 'Streaming to Live voice session'
                      : 'Tap Ask to inspect this frame'}
                  </span>
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() =>
                      sendChatMessage(
                        mediaMode === 'camera'
                          ? 'আমার ক্যামেরায় কী দেখা যাচ্ছে সংক্ষেপে বলো।'
                          : 'আমার স্ক্রিনে কী দেখা যাচ্ছে সংক্ষেপে বলো।',
                        true
                      )
                    }
                    className="rounded-lg border border-cyan-400/40 bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    Ask About View
                  </button>
                </div>
              </section>
            )}

            {/* Active Timer Strip */}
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
                  className="rounded-lg border border-cyan-400/35 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/15 whitespace-nowrap"
                >
                  Manage
                </button>
              </section>
            )}

            {/* Quick Launch Phone Action / Deep Link Card */}
            {quickLaunchCard && (
              <section className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-[#1a1506]/90 px-4 py-3 shadow-lg">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold tracking-wider text-amber-300">
                    {quickLaunchCard.kind === 'call'
                      ? 'PHONE CALL READY'
                      : quickLaunchCard.kind === 'sms'
                      ? 'SMS DRAFT READY'
                      : quickLaunchCard.kind === 'whatsapp'
                      ? 'WHATSAPP READY'
                      : quickLaunchCard.kind === 'email'
                      ? 'EMAIL DRAFT READY'
                      : quickLaunchCard.kind === 'maps'
                      ? 'MAPS READY'
                      : 'QUICK LAUNCH'}
                  </div>
                  <div className="truncate text-sm font-medium text-white">
                    {quickLaunchCard.name}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {quickLaunchCard.nativeUrl &&
                    quickLaunchCard.nativeUrl !== quickLaunchCard.url &&
                    !quickLaunchCard.url.startsWith('tel:') &&
                    !quickLaunchCard.url.startsWith('sms:') &&
                    !quickLaunchCard.url.startsWith('mailto:') && (
                      <a
                        href={quickLaunchCard.nativeUrl}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300/40 bg-amber-500/15 px-2.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
                      >
                        App
                      </a>
                    )}
                  <a
                    href={quickLaunchCard.url}
                    target={quickLaunchCard.url.startsWith('http') ? '_blank' : undefined}
                    rel={quickLaunchCard.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap"
                  >
                    Open
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setQuickLaunchCard(null)}
                    aria-label="Dismiss launch card"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </section>
            )}

            {/* Bottom 2-Column Dashboard Cards (matching video) */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:gap-4">
              {/* TODAY HEADLINES */}
              <section className="archer-panel flex min-h-[168px] flex-col rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[11px] font-semibold tracking-[0.14em] text-slate-200">
                    TODAY HEADLINES
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActivePanel('headlines')}
                    aria-label="Open headlines panel"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-cyan-500/25 text-cyan-300 hover:border-cyan-400/60 transition-colors"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {latestHeadlines.length === 0 ? (
                  <div className="flex flex-1 flex-col items-start justify-between gap-3 pt-4">
                    <p className="text-xs text-slate-400">No headlines yet</p>
                    <button
                      type="button"
                      disabled={isResearching}
                      onClick={() => runResearch('Latest AI news today')}
                      className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 transition-colors"
                    >
                      {isResearching ? 'Searching…' : 'Fetch AI News'}
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-1 flex-col justify-between gap-2">
                    <ul className="space-y-2">
                      {latestHeadlines.slice(0, 3).map((src, idx) => (
                        <li key={`${src.url}-${idx}`}>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveResearch(researchHistory[0]);
                              setResearchMinimized(false);
                            }}
                            className="line-clamp-1 w-full text-left text-xs text-cyan-100 hover:text-emerald-300 transition-colors"
                          >
                            {src.title}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveResearch(researchHistory[0]);
                        setResearchMinimized(false);
                      }}
                      className="mt-1 self-start text-[11px] font-medium text-emerald-300 hover:underline"
                    >
                      +{latestHeadlines.length} sources · Open research
                    </button>
                  </div>
                )}
              </section>

              {/* TODAY TASKS */}
              <section className="archer-panel flex min-h-[168px] flex-col rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <h2 className="truncate text-[11px] font-semibold tracking-[0.14em] text-slate-200">
                      TODAY TASKS
                    </h2>
                    {tasks.length > 0 && (
                      <span className="font-mono text-[10px] tabular-nums text-amber-300 shrink-0">
                        {remainingTasks} left
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePanel('tasks')}
                    aria-label="Open tasks panel"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-cyan-500/25 text-cyan-300 hover:border-cyan-400/60 transition-colors"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Task Progress Bar */}
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                    style={{ width: `${taskProgress}%` }}
                  />
                </div>

                {tasks.length === 0 ? (
                  <div className="flex flex-1 flex-col items-start justify-between gap-3 pt-4">
                    <p className="text-xs text-slate-400">Nothing saved yet</p>
                    <button
                      type="button"
                      onClick={() => setActivePanel('tasks')}
                      className="rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors"
                    >
                      Add Task
                    </button>
                  </div>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {tasks.slice(0, 4).map((task) => (
                      <li key={task.id}>
                        <button
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          className="flex w-full items-center gap-2 text-left"
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              task.completed
                                ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                                : 'border-cyan-400/60'
                            }`}
                          >
                            {task.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                          </span>
                          <span
                            className={`truncate text-xs ${
                              task.completed ? 'text-slate-400 line-through' : 'text-slate-100'
                            }`}
                          >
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
        </main>
      </div>

      {/* Module Drawers (Memory, Chat, Soul, Settings, Tasks, Headlines) */}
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

      {/* Phone Control Hub (Deep-Links, Timers & Android APK Blueprint) */}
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

      {/* Deep Research Results Overlay / Minimized Bar */}
      <DeepResearchOverlay
        research={activeResearch}
        minimized={researchMinimized}
        onMinimize={() => setResearchMinimized(true)}
        onRestore={() => setResearchMinimized(false)}
        onClose={() => {
          setActiveResearch(null);
          setResearchMinimized(false);
        }}
        onSearchAgain={runResearch}
        isSearching={isResearching}
      />

      {/* Animated Brand Logo Preview Modal */}
      {logoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#02080c]/85 p-4 backdrop-blur-md"
          onClick={() => setLogoModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Signal Hackers AI Logo"
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-cyan-400/50 bg-[#030d15] shadow-[0_0_40px_rgba(34,211,238,0.28)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-cyan-500/20 px-4 py-3">
              <span className="text-xs font-bold tracking-[0.14em] text-cyan-200">
                {soul.assistantName.toUpperCase()}
              </span>
              <button
                type="button"
                onClick={() => setLogoModalOpen(false)}
                aria-label="Close logo preview"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-square w-full bg-black">
              <img
                src={APP_LOGO_IMAGE}
                alt="Signal Hackers AI Logo"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          className="fixed left-1/2 top-4 z-50 -translate-x-1/2 px-4"
          role="status"
          aria-live="polite"
        >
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
