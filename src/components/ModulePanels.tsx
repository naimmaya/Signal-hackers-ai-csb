import { useState, useRef, useEffect } from 'react';
import {
  BatteryCharging,
  Brain,
  Check,
  ExternalLink,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  BatteryInfo,
  ChatMessage,
  MemoryCategory,
  MemoryItem,
  PanelType,
  ResearchSession,
  SoulConfig,
  SoulLanguage,
  SoulTone,
  TaskItem,
  VoiceName,
} from '../types';

interface ModulePanelsProps {
  activePanel: PanelType;
  onClose: () => void;
  memories: MemoryItem[];
  onAddMemory: (fact: string, category: MemoryCategory) => void;
  onDeleteMemory: (id: string) => void;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  isSending: boolean;
  onSpeakText: (text: string) => void;
  soul: SoulConfig;
  onUpdateSoul: (next: Partial<SoulConfig>) => void;
  tasks: TaskItem[];
  onAddTask: (title: string, due: string, priority: 'low' | 'normal' | 'high') => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  researchHistory: ResearchSession[];
  onRunResearch: (query: string) => void;
  isResearching: boolean;
  onOpenResearch: (session: ResearchSession) => void;
  battery: BatteryInfo;
  onClearHistory: () => void;
  onResetAll: () => void;
}

const VOICE_OPTIONS: Array<{ id: VoiceName; label: string; desc: string }> = [
  { id: 'Kore', label: 'Kore', desc: 'Warm, expressive female voice' },
  { id: 'Zephyr', label: 'Zephyr', desc: 'Calm, natural friendly voice' },
  { id: 'Puck', label: 'Puck', desc: 'Upbeat, energetic voice' },
  { id: 'Charon', label: 'Charon', desc: 'Deep, grounded male voice' },
  { id: 'Fenrir', label: 'Fenrir', desc: 'Bold, clear male voice' },
];

const QUICK_RESEARCH_TOPICS = [
  'Latest AI news today',
  'Bangladesh top headlines today',
  'New Android & tech updates',
  'Today football & cricket scores',
];

const QUICK_CHAT_PROMPTS = [
  'আজকের কিছু top AI news দাও',
  'আজকের জন্য একটা task সেট করো: ভিডিও এডিট করা',
  'মনে রেখো আমি কফি পছন্দ করি',
  'Settings ওপেন করো',
];

