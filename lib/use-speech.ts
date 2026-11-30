"use client";

// Browser speech recognition + synthesis. Keyless; Chrome-leaning,
// with graceful fallbacks.

import { useCallback, useEffect, useRef, useState } from "react";

type RecognitionResult = { transcript: string; confidence: number; error?: string };

export type { RecognitionResult };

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

/** Send a recording to the server STT fallback; null when unavailable. */
export async function transcribeBlob(blob: Blob): Promise<string | null> {
  try {
    const res = await fetch("/api/transcribe", { method: "POST", body: blob });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data.text === "string" && data.text.length > 0 ? data.text : null;
  } catch {
    return null;
  }
}

/**
 * Voice capture that survives broken browser speech recognition:
 * try the browser API first; on a non-permission failure, transcribe the
 * MediaRecorder recording through /api/transcribe (key-gated server STT).
 */
export function useVoiceCapture() {
  const rec = useSpeechRecognition();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data);
      mr.start();
      recorderRef.current = mr;
    } catch {
      recorderRef.current = null; // no recording; browser recognition only
    }
  }, []);

  const stopRecording = useCallback((): Promise<Blob | null> => {
    const mr = recorderRef.current;
    recorderRef.current = null;
    if (!mr || mr.state === "inactive") {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        resolve(blob.size > 0 ? blob : null);
      };
      mr.stop();
    });
  }, []);

  const PERMISSION_ERRORS = ["not-allowed", "service-not-allowed", "audio-capture"];

  /** Resolve a pending listen promise, with the server STT fallback. */
  const resolveCapture = useCallback(
    async (pending: Promise<RecognitionResult | null>): Promise<RecognitionResult> => {
      const r = await pending;
      const failed = !r || r.confidence < 0.5;
      const code = r?.error;
      if (!failed && code === undefined) {
        await stopRecording(); // discard the parallel recording
        return r!;
      }
      if (code && PERMISSION_ERRORS.includes(code)) {
        await stopRecording();
        return r ?? { transcript: "", confidence: 0, error: code };
      }
      // browser recognition failed: try the recorded audio through server STT
      const blob = await stopRecording();
      if (blob) {
        const text = await transcribeBlob(blob);
        if (text) return { transcript: text, confidence: 0.9 };
      }
      return { transcript: "", confidence: 0, error: code ?? (r?.transcript ? "low-confidence" : "no-speech") };
    },
    [stopRecording]
  );

  const capture = useCallback(() => resolveCapture(rec.listen()), [rec, resolveCapture]);

  useEffect(
    () => () => {
      recorderRef.current?.state === "recording" && recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    []
  );

  return { ...rec, capture, resolveCapture, startRecording };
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
