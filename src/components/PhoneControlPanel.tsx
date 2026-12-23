import { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Play,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import type { PhoneActionRecord, TimerItem } from '../types';

interface PhoneControlPanelProps {
  open: boolean;
  onClose: () => void;
  timers: TimerItem[];
  nowMs: number;
  onStartQuickTimer: (label: string, seconds: number) => void;
  onDeleteTimer: (id: string) => void;
  actionHistory: PhoneActionRecord[];
  onClearActions: () => void;
  onRunQuickCommand: (prompt: string) => void;
}

const KOTLIN_ACCESSIBILITY_SNIPPET = `package com.archerai.control

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent

class ArcherAccessibilityService : AccessibilityService() {

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Observe screen text / active window when needed
    }

    override fun onInterrupt() {}

    fun executeAction(command: String, target: String = "", body: String = "") {
        when (command) {
            "open_settings" -> launch(Intent(Settings.ACTION_SETTINGS))
            "open_wifi" -> launch(Intent(Settings.ACTION_WIFI_SETTINGS))
            "open_bluetooth" -> launch(Intent(Settings.ACTION_BLUETOOTH_SETTINGS))
            "open_instagram" -> launchPackage("com.instagram.android")
            "open_facebook" -> launchPackage("com.facebook.katana")
            "open_youtube" -> launchPackage("com.google.android.youtube")
            "open_whatsapp" -> launchPackage("com.whatsapp")
            "call" -> launch(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$target")))
            "sms" -> {
                val intent = Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$target"))
                intent.putExtra("sms_body", body)
                launch(intent)
            }
            "home" -> performGlobalAction(GLOBAL_ACTION_HOME)
            "back" -> performGlobalAction(GLOBAL_ACTION_BACK)
            "recents" -> performGlobalAction(GLOBAL_ACTION_RECENTS)
            "notifications" -> performGlobalAction(GLOBAL_ACTION_NOTIFICATIONS)
        }
    }

    private fun launch(intent: Intent) {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        startActivity(intent)
    }

    private fun launchPackage(pkg: String) {
        val intent = packageManager.getLaunchIntentForPackage(pkg) ?: return
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        startActivity(intent)
    }
}`;

const MANIFEST_XML_SNIPPET = `<!-- AndroidManifest.xml permissions & Accessibility Service -->
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.QUERY_ALL_PACKAGES" />

<service
    android:name=".ArcherAccessibilityService"
    android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE"
    android:exported="true">
    <intent-filter>
        <action android:name="android.accessibilityservice.AccessibilityService" />
    </intent-filter>
    <meta-data
        android:name="android.accessibilityservice"
        android:resource="@xml/archer_accessibility_config" />
</service>`;

function formatRemaining(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PhoneControlPanel({
  open,
  onClose,
  timers,
  nowMs,
  onStartQuickTimer,
  onDeleteTimer,
  actionHistory,
  onClearActions,
  onRunQuickCommand,
}: PhoneControlPanelProps) {
  const [tab, setTab] = useState<'actions' | 'timers' | 'android'>('actions');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const copySnippet = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const quickCommands = [
    { label: 'Call Example', icon: <Phone className="h-3.5 w-3.5" />, prompt: 'Call 01700000000' },
    { label: 'WhatsApp', icon: <MessageCircle className="h-3.5 w-3.5" />, prompt: 'WhatsApp e message pathao: Ami ekhon free achi' },
    { label: 'SMS Draft', icon: <MessageCircle className="h-3.5 w-3.5" />, prompt: 'SMS likho: Ajke rate kotha hobe' },
    { label: 'Email Draft', icon: <Mail className="h-3.5 w-3.5" />, prompt: 'Email draft koro subject Project Update' },
    { label: 'Open Maps', icon: <MapPin className="h-3.5 w-3.5" />, prompt: 'Dhaka er map open koro' },
    { label: '2m Timer', icon: <Clock className="h-3.5 w-3.5" />, prompt: '2 minute er timer set koro' },
  ];

  const iconForKind = (kind: PhoneActionRecord['kind']) => {
    switch (kind) {
      case 'call':
        return <Phone className="h-4 w-4 text-emerald-300" />;
      case 'sms':
      case 'whatsapp':
        return <MessageCircle className="h-4 w-4 text-cyan-300" />;
      case 'email':
        return <Mail className="h-4 w-4 text-amber-300" />;
      case 'maps':
        return <MapPin className="h-4 w-4 text-rose-300" />;
      case 'timer':
        return <Clock className="h-4 w-4 text-amber-300" />;
      case 'clipboard':
        return <Copy className="h-4 w-4 text-slate-300" />;
      default:
        return <Smartphone className="h-4 w-4 text-cyan-300" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#02080c]/75 backdrop-blur-sm md:items-center md:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-cyan-500/30 bg-[#041118]/98 shadow-2xl md:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Phone Control Hub"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-cyan-500/20 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-[#06221c]">
              <Smartphone className="h-4 w-4 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-white">Phone Control Hub</h2>
              <p className="truncate text-xs text-slate-400">
                Voice deep-links, live timers &amp; Android A–Z setup
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Phone Control Hub"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/20 text-slate-300 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="grid grid-cols-3 gap-1 border-b border-cyan-500/15 bg-[#030d13] p-2">
          {(
            [
              { id: 'actions', label: 'Phone Actions' },
              { id: 'timers', label: `Timers (${timers.filter((t) => !t.completed).length})` },
              { id: 'android', label: 'Android APK Setup' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-cyan-500/25 text-cyan-100 ring-1 ring-cyan-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="archer-scroll flex-1 overflow-y-auto px-5 py-4">
          {tab === 'actions' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-100">
                <strong>Browser mode:</strong> Voice commands directly trigger Calls, SMS, WhatsApp,
                Email, Maps, Timers, Clipboard, and Android app deep links. For full background OS
                control (tapping inside Settings/Instagram/WiFi automatically), check the{' '}
                <button
                  type="button"
                  onClick={() => setTab('android')}
                  className="font-semibold underline hover:text-white"
                >
                  Android APK Setup
                </button>{' '}
                tab.
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-slate-300">Try a quick voice command</div>
                <div className="flex flex-wrap gap-2">
                  {quickCommands.map((qc) => (
                    <button
                      key={qc.label}
                      type="button"
                      onClick={() => {
                        onClose();
                        onRunQuickCommand(qc.prompt);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/25 bg-[#061a26] px-3 py-1.5 text-xs text-cyan-100 hover:border-cyan-400/60 transition-colors"
                    >
                      {qc.icon}
                      {qc.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="text-xs font-medium text-slate-300">Recent Phone Actions</div>
                {actionHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearActions}
                    className="text-xs text-slate-400 hover:text-rose-300"
                  >
                    Clear log
                  </button>
                )}
              </div>

              {actionHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-cyan-500/20 py-10 text-center text-sm text-slate-400">
                  No phone actions yet. Say &ldquo;Call…&rdquo;, &ldquo;WhatsApp…&rdquo;, &ldquo;Open Maps…&rdquo;, or &ldquo;Set 5 min timer&rdquo;.
                </div>
              ) : (
                <ul className="space-y-2">
                  {actionHistory.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-cyan-500/20 bg-[#061822]/85 px-3.5 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/20 bg-[#031018]">
                          {iconForKind(item.kind)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-white">{item.title}</div>
                          <div className="truncate text-xs text-slate-400">{item.detail}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.href && (
                          <a
                            href={item.href}
                            target={item.href.startsWith('http') ? '_blank' : undefined}
                            rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                            className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
                          >
                            Launch
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === 'timers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { label: '1 min', sec: 60 },
                  { label: '5 min', sec: 300 },
                  { label: '10 min', sec: 600 },
                  { label: '25 min Focus', sec: 1500 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onStartQuickTimer(preset.label, preset.sec)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors"
                  >
                    <Play className="h-3 w-3" />
                    {preset.label}
                  </button>
                ))}
              </div>

              {timers.length === 0 ? (
                <div className="rounded-xl border border-dashed border-cyan-500/20 py-10 text-center text-sm text-slate-400">
                  No timers running. Tap a preset or ask Signal Hackers AI by voice.
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {timers.map((t) => {
                    const remaining = t.endsAt - nowMs;
                    const done = t.completed || remaining <= 0;
                    return (
                      <li
                        key={t.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-cyan-500/20 bg-[#061822]/85 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-white">{t.label}</div>
                          <div
                            className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${
                              done ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {done ? 'Time up!' : formatRemaining(remaining)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteTimer(t.id)}
                          aria-label="Remove timer"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {tab === 'android' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-xs leading-relaxed text-emerald-100">
                <p className="font-semibold text-white">
                  How full A-to-Z Android phone control works (like the video)
                </p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-slate-200">
                  <li>Wrap this Signal Hackers AI web app inside a native Android Kotlin WebView/App in Android Studio.</li>
                  <li>Add the <code className="text-emerald-300">ArcherAccessibilityService</code> below so Signal Hackers AI can launch any app, toggle Settings pages, press Home/Back, and perform taps.</li>
                  <li>Enable <strong>Accessibility Permission</strong> &amp; <strong>Draw over other apps</strong> once in your Android Settings.</li>
                  <li>Connect Gemini Live tool calls from the WebSocket directly to <code className="text-emerald-300">executeAction()</code>.</li>
                </ol>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-200">
                    ArcherAccessibilityService.kt
                  </span>
                  <button
                    type="button"
                    onClick={() => copySnippet('kt', KOTLIN_ACCESSIBILITY_SNIPPET)}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/25 px-2.5 py-1 text-xs text-cyan-200 hover:bg-cyan-500/15"
                  >
                    {copiedId === 'kt' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedId === 'kt' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="archer-scroll max-h-60 overflow-auto rounded-xl border border-cyan-500/20 bg-[#020a0f] p-3.5 font-mono text-[11px] leading-relaxed text-cyan-100">
                  {KOTLIN_ACCESSIBILITY_SNIPPET}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-200">AndroidManifest.xml</span>
                  <button
                    type="button"
                    onClick={() => copySnippet('xml', MANIFEST_XML_SNIPPET)}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/25 px-2.5 py-1 text-xs text-cyan-200 hover:bg-cyan-500/15"
                  >
                    {copiedId === 'xml' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedId === 'xml' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="archer-scroll max-h-48 overflow-auto rounded-xl border border-cyan-500/20 bg-[#020a0f] p-3.5 font-mono text-[11px] leading-relaxed text-slate-200">
                  {MANIFEST_XML_SNIPPET}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
