"use client";

// Driver screen: ask for help by voice, then follow step cards.
// Flow phase derives from session state so the demo toggle keeps it.

import { useCallback, useEffect, useState } from "react";
import { useSession } from "./session";
import { speakHindi, stopSpeaking, useSpeechRecognition } from "@/lib/use-speech";
import { cn } from "@/lib/utils";
import { extractLandmarkPing } from "@/lib/steps";

export default function DriverView() {
  const s = useSession();
  const { listening, listen, supported } = useSpeechRecognition();
  const [typedLandmark, setTypedLandmark] = useState("");
  const [failedOnce, setFailedOnce] = useState(false);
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

  // announce each step in Hindi
  useEffect(() => {
    if (phase === "guiding" && currentStep) {
      const spoken = currentStep.text
        .replace(/SEEDHA/i, "seedha")
        .replace(/RUKO/i, "ruk jao")
        .replace(/U-TURN/i, "ulta mud jao")
        .replace(/RIGHT/i, "right")
        .replace(/LEFT/i, "left");
      speakHindi(spoken);
    }
    return () => stopSpeaking();
  }, [phase, s.current]);

  const askForHelp = useCallback(async () => {
    setMicError(null);
    const result = await listen();
    if (!result || result.confidence < 0.5) {
      if (failedOnce) {
        setMicError("Voice samajh nahi aaya — landmark type kar do");
      } else {
        setFailedOnce(true);
        setMicError("Ek baar aur bolo");
      }
      return;
    }
    const landmark = extractLandmarkPing(result.transcript);
    let lat: number | undefined, lng: number | undefined;
    try {
      const pos = await new Promise<GeolocationPosition>((res, rej) =>
        navigator.geolocation.getCurrentPosition(res, rej, { timeout: 4000 })
      );
      lat = pos.coords.latitude;
      lng = pos.coords.longitude;
    } catch {
      // location unavailable — ping continues without it
    }
    s.setPing({ quote: result.transcript, landmark, lat, lng });
    s.setView("customer");
  }, [listen, s, failedOnce]);

  const advance = () => {
    if (!currentStep) return;
    if (s.current + 1 < s.steps.length) s.setCurrent(s.current + 1);
    else s.setArrived(true);
  };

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
            <div className="animate-pulse text-2xl font-semibold">Customer message aa raha hai…</div>
            <p className="text-sm text-white/60">Ruko, steps aayenge yahin.</p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold">Raasta bhatak gaya?</h1>
            <p className="text-white/60">Customer se awaaz me raasta pucho</p>
            <button
              onClick={askForHelp}
              disabled={listening}
              aria-label="Ask for help"
              className={cn(
                "flex h-36 w-36 items-center justify-center rounded-full text-4xl font-bold transition-transform active:scale-95",
                listening ? "bg-accent animate-pulse text-white" : "bg-white text-black"
              )}
            >
              {listening ? "…" : "🎤"}
            </button>
            {micError && <p className="text-sm text-orange-400">{micError}</p>}
            {micError?.includes("type") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  s.setPing({ quote: typedLandmark, landmark: typedLandmark });
                  s.setView("customer");
                }}
                className="w-full"
              >
                <input
                  value={typedLandmark}
                  onChange={(e) => setTypedLandmark(e.target.value)}
                  placeholder="Landmark type karo, e.g. IDFC Bank"
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-center text-white placeholder:text-white/40"
                />
              </form>
            )}
            {!supported && <p className="text-xs text-white/50">Mic not supported in this browser — type your landmark.</p>}
          </>
        )}
      </div>
    );
  }

  if (phase === "done") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="text-6xl">🤝</div>
        <h1 className="text-3xl font-bold">Session khatam ho gaya</h1>
        <p className="text-white/60">Mil gaya. Safe ride!</p>
      </div>
    );
  }

  if (phase === "guiding") {
    return (
      <div className="flex flex-1 flex-col">
        {locationWeak && (
          <div className="bg-orange-500/90 px-4 py-2 text-center text-sm font-semibold text-black">
            Location weak — last steps dikh rahe hai
          </div>
        )}
        <button onClick={advance} className="relative flex flex-1 flex-col items-center justify-center gap-8 px-6 text-center">
          <span className={cn("text-8xl", currentStep?.action === "stop" && "text-red-400")}>
            {currentStep?.action === "left" ? "⬅️" : currentStep?.action === "right" ? "➡️" : currentStep?.action === "uturn" ? "🔁" : currentStep?.action === "stop" ? "🛑" : "⬆️"}
          </span>
          <span className="text-5xl font-extrabold leading-tight">{currentStep?.text}</span>
          {currentStep?.landmark && <span className="text-lg text-white/70">📍 {currentStep.landmark}</span>}
          {s.steps[s.current + 1] && (
            <span className="text-xl text-white/30">next: {s.steps[s.current + 1].text}</span>
          )}
          <span className="absolute bottom-10 text-sm text-white/40">tap = agla step</span>
        </button>
      </div>
    );
  }

  // arrived
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-4xl font-bold">Pahunch gaye?</h1>
      <div className="flex w-full max-w-xs flex-col gap-3">
        <button
          onClick={() => {
            reset();
            s.setDone(true);
          }}
          className="rounded-2xl bg-white py-5 text-xl font-bold text-black active:scale-[0.98]"
        >
          Haan, mil gaya ✅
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
          Nahi ❌
        </button>
      </div>
    </div>
  );
}
