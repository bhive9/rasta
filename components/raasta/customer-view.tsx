"use client";

// Customer screen: see the driver's ping, hold to speak directions.

import { useRef, useState } from "react";
import { useSession } from "./session";
import { useSpeechRecognition } from "@/lib/use-speech";
import { cn } from "@/lib/utils";
import type { Step } from "@/lib/steps";

export default function CustomerView() {
  const s = useSession();
  const { listening, listen, stop, supported } = useSpeechRecognition();
  const [holding, setHolding] = useState(false);
  const [retryMsg, setRetryMsg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [tierNote, setTierNote] = useState<string | null>(null);
  const listenRef = useRef<Promise<{ transcript: string; confidence: number } | null> | null>(null);

  const mapsKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;

  const holdStart = () => {
    setRetryMsg(null);
    setHolding(true);
    listenRef.current = listen(); // recording starts on press
  };

  const holdEnd = async () => {
    if (!holding) return;
    setHolding(false);
    setSending(true);
    stop(); // release ends the recording
    const result = await listenRef.current;
    if (!result || result.confidence < 0.5) {
      setSending(false);
      setRetryMsg("Samajh nahi aaya, dobara bolein 🙏");
      return;
    }
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: result.transcript }),
      });
      const data = await res.json();
      const steps: Step[] = data.steps ?? [];
      if (steps.length === 0) {
        setSending(false);
        setRetryMsg("Steps nahi bane, dobara bolein 🙏");
        return;
      }
      setTierNote(data.tier === "llm" ? null : process.env.OPENAI_API_KEY ? null : "AI key not set — simple parser mode");
      s.setSteps(steps);
      s.setRedescribe(false);
      s.setView("driver");
    } catch {
      setRetryMsg("Network problem — dobara try karo");
    }
    setSending(false);
  };

  const pinUrl = mapsKey && s.ping?.lat && s.ping?.lng
    ? `https://maps.googleapis.com/maps/api/streetview?size=400x200&location=${s.ping.lat},${s.ping.lng}&key=${mapsKey}`
    : null;

  const navigateUrl = s.steps.find((st) => st.landmark)?.landmark;

  if (s.done) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <div className="text-6xl">🤝</div>
        <h1 className="text-3xl font-bold">Session khatam ho gaya</h1>
        <p className="text-white/60">Mil gaya!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 px-4 pb-6">
      {/* driver ping */}
      {s.ping ? (
        <div className="rounded-2xl bg-white p-4 text-black">
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Driver bol raha hai</p>
          <p className="mt-1 text-lg font-semibold leading-snug">“{s.ping.quote}”</p>
          {s.ping.landmark && <p className="mt-1 text-sm text-neutral-600">📍 {s.ping.landmark}</p>}
          <div className="mt-3 overflow-hidden rounded-xl">
            {pinUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pinUrl} alt="Driver location" className="h-32 w-full object-cover" />
            ) : (
              <div className="flex h-32 w-full items-center justify-center bg-neutral-100 text-sm text-neutral-500">
                {mapsKey ? (s.ping.lat ? "Location missing" : "Key not set — Street View off")
                  : "Key not set — map/Street View off"}
              </div>
            )}
          </div>
          {(s.ping.lat && s.ping.lng) && (
            <a
              href={`https://www.google.com/maps?q=${s.ping.lat},${s.ping.lng}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 block rounded-xl bg-black py-3 text-center text-sm font-bold text-white"
            >
              Driver ki location dekho
            </a>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-white/20 bg-white/5 p-6 text-center text-white/60">
          Driver ka ping yaha aayega. Demo me Driver view se mic dabao.
        </div>
      )}

      {s.redescribe && (
        <div className="rounded-xl bg-orange-500/20 px-4 py-3 text-center text-sm font-semibold text-orange-300">
          Driver bol raha hai raasta alag lag raha hai — dobara describe karo
        </div>
      )}

      {/* current steps preview */}
      {s.steps.length > 0 && !s.redescribe && (
        <div className="rounded-2xl border border-white/15 bg-white/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-white/50">Bheje gaye steps</p>
          <ol className="mt-2 space-y-1 text-sm">
            {s.steps.map((st, i) => (
              <li key={i}>{i + 1}. {st.text}{st.landmark ? ` — ${st.landmark}` : ""}</li>
            ))}
          </ol>
          {navigateUrl && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(navigateUrl)}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 block rounded-xl bg-white py-2.5 text-center text-sm font-bold text-black"
            >
              Navigate: {navigateUrl} →
            </a>
          )}
        </div>
      )}

      {/* hold to speak */}
      <div className="mt-auto flex flex-col items-center gap-3">
        {retryMsg && <p className="text-center text-sm font-semibold text-orange-400">{retryMsg}</p>}
        {tierNote && <p className="text-center text-xs text-white/40">{tierNote}</p>}
        {!supported && <p className="text-center text-xs text-white/50">Mic not supported in this browser.</p>}
        <button
          data-testid="hold-to-speak"
          disabled={sending || !supported}
          onMouseDown={holdStart}
          onMouseUp={holdEnd}
          onTouchStart={(e) => { e.preventDefault(); holdStart(); }}
          onTouchEnd={(e) => { e.preventDefault(); holdEnd(); }}
          className={cn(
            "h-40 w-40 select-none rounded-full text-xl font-bold transition-all active:scale-95",
            holding ? "scale-110 bg-accent text-white animate-pulse" : "bg-white text-black",
            (sending || !supported) && "opacity-50"
          )}
        >
          {sending ? "…" : holding ? "sun raha hu…" : "Hold to speak"}
        </button>
        <p className="text-xs text-white/40">Dabaye rakho, chhod do — bas</p>
        <button onClick={() => s.setDone(true)} className="text-sm font-semibold text-white/60 underline underline-offset-4">
          mil gaya — session khatam
        </button>
      </div>
    </div>
  );
}
