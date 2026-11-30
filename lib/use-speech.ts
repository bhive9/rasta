"use client";

// Speech capture: records the mic with MediaRecorder and transcribes
// through /api/transcribe (ElevenLabs Scribe, key-gated). One path,
// no browser speech recognition.

import { useCallback, useEffect, useRef, useState } from "react";

export type CaptureResult =
  | { text: string }
  | { error: "key-missing" | "service-failed" | "empty" | "network" };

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

export function useSpeechCapture() {
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  /** Start recording; false when the mic is off or missing. */
  const start = useCallback(async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data);
      mr.start();
      recorderRef.current = mr;
      setRecording(true);
      return true;
    } catch {
      return false;
    }
  }, []);

  /** Stop recording and transcribe through the server STT API. */
  const stop = useCallback(async (): Promise<CaptureResult> => {
    setRecording(false);
    const mr = recorderRef.current;
    recorderRef.current = null;
    const blob = await new Promise<Blob | null>((resolve) => {
      if (!mr || mr.state === "inactive") {
        resolve(null);
        return;
      }
      mr.onstop = () => {
        const b = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
        resolve(b.size > 0 ? b : null);
      };
      mr.stop();
    });
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (!blob) return { error: "empty" };
    try {
      const res = await fetch("/api/transcribe", { method: "POST", body: blob });
      if (res.status === 501) return { error: "key-missing" };
      if (!res.ok) return { error: "service-failed" };
      const data = await res.json();
      return typeof data.text === "string" && data.text.trim().length > 0
        ? { text: data.text }
        : { error: "empty" };
    } catch {
      return { error: "network" };
    }
  }, []);

  useEffect(
    () => () => {
      recorderRef.current?.state === "recording" && recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    []
  );

  return { recording, start, stop };
}
