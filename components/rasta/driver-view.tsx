"use client";

// Driver screen: ask for help by voice, then follow step cards.
// Voice: tap to record, tap again to send. Transcription is the
// key-gated server STT API; typed landmark is the fallback.

import { useCallback, useEffect, useState } from "react";
import { useSession } from "./session";
import { speakStep, stopSpeaking, useSpeechCapture } from "@/lib/use-speech";
import { ArrowUp, Check, CornerDownLeft, CornerDownRight, MapPin, Mic, MoveUp, Octagon, Square, Undo2 } from "lucide-react";


export default function DriverView() {
  const s = useSession();
  const { recording, start, stop } = useSpeechCapture();
  const [typedLandmark, setTypedLandmark] = useState("");
  const [failedOnce, setFailedOnce] = useState(false);
  const [showTyped, setShowTyped] = useState(false);
  const [locationWeak, setLocationWeak] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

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
    setSending(true);
    try {
    const result = await stop();
    if ("text" in result) {
      // Gemini extracts the landmark from the driver's words
      const pingRes = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: result.text, mode: "ping" }),
      });
      const ping = await pingRes.json().catch(() => ({}));
      if (ping.keyMissing) {
        setMicError("AI key not set: add GEMINI_API_KEY to .env and restart. Or type the landmark below.");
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
      setMicError("Speech key not set: add ELEVEN_LABS_API_KEY to .env and restart");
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
    } catch {
      setMicError("Could not send your landmark. Check your connection and try again.");
      setShowTyped(true);
    } finally {
      setSending(false);
    }
  }, [recording, start, stop, s, failedOnce]);

  const reset = () => {
    s.setDone(false);
    s.setArrived(false);
    s.setCurrent(0);
    setFailedOnce(false);
    setMicError(null);
  };

  const TurnIcon = currentStep?.action === "left" ? CornerDownLeft
    : currentStep?.action === "right" ? CornerDownRight
      : currentStep?.action === "uturn" ? Undo2
        : currentStep?.action === "stop" ? Octagon : ArrowUp;

  if (phase === "ask" || phase === "waiting") {
    return (
      <section className="driver-intro screen-padding">
        <div className="intro-copy">
          <p className="eyebrow">Customer directions</p>
          <h1>{phase === "waiting" ? "Waiting for directions" : "Find the last few turns"}</h1>
          <p className="secondary-copy">{phase === "waiting"
            ? "Directions will appear here."
            : "Tell them what’s nearby."}</p>
        </div>
        {phase === "waiting" ? (
          <div className="waiting-message" role="status">
            <MapPin aria-hidden="true" />
            <div><span>Landmark sent</span><p>{s.ping?.landmark || s.ping?.quote}</p></div>
          </div>
        ) : (
          <div className="voice-area">
            <p className="voice-prompt">{recording ? "Listening…" : "What can you see?"}</p>
            <button onClick={micTap} aria-label="Ask for help" aria-pressed={recording}
              aria-describedby="driver-mic-hint" disabled={sending}
              className={`voice-button ${recording ? "is-recording" : ""}`}>
              {recording ? <Square aria-hidden="true" /> : <Mic aria-hidden="true" />}
            </button>
            <div className="voice-caption" role="status">
              <span>{sending ? "Sending…" : recording ? "Tap to send" : "Tap to speak"}</span>
              <p id="driver-mic-hint">{recording ? "A shop, building or landmark" : "For example, “IDFC Bank”"}</p>
            </div>
            {micError && <p role="alert" className="notice">{micError}</p>}
            {showTyped && (
              <form className="landmark-form" onSubmit={(event) => {
                event.preventDefault();
                const landmark = typedLandmark.trim();
                if (!landmark) return;
                s.setPing({ quote: landmark, landmark });
                s.setView("customer");
              }}>
                <label htmlFor="landmark">Nearby landmark</label>
                <input id="landmark" autoFocus required value={typedLandmark}
                  onChange={(event) => setTypedLandmark(event.target.value)}
                  placeholder="Type the landmark, e.g. IDFC Bank" />
                <button className="primary-button" type="submit" disabled={!typedLandmark.trim()}>Send landmark</button>
              </form>
            )}
          </div>
        )}
        <p className="safety-note">Stop somewhere safe first</p>
      </section>
    );
  }

  if (phase === "done") {
    return (
      <section className="finish-screen screen-padding">
        <Check className="finish-symbol" aria-hidden="true" />
        <h1>Session ended</h1>
        <p className="secondary-copy">Delivered.</p>
      </section>
    );
  }

  if (phase === "guiding") {
    return (
      <section className="guidance-screen">
        {locationWeak && <p role="status" className="notice">Location weak</p>}
        <div className="guidance-meta"><span>Directions</span><span>Step {s.current + 1} of {s.steps.length}</span></div>
        <button className="turn-button" onClick={() => {
          if (!currentStep) return;
          if (s.current + 1 < s.steps.length) s.setCurrent(s.current + 1);
          else s.setArrived(true);
        }}>
          <TurnIcon className="turn-symbol" strokeWidth={2} aria-hidden="true" />
          <h1>{currentStep?.text}</h1>
          {currentStep?.landmark && <span className="turn-landmark">Landmark: {currentStep.landmark}</span>}
          <span className="advance-label">{s.current + 1 < s.steps.length ? "Next step" : "I’m here"}<MoveUp aria-hidden="true" /></span>
        </button>
        <div className="next-step">
          <span className="route-node" aria-hidden="true" />
          <div><p>{s.steps[s.current + 1] ? "Next turn" : "Last step"}</p><span>{s.steps[s.current + 1]?.text || "Check you’ve arrived"}</span></div>
        </div>
      </section>
    );
  }

  return (
    <section className="finish-screen screen-padding">
      <MapPin className="finish-symbol" aria-hidden="true" />
      <h1>Reached?</h1>
      <div className="completion-actions">
        <button className="primary-button" onClick={() => { reset(); s.setDone(true); }}>Yes, reached</button>
        <button className="secondary-button" onClick={() => {
          reset(); s.setSteps([]); s.setRedescribe(true); s.setView("customer");
        }}>Not yet</button>
      </div>
    </section>
  );
}