export function ModulePanels({
  activePanel,
  onClose,
  memories,
  onAddMemory,
  onDeleteMemory,
  messages,
  onSendMessage,
  isSending,
  onSpeakText,
  soul,
  onUpdateSoul,
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  researchHistory,
  onRunResearch,
  isResearching,
  onOpenResearch,
  battery,
  onClearHistory,
  onResetAll,
}: ModulePanelsProps) {
  const [newMemory, setNewMemory] = useState('');
  const [memoryCategory, setMemoryCategory] = useState<MemoryCategory>('preference');
  const [memoryFilter, setMemoryFilter] = useState<'all' | MemoryCategory>('all');
  const [chatInput, setChatInput] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('Today');
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'normal' | 'high'>('normal');
  const [researchInput, setResearchInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activePanel === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activePanel, messages.length]);

  if (activePanel === 'none' || activePanel === 'control') return null;

  const panelMeta: Record<
    Exclude<PanelType, 'none' | 'control'>,
    { title: string; subtitle: string; accent: string; icon: React.ReactNode }
  > = {
    memory: {
      title: 'Memory Core',
      subtitle: `${memories.length} saved facts used during conversations`,
      accent: 'text-cyan-300 border-cyan-400/35',
      icon: <Brain className="h-4 w-4 text-cyan-300" />,
    },
    chat: {
      title: 'Conversation',
      subtitle: 'Type in Bengali, Banglish, or English',
      accent: 'text-amber-300 border-amber-400/35',
      icon: <MessageSquare className="h-4 w-4 text-amber-300" />,
    },
    soul: {
      title: 'Soul & Persona',
      subtitle: 'Shape how Signal Hackers AI speaks, thinks, and cares',
      accent: 'text-emerald-300 border-emerald-400/35',
      icon: <Sparkles className="h-4 w-4 text-emerald-300" />,
    },
    settings: {
      title: 'Settings',
      subtitle: 'Audio, alerts, and local preferences',
      accent: 'text-slate-200 border-slate-400/35',
      icon: <Settings className="h-4 w-4 text-slate-200" />,
    },
    tasks: {
      title: 'Today Tasks',
      subtitle: `${tasks.filter((t) => !t.completed).length} remaining · ${tasks.filter((t) => t.completed).length} completed`,
      accent: 'text-cyan-200 border-cyan-400/35',
      icon: <Check className="h-4 w-4 text-cyan-300" />,
    },
    headlines: {
      title: 'Today Headlines',
      subtitle: 'Search live web updates with Google Search grounding',
      accent: 'text-emerald-300 border-emerald-400/35',
      icon: <Search className="h-4 w-4 text-emerald-300" />,
    },
  };

  const meta = panelMeta[activePanel];

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || isSending) return;
    onSendMessage(trimmed);
    setChatInput('');
  };

  const handleMemorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMemory.trim();
    if (!trimmed) return;
    onAddMemory(trimmed, memoryCategory);
    setNewMemory('');
  };

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    onAddTask(trimmed, newTaskDue.trim() || 'Today', newTaskPriority);
    setNewTaskTitle('');
  };

  const handleResearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = researchInput.trim();
    if (!trimmed || isResearching) return;
    onRunResearch(trimmed);
    setResearchInput('');
  };

  const filteredMemories =
    memoryFilter === 'all' ? memories : memories.filter((m) => m.category === memoryFilter);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#02080c]/70 backdrop-blur-sm md:items-center md:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-cyan-500/30 bg-[#041118]/98 shadow-2xl md:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={meta.title}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-cyan-500/20 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border bg-[#061c28] ${meta.accent}`}>
              {meta.icon}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-white">{meta.title}</h2>
              <p className="truncate text-xs text-slate-400">{meta.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${meta.title}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/20 text-slate-300 hover:border-cyan-400/45 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="archer-scroll flex-1 overflow-y-auto px-5 py-4">
          {activePanel === 'memory' && (
            <div className="space-y-4">
              <form onSubmit={handleMemorySubmit} className="space-y-2.5 rounded-xl border border-cyan-500/20 bg-[#061822]/85 p-3.5">
                <input
                  type="text"
                  value={newMemory}
                  onChange={(e) => setNewMemory(e.target.value)}
                  placeholder="Add a memory (e.g., My favorite color is blue)"
                  className="w-full rounded-lg border border-cyan-500/20 bg-[#030e15] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['preference', 'personal', 'work', 'note'] as MemoryCategory[]).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setMemoryCategory(cat)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                          memoryCategory === cat
                            ? 'bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50'
                            : 'bg-[#030e15] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={!newMemory.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Save
                  </button>
                </div>
              </form>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(['all', 'preference', 'personal', 'work', 'note'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setMemoryFilter(f)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                      memoryFilter === f
                        ? 'bg-slate-800 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              {filteredMemories.length === 0 ? (
                <div className="rounded-xl border border-dashed border-cyan-500/20 py-10 text-center text-sm text-slate-400">
                  No memories in this category yet. Tell Signal Hackers AI something to remember.
                </div>
              ) : (
                <ul className="space-y-2">
                  {filteredMemories.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-cyan-500/15 bg-[#061822]/75 px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm leading-relaxed text-slate-100">{m.fact}</p>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                          <span className="capitalize text-cyan-300/80">{m.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{new Date(m.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteMemory(m.id)}
                        aria-label="Delete memory"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activePanel === 'chat' && (
            <div className="flex h-[58vh] flex-col">
              <div className="archer-scroll flex-1 space-y-3 overflow-y-auto pr-1">
                {messages.length === 0 && (
                  <div className="space-y-3 py-6 text-center">
                    <p className="text-sm text-slate-300">
                      Say hi to {soul.assistantName} in Bengali, Banglish, or English.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {QUICK_CHAT_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => onSendMessage(prompt)}
                          className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200 hover:bg-amber-500/20 transition-colors"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-cyan-500/20 text-cyan-50 border border-cyan-400/30'
                          : 'bg-[#071d29] text-slate-100 border border-cyan-500/20'
                      }`}
                    >
                      {msg.imagePreview && (
                        <img
                          src={msg.imagePreview}
                          alt="Attached frame snapshot"
                          className="mb-2 max-h-40 rounded-lg border border-cyan-500/20 object-cover"
                        />
                      )}
                      <p className="whitespace-pre-line">{msg.text}</p>

                      {msg.actions && msg.actions.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-emerald-300">
                          {msg.actions.map((act, idx) => (
                            <span key={`${msg.id}-act-${idx}`}>· {act}</span>
                          ))}
                        </div>
                      )}

                      {msg.quickLaunch && msg.quickLaunch.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {msg.quickLaunch.map((ql) => (
                            <a
                              key={ql.id}
                              href={ql.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25 transition-colors"
                            >
                              Open {ql.name}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ))}
                        </div>
                      )}

                      {msg.sources && msg.sources.length > 0 && (
                        <div className="mt-2.5 space-y-1 border-t border-cyan-500/15 pt-2">
                          {msg.sources.slice(0, 3).map((src, idx) => (
                            <a
                              key={`${msg.id}-src-${idx}`}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-2 text-xs text-emerald-300 hover:underline"
                            >
                              <span className="truncate">{src.title}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      )}

                      <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] text-slate-400">
                        <span className="font-mono tabular-nums">
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {msg.role === 'assistant' && (
                          <button
                            type="button"
                            onClick={() => onSpeakText(msg.text)}
                            className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200"
                          >
                            <Volume2 className="h-3 w-3" />
                            Listen
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {isSending && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl border border-cyan-500/20 bg-[#071d29] px-4 py-2.5 text-xs text-cyan-300">
                      Thinking…
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleChatSubmit} className="mt-3 flex items-center gap-2 border-t border-cyan-500/15 pt-3">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask Signal Hackers AI anything…"
                  className="flex-1 rounded-xl border border-cyan-500/25 bg-[#030e15] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim() || isSending}
                  aria-label="Send message"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40 transition-colors"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}

          {activePanel === 'soul' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Assistant Name</span>
                  <input
                    type="text"
                    value={soul.assistantName}
                    onChange={(e) => onUpdateSoul({ assistantName: e.target.value })}
                    className="w-full rounded-lg border border-cyan-500/25 bg-[#030e15] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Call You</span>
                  <input
                    type="text"
                    value={soul.nickname}
                    onChange={(e) => onUpdateSoul({ nickname: e.target.value })}
                    placeholder="Bondhu, Bhai, Boss, etc."
                    className="w-full rounded-lg border border-cyan-500/25 bg-[#030e15] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Reply Language</span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'bengali', label: 'বাংলা (Bengali)' },
                      { id: 'banglish', label: 'Banglish' },
                      { id: 'english', label: 'English' },
                    ] as Array<{ id: SoulLanguage; label: string }>
                  ).map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => onUpdateSoul({ language: lang.id })}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        soul.language === lang.id
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                          : 'border-cyan-500/20 bg-[#061822] text-slate-300 hover:border-cyan-400/40'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Personality Tone</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(['caring', 'friendly', 'focused', 'witty'] as SoulTone[]).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => onUpdateSoul({ tone })}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize transition-colors ${
                        soul.tone === tone
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                          : 'border-cyan-500/20 bg-[#061822] text-slate-300 hover:border-cyan-400/40'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Voice</span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {VOICE_OPTIONS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onUpdateSoul({ voice: v.id })}
                      className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                        soul.voice === v.id
                          ? 'border-emerald-400/60 bg-emerald-500/15'
                          : 'border-cyan-500/20 bg-[#061822] hover:border-cyan-400/40'
                      }`}
                    >
                      <div className="text-xs font-semibold text-white">{v.label}</div>
                      <div className="text-[11px] text-slate-400">{v.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Custom Persona Instructions</span>
                <textarea
                  rows={3}
                  value={soul.customInstructions}
                  onChange={(e) => onUpdateSoul({ customInstructions: e.target.value })}
                  className="w-full rounded-lg border border-cyan-500/25 bg-[#030e15] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
              </label>
            </div>
          )}

          {activePanel === 'settings' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-cyan-500/20 bg-[#061822]/85 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-white">Auto-speak Replies</div>
                    <p className="text-xs text-slate-400">
                      Read chat &amp; research responses aloud using Gemini TTS.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={soul.autoSpeak}
                    onClick={() => onUpdateSoul({ autoSpeak: !soul.autoSpeak })}
                    className={`h-7 w-12 rounded-full p-0.5 transition-colors ${
                      soul.autoSpeak ? 'bg-cyan-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block h-6 w-6 rounded-full bg-white transition-transform ${
                        soul.autoSpeak ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-cyan-500/20 bg-[#061822]/85 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-white">Low Battery Reminders</div>
                    <p className="text-xs text-slate-400">
                      Let Signal Hackers AI gently remind you when battery drops below 30%.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={soul.batteryAlerts}
                    onClick={() => onUpdateSoul({ batteryAlerts: !soul.batteryAlerts })}
                    className={`h-7 w-12 rounded-full p-0.5 transition-colors ${
                      soul.batteryAlerts ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block h-6 w-6 rounded-full bg-white transition-transform ${
                        soul.batteryAlerts ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-cyan-500/15 pt-3 text-xs text-slate-300">
                  <BatteryCharging className="h-4 w-4 text-cyan-300" />
                  {battery.supported && battery.level !== null ? (
                    <span className="font-mono tabular-nums">
                      Current battery: {Math.round(battery.level)}% ·{' '}
                      {battery.charging ? 'Charging' : 'On battery'}
                    </span>
                  ) : (
                    <span>Battery API not exposed by this browser</span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/25 bg-[#061822] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/50 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear Conversation
                </button>
                <button
                  type="button"
                  onClick={onResetAll}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20 transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset All Local Data
                </button>
              </div>
            </div>
          )}

          {activePanel === 'tasks' && (
            <div className="space-y-4">
              <form onSubmit={handleTaskSubmit} className="space-y-2.5 rounded-xl border border-cyan-500/20 bg-[#061822]/85 p-3.5">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add a task (e.g., Desktop version update)"
                  className="w-full rounded-lg border border-cyan-500/20 bg-[#030e15] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newTaskDue}
                      onChange={(e) => setNewTaskDue(e.target.value)}
                      placeholder="Due"
                      className="w-28 rounded-lg border border-cyan-500/20 bg-[#030e15] px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                    />
                    <select
                      value={newTaskPriority}
                      onChange={(e) =>
                        setNewTaskPriority(e.target.value as 'low' | 'normal' | 'high')
                      }
                      className="rounded-lg border border-cyan-500/20 bg-[#030e15] px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                    >
                      <option value="low">Low</option>
                      <option value="normal">Normal</option>
                      <option value="high">High</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={!newTaskTitle.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Task
                  </button>
                </div>
              </form>

              {tasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-cyan-500/20 py-10 text-center text-sm text-slate-400">
                  Nothing saved yet. Add a task above or ask Signal Hackers AI by voice.
                </div>
              ) : (
                <ul className="space-y-2">
                  {tasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-cyan-500/15 bg-[#061822]/80 px-3.5 py-3"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            task.completed
                              ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                              : 'border-cyan-400/50 bg-transparent'
                          }`}
                        >
                          {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`truncate text-sm ${
                              task.completed ? 'text-slate-400 line-through' : 'text-white'
                            }`}
                          >
                            {task.title}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {task.due} · <span className="capitalize">{task.priority}</span>
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        aria-label="Delete task"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activePanel === 'headlines' && (
            <div className="space-y-4">
              <form onSubmit={handleResearchSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={researchInput}
                  onChange={(e) => setResearchInput(e.target.value)}
                  placeholder="Search live headlines (e.g., Latest AI news today)"
                  className="flex-1 rounded-xl border border-emerald-500/25 bg-[#030e15] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!researchInput.trim() || isResearching}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-emerald-300 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  <Search className="h-3.5 w-3.5" />
                  {isResearching ? 'Searching…' : 'Search'}
                </button>
              </form>

              <div className="flex flex-wrap gap-2">
                {QUICK_RESEARCH_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    disabled={isResearching}
                    onClick={() => onRunResearch(topic)}
                    className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50 transition-colors"
                  >
                    {topic}
                  </button>
                ))}
              </div>

              {researchHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-emerald-500/20 py-10 text-center text-sm text-slate-400">
                  No headlines fetched yet. Pick a topic above to run live web research.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {researchHistory.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenResearch(item)}
                      className="block w-full rounded-xl border border-emerald-500/20 bg-[#05181c]/85 p-3.5 text-left hover:border-emerald-400/50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-emerald-300">
                          {item.query}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0">
                          {item.sources.length} sources
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-300">{item.summary}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
