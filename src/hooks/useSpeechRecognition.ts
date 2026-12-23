import { useCallback, useEffect, useRef, useState } from 'react';
import type { SoulLanguage } from '../types';

interface SpeechRecognitionResultLike {
  0: { transcript: string };
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
  resultIndex: number;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function useSpeechRecognition(options: {
  language: SoulLanguage;
  onTranscript: (text: string, isFinal: boolean) => void;
  onNotice?: (msg: string) => void;
}) {
  const [supported] = useState<boolean>(() => Boolean(getSpeechCtor()));
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onTranscriptRef = useRef(options.onTranscript);
  const onNoticeRef = useRef(options.onNotice);

  useEffect(() => {
    onTranscriptRef.current = options.onTranscript;
  }, [options.onTranscript]);
  useEffect(() => {
    onNoticeRef.current = options.onNotice;
  }, [options.onNotice]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      onNoticeRef.current?.(
        'Voice recognition is not supported in this browser. Try Chrome, Edge, or Android Chrome.'
      );
      return;
    }

    stopListening();
    const rec = new Ctor();
    rec.lang = options.language === 'bengali' ? 'bn-BD' : 'en-US';
    rec.continuous = false;
    rec.interimResults = true;

    rec.onresult = (event) => {
      let interim = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript || '';
        if (res.isFinal) {
          finalText += transcript;
        } else {
          interim += transcript;
        }
      }
      if (finalText.trim()) {
        onTranscriptRef.current(finalText.trim(), true);
      } else if (interim.trim()) {
        onTranscriptRef.current(interim.trim(), false);
      }
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed') {
        onNoticeRef.current?.('Microphone permission was denied for voice commands.');
      } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        onNoticeRef.current?.('Voice recognition could not capture audio.');
      }
      setIsListening(false);
    };

    rec.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };

    try {
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  }, [options.language, stopListening]);

  const toggleListening = useCallback(() => {
    if (isListening) stopListening();
    else startListening();
  }, [isListening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    supported,
    isListening,
    startListening,
    stopListening,
    toggleListening,
  };
}
