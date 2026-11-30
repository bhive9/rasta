"use client";

// Browser speech recognition + synthesis. Keyless; Chrome-leaning,
// with graceful fallbacks.

import { useCallback, useEffect, useRef, useState } from "react";

type RecognitionResult = { transcript: string; confidence: number; error?: string };

export function speechSupported(): boolean {
  return typeof window !== "undefined" && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

/** Continuous=false recognition with confidence and failure reporting. */
export function useSpeechRecognition(lang = "hi-IN") {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const recRef = useRef<any>(null);
  const resolveRef = useRef<((r: RecognitionResult | null) => void) | null>(null);

  // client-only check, computed after mount to keep SSR markup stable
  useEffect(() => setSupported(speechSupported()), []);

  const listen = useCallback((): Promise<RecognitionResult | null> => {
    if (!speechSupported()) return Promise.resolve(null);
    return new Promise((resolve) => {
      const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const rec = new Ctor();
      rec.lang = lang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recRef.current = rec;
      resolveRef.current = resolve;
      rec.onresult = (e: any) => {
        const r = e.results[0][0];
        resolve({ transcript: r.transcript, confidence: r.confidence ?? 0 });
      };
      rec.onerror = (e: any) => {
        resolveRef.current?.({ transcript: "", confidence: 0, error: e?.error ?? "unknown" });
        resolveRef.current = null;
      };
      rec.onend = () => {
        setListening(false);
        resolveRef.current?.(null);
        resolveRef.current = null;
      };
      setListening(true);
      rec.start();
    });
  }, [lang]);

  const stop = useCallback(() => {
    recRef.current?.stop();
    setListening(false);
  }, []);

  useEffect(() => () => recRef.current?.abort(), []);
  return { listening, listen, stop, supported };
}

/** Speak a short step line in English; silent no-op when no voice exists. */
export function speakStep(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-IN";
  u.rate = 0.95;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  window.speechSynthesis?.cancel();
}
