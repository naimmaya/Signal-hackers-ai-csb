import { useCallback, useEffect, useRef, useState } from 'react';
import {
  apiUrl,
  buildWsUrl,
  isStaticFrontendOnly,
  markBackendUnavailable,
  readJsonSafe,
} from '../config/api';
import type {
  AssistantStatus,
  BatteryInfo,
  ClientToolAction,
  MemoryItem,
  SoulConfig,
  TaskItem,
} from '../types';

function float32ToBase64Pcm16(input: Float32Array): string {
  const buffer = new ArrayBuffer(input.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < input.length; i++) {
    const sample = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const length = bytes.length / 2;
  const output = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    output[i] = view.getInt16(i * 2, true) / 32768;
  }
  return output;
}

interface UseArcherLiveOptions {
  soul: SoulConfig;
  battery: BatteryInfo;
  memories: MemoryItem[];
  tasks: TaskItem[];
  onUserTranscript: (text: string, isFinal?: boolean) => void;
  onAssistantTranscript: (text: string, isFinal?: boolean) => void;
  onAction: (action: ClientToolAction) => void;
  onError: (msg: string) => void;
  onNotice?: (msg: string) => void;
}

export function useArcherLive({
  soul,
  battery,
  memories,
  tasks,
  onUserTranscript,
  onAssistantTranscript,
  onAction,
  onError,
  onNotice,
}: UseArcherLiveOptions) {
  const [status, setStatus] = useState<AssistantStatus>('idle');
  const [isLive, setIsLive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const audioLevelRef = useRef(0);
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextPlayTimeRef = useRef(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const isMutedRef = useRef(false);
  const inputBufferTextRef = useRef('');
  const outputBufferTextRef = useRef('');

  const soulRef = useRef(soul);
  const batteryRef = useRef(battery);
  const memoriesRef = useRef(memories);
  const tasksRef = useRef(tasks);
  const onActionRef = useRef(onAction);
  const onUserTranscriptRef = useRef(onUserTranscript);
  const onAssistantTranscriptRef = useRef(onAssistantTranscript);
  const onErrorRef = useRef(onError);
  const onNoticeRef = useRef(onNotice);
  const synthTimerRef = useRef<number | null>(null);

  useEffect(() => {
    soulRef.current = soul;
  }, [soul]);
  useEffect(() => {
    batteryRef.current = battery;
  }, [battery]);
  useEffect(() => {
    memoriesRef.current = memories;
  }, [memories]);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);
  useEffect(() => {
    onActionRef.current = onAction;
  }, [onAction]);
  useEffect(() => {
    onUserTranscriptRef.current = onUserTranscript;
  }, [onUserTranscript]);
  useEffect(() => {
    onAssistantTranscriptRef.current = onAssistantTranscript;
  }, [onAssistantTranscript]);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);
  useEffect(() => {
    onNoticeRef.current = onNotice;
  }, [onNotice]);

  const stopOutputAudio = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextPlayTimeRef.current = outputCtxRef.current.currentTime;
    }
    if (ttsAudioRef.current) {
      ttsAudioRef.current.pause();
      ttsAudioRef.current = null;
    }
    if (synthTimerRef.current) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, []);

  const stopLive = useCallback(() => {
    stopOutputAudio();

    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'stop' }));
        }
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    audioLevelRef.current = 0;
    inputBufferTextRef.current = '';
    outputBufferTextRef.current = '';
    setIsLive(false);
    setStatus('idle');
  }, [stopOutputAudio]);

  const schedulePcmChunk = useCallback((base64: string) => {
    if (!outputCtxRef.current) {
      outputCtxRef.current = new AudioContext({ sampleRate: 24000 });
      nextPlayTimeRef.current = outputCtxRef.current.currentTime;
    }
    const ctx = outputCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const pcm = base64Pcm16ToFloat32(base64);
    if (pcm.length === 0) return;

    let sumSq = 0;
    for (let i = 0; i < pcm.length; i += 4) {
      sumSq += pcm[i] * pcm[i];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, pcm.length / 4));
    audioLevelRef.current = Math.min(1, rms * 4.5);

    const audioBuffer = ctx.createBuffer(1, pcm.length, 24000);
    audioBuffer.getChannelData(0).set(pcm);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.02, nextPlayTimeRef.current);
    source.start(startAt);
    nextPlayTimeRef.current = startAt + audioBuffer.duration;
    activeSourcesRef.current.push(source);
    setStatus('speaking');

    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
      if (activeSourcesRef.current.length === 0) {
        audioLevelRef.current = 0;
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          setStatus('listening');
        }
      }
    };
  }, []);

  const startLive = useCallback(async () => {
    if (wsRef.current) {
      stopLive();
      return;
    }

    if (isStaticFrontendOnly()) {
      const notify = onNoticeRef.current ?? onErrorRef.current;
      notify(
        'Live voice is unavailable in standalone mode. Use the prompt bar, Phone Control Hub, Tasks, Memory, Timers, or Camera.'
      );
      setStatus('idle');
      return;
    }

    stopOutputAudio();
    setStatus('connecting');

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = micStream;

      const ws = new WebSocket(buildWsUrl('/api/live'));
      wsRef.current = ws;

      const outputCtx = new AudioContext({ sampleRate: 24000 });
      outputCtxRef.current = outputCtx;
      nextPlayTimeRef.current = outputCtx.currentTime;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            soul: soulRef.current,
            battery: batteryRef.current,
            memories: memoriesRef.current,
            tasks: tasksRef.current,
            localTime: new Date().toLocaleString(),
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            data?: string;
            text?: string;
            message?: string;
            action?: ClientToolAction;
          };

          if (msg.type === 'ready') {
            setIsLive(true);
            setStatus('listening');

            // Start streaming 16kHz PCM audio from mic
            const inputCtx = new AudioContext({ sampleRate: 16000 });
            inputCtxRef.current = inputCtx;
            const source = inputCtx.createMediaStreamSource(micStream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
              if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
              if (isMutedRef.current) return;

              const samples = e.inputBuffer.getChannelData(0);
              let sumSq = 0;
              for (let i = 0; i < samples.length; i += 4) {
                sumSq += samples[i] * samples[i];
              }
              const rms = Math.sqrt(sumSq / Math.max(1, samples.length / 4));
              if (activeSourcesRef.current.length === 0) {
                audioLevelRef.current = Math.min(1, rms * 5.2);
              }

              const base64 = float32ToBase64Pcm16(samples);
              wsRef.current.send(JSON.stringify({ type: 'audio', audio: base64 }));
            };

            source.connect(processor);
            processor.connect(inputCtx.destination);
          } else if (msg.type === 'audio' && msg.data) {
            schedulePcmChunk(msg.data);
          } else if (msg.type === 'input_transcript' && msg.text) {
            inputBufferTextRef.current += msg.text;
            onUserTranscriptRef.current(inputBufferTextRef.current.trim(), false);
          } else if (msg.type === 'output_transcript' && msg.text) {
            outputBufferTextRef.current += msg.text;
            onAssistantTranscriptRef.current(outputBufferTextRef.current.trim(), false);
          } else if (msg.type === 'turn_complete') {
            if (inputBufferTextRef.current.trim()) {
              onUserTranscriptRef.current(inputBufferTextRef.current.trim(), true);
              inputBufferTextRef.current = '';
            }
            if (outputBufferTextRef.current.trim()) {
              onAssistantTranscriptRef.current(outputBufferTextRef.current.trim(), true);
              outputBufferTextRef.current = '';
            }
          } else if (msg.type === 'interrupted') {
            stopOutputAudio();
            outputBufferTextRef.current = '';
            setStatus('listening');
          } else if (msg.type === 'action' && msg.action) {
            onActionRef.current(msg.action);
          } else if (msg.type === 'error') {
            onErrorRef.current(msg.message || 'Voice session error.');
            stopLive();
          } else if (msg.type === 'closed') {
            stopLive();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        onErrorRef.current('Could not connect to Live voice stream. You can still chat or use TTS.');
        stopLive();
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          stopLive();
        }
      };
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Please allow mic access or use text chat.'
          : err instanceof Error
          ? err.message
          : 'Unable to start voice session.';
      onErrorRef.current(msg);
      stopLive();
    }
  }, [schedulePcmChunk, stopLive, stopOutputAudio]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;
      return next;
    });
  }, []);

  const sendVideoFrame = useCallback((base64Jpeg: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'video', video: base64Jpeg }));
    }
  }, []);

  const speakWithBrowserFallback = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      audioLevelRef.current = 0;
      setStatus(wsRef.current?.readyState === WebSocket.OPEN ? 'listening' : 'idle');
      return;
    }
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = soulRef.current.language === 'bengali' ? 'bn-BD' : 'en-US';
      utterance.onstart = () => {
        if (synthTimerRef.current) window.clearInterval(synthTimerRef.current);
        synthTimerRef.current = window.setInterval(() => {
          audioLevelRef.current = 0.25 + Math.random() * 0.4;
        }, 110);
      };
      const done = () => {
        if (synthTimerRef.current) {
          window.clearInterval(synthTimerRef.current);
          synthTimerRef.current = null;
        }
        audioLevelRef.current = 0;
        setStatus(wsRef.current?.readyState === WebSocket.OPEN ? 'listening' : 'idle');
      };
      utterance.onend = done;
      utterance.onerror = done;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    } catch {
      audioLevelRef.current = 0;
      setStatus(wsRef.current?.readyState === WebSocket.OPEN ? 'listening' : 'idle');
    }
  }, []);

  const speakWithTts = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      stopOutputAudio();
      setStatus('speaking');

      try {
        if (isStaticFrontendOnly()) {
          speakWithBrowserFallback(text);
          return;
        }
        const res = await fetch(apiUrl('/api/tts'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voice: soulRef.current.voice,
            language: soulRef.current.language,
          }),
        });
        const parsed = await readJsonSafe<{ audio?: string; mimeType?: string; error?: string }>(res);
        const data = parsed.data;
        if (parsed.unavailable || !res.ok || !data?.audio) {
          speakWithBrowserFallback(text);
          return;
        }

        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audio}`);
        ttsAudioRef.current = audio;

        let pulseTimer = 0;
        audio.onplay = () => {
          pulseTimer = window.setInterval(() => {
            audioLevelRef.current = 0.35 + Math.random() * 0.45;
          }, 95);
        };
        const cleanup = () => {
          if (pulseTimer) window.clearInterval(pulseTimer);
          audioLevelRef.current = 0;
          ttsAudioRef.current = null;
          setStatus(wsRef.current?.readyState === WebSocket.OPEN ? 'listening' : 'idle');
        };
        audio.onended = cleanup;
        audio.onerror = cleanup;
        await audio.play();
      } catch {
        markBackendUnavailable();
        speakWithBrowserFallback(text);
      }
    },
    [speakWithBrowserFallback, stopOutputAudio]
  );

  useEffect(() => {
    return () => {
      stopLive();
    };
  }, [stopLive]);

  return {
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
  };
}
