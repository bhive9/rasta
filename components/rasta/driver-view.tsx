"use client";

// Driver screen: ask for help by voice, then follow step cards.
// Voice: tap to record, tap again to send. Transcription is the
// key-gated server STT API; typed landmark is the fallback.

import { useCallback, useEffect, useState } from "react";
import { useSession } from "./session";
import { speakStep, stopSpeaking, useSpeechCapture } from "@/lib/use-speech";
import { cn } from "@/lib/utils";


export default function DriverView() {
  const s = useSession();
  const { recording, start, stop } = useSpeechCapture();
  const [typedLandmark, setTypedLandmark] = useState("");
  const [failedOnce, setFailedOnce] = useState(false);
  const [showTyped, setShowTyped] = useState(false);
  const [locationWeak, setLocationWeak] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  // online/offline for the "Location weak" banner
  useEffect(() => {
    const on = () => setLocationWeak(false);
    const off = () => setLocationWeak(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const phase = s.done
    ? "done"
    : s.arrived
      ? "arrived"
      : s.steps.length > 0
        ? "guiding"
        : s.ping
          ? "waiting"
          : "ask";

  const currentStep = s.steps[s.current];

  // speak each step so the driver does not need to look
  useEffect(() => {
    if (phase === "guiding" && currentStep) {
      speakStep(currentStep.speak || currentStep.text);
    }
    return () => stopSpeaking();
  }, [phase, s.current]);

  const micTap = useCallback(async () => {
    setMicError(null);
    setShowTyped(false);
    if (!recording) {
      const ok = await start();
      if (!ok) setMicError("Mic access is off. Allow the mic, then tap again.");
      return;
    }
    const result = await stop();
    if ("text" in result) {
      // Gemini extracts the landmark from the driver's words
      const pingRes = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: result.text, mode: "ping" }),
      });
      const ping = await pingRes.json().catch(() => ({}));
      if (ping.keyMissing) {
        setMicError("AI key not set: add GOOGLE_API_KEY to .env and restart. Or type the landmark below.");
        setShowTyped(true);
        return;
      }
      const landmark = typeof ping.landmark === "string" && ping.landmark ? ping.landmark : undefined;
      let lat: number | undefined, lng: number | undefined;
      try {
        const pos = await new Promise<GeolocationPosition>((res, rej) =>
          navigator.geolocation.getCurrentPosition(res, rej, { timeout: 4000 })
        );
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } catch {
        // location unavailable, the ping continues without it
      }
      s.setPing({ quote: result.text, landmark, lat, lng });
      s.setView("customer");
      return;
    }
    if (result.error === "key-missing") {
      setMicError("Speech key not set: add ELEVENLABS_API_KEY to .env and restart");
      setShowTyped(true);
    } else if (result.error !== "empty" && failedOnce) {
      setMicError(`Could not hear that (mic error: ${result.error})`);
      setShowTyped(true);
    } else if (result.error !== "empty") {
      setFailedOnce(true);
      setMicError("Say it once more");
    } else {
      setMicError("Could not hear that");
      setShowTyped(true);
    }
  }, [recording, start, stop, s, failedOnce]);

  const reset = () => {
    s.setDone(false);
    s.setArrived(false);
    s.setCurrent(0);
    setFailedOnce(false);
    setMicError(null);
  };

  if (phase === "ask" || phase === "waiting") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        {phase === "waiting" ? (
          <>
            <div className="animate-pulse text-2xl font-semibold">Waiting for your customer</div>
            <p className="text-sm text-white/60">Their steps will appear here</p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold">Lost on the way?</h1>
            <p className="text-white/60">Ask your customer for directions</p>
            <button
              onClick={micTap}
              aria-label="Ask for help"
              className={cn(
                "flex h-36 w-36 items-center justify-center rounded-full text-4xl font-bold transition-transform active:scale-95",
                recording ? "bg-accent animate-pulse text-white" : "bg-white text-black"
              )}
            >
              {recording ? "🛑" : "🎤"}
            </button>
            <p className="text-xs text-white/40">{recording ? "Tap again to send" : "Tap, speak, tap again"}</p>
            {micError && <p className="text-sm text-orange-400">{micError}</p>}
            {showTyped && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  s.setPing({ quote: typedLandmark, landmark: typedLandmark });
                  s.setView("customer");
                }}
                className="w-full"
              >
                <input
                  autoFocus
                  value={typedLandmark}
                  onChange={(e) => setTypedLandmark(e.target.value)}
                  placeholder="Type the landmark, e.g. IDFC Bank"
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-center text-white placeholder:text-white/40"
                />
              </form>
            )}
          </>
        )}
      </div>
    );
  }

  if (phase === "done") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-3xl font-bold">Session ended</h1>
        <p className="text-white/60">Delivered. Safe ride!</p>
      </div>
    );
  }

  if (phase === "guiding") {
    return (
      <div className="flex flex-1 flex-col">
        {locationWeak && (
          <div className="bg-orange-500/90 px-4 py-2 text-center text-sm font-semibold text-black">
            Location weak. Showing your last steps.
          </div>
        )}
        <button
          onClick={() => {
            if (!currentStep) return;
            if (s.current + 1 < s.steps.length) s.setCurrent(s.current + 1);
            else s.setArrived(true);
          }}
          className="relative flex flex-1 flex-col items-center justify-center gap-8 px-6 text-center"
        >
          <span className={cn("text-8xl", currentStep?.action === "stop" && "text-red-400")}>
            {currentStep?.action === "left" ? "⬅️" : currentStep?.action === "right" ? "➡️" : currentStep?.action === "uturn" ? "🔁" : currentStep?.action === "stop" ? "🛑" : "⬆️"}
          </span>
          <span className="text-5xl font-extrabold leading-tight">{currentStep?.text}</span>
          {currentStep?.landmark && <span className="text-lg text-white/70">Landmark: {currentStep.landmark}</span>}
          {s.steps[s.current + 1] && (
            <span className="text-xl text-white/30">Next: {s.steps[s.current + 1].text}</span>
          )}
          <span className="absolute bottom-10 text-sm text-white/40">Tap for the next step</span>
        </button>
      </div>
    );
  }

  // arrived
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-4xl font-bold">Reached?</h1>
      <div className="flex w-full max-w-xs flex-col gap-3">
        <button
          onClick={() => {
            reset();
            s.setDone(true);
          }}
          className="rounded-2xl bg-white py-5 text-xl font-bold text-black active:scale-[0.98]"
        >
          Yes, reached
        </button>
        <button
          onClick={() => {
            reset();
            s.setSteps([]);
            s.setRedescribe(true);
            s.setView("customer");
          }}
          className="rounded-2xl border border-white/20 py-5 text-xl font-bold text-white active:scale-[0.98]"
        >
          Not yet
        </button>
      </div>
    </div>
  );
}


