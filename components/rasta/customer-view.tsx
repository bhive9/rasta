"use client";

import { useState } from "react";
import { Check, MapPin, Mic, Square } from "lucide-react";
import { useSession } from "./session";
import { useSpeechCapture } from "@/lib/use-speech";
import type { Step } from "@/lib/chat";

export default function CustomerView() {
  const s = useSession();
  const { recording, start, stop } = useSpeechCapture();
  const [starting, setStarting] = useState(false);
  const [retryMsg, setRetryMsg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const mapsKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;

  const micTap = async () => {
    if (sending || starting) return;
    setRetryMsg(null);
    if (!recording) {
      setStarting(true);
      const ok = await start();
      setStarting(false);
      if (!ok) {
        setRetryMsg("Mic access is off. Allow the mic, then tap again.");
      }
      return;
    }
    setSending(true);
    try {
      const result = await stop();
      if (!("text" in result)) {
        setRetryMsg(result.error === "key-missing"
          ? "Speech key not set: add ELEVEN_LABS_API_KEY to .env and restart"
          : "Didn't catch that. Please try again.");
        return;
      }
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: result.text, mode: "steps" }),
      });
      const data = await res.json();
      const steps: Step[] = data.steps ?? [];
      if (data.keyMissing) {
        setRetryMsg("AI key not set: add GEMINI_API_KEY to .env and restart");
        return;
      }
      if (!res.ok || steps.length === 0) {
        setRetryMsg("Couldn't create steps. Please try again.");
        return;
      }
      s.setSteps(steps);
      s.setRedescribe(false);
      s.setView("driver");
    } catch {
      setRetryMsg("Network problem. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const hasLocation = s.ping?.lat != null && s.ping?.lng != null;
  const pinUrl = mapsKey && hasLocation
    ? `https://maps.googleapis.com/maps/api/streetview?size=640x240&location=${s.ping?.lat},${s.ping?.lng}&key=${mapsKey}`
    : null;
  const navigateUrl = s.steps.find((step) => step.landmark)?.landmark;

  if (s.done) {
    return (
      <section className="finish-screen screen-padding">
        <Check className="finish-symbol" aria-hidden="true" />
        <h1>Session ended</h1>
        <p className="secondary-copy">Your driver has finished this session</p>
      </section>
    );
  }

  return (
    <section className={`customer-screen screen-padding${s.ping ? " has-ping" : ""}${s.steps.length > 0 && !s.redescribe ? " has-directions" : ""}`}>
      <div className="intro-copy">
        <p className="eyebrow">Help with the last few turns</p>
        <h1>Guide your driver</h1>
      </div>
      {s.ping ? (
        <div className="driver-message">
          <h2>The driver says</h2>
          <blockquote>“{s.ping.quote}”</blockquote>
          {s.ping.landmark && <p className="landmark-label"><MapPin aria-hidden="true" />Landmark: {s.ping.landmark}</p>}
          {pinUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pinUrl} alt="Street View near the driver’s location" className="location-preview" />
          ) : (
            <p className="map-status">{!mapsKey ? "Key not set. Map preview off." : !hasLocation ? "Location unavailable. Use the driver’s landmark." : "Map preview unavailable"}</p>
          )}
          {hasLocation && (
            <a className="location-link" href={`https://www.google.com/maps?q=${s.ping?.lat},${s.ping?.lng}`} target="_blank" rel="noreferrer">
              Open driver location <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
      ) : (
        <div className="empty-message">
          <MapPin aria-hidden="true" />
          <h2>Waiting for a landmark</h2>
          <p>The driver’s message will appear here. Use the mic in the Driver view to ask for directions.</p>
        </div>
      )}
      {s.redescribe && <p role="status" className="notice">The driver says the route seems wrong. Please describe it again.</p>}
      {s.steps.length > 0 && !s.redescribe && (
        <section className="sent-directions" aria-labelledby="sent-title">
          <h2 id="sent-title">Steps sent</h2>
          <ol className="route-list">
            {s.steps.map((step, index) => (
              <li key={index}><span className="step-number" aria-hidden="true">{index + 1}</span><span>{step.text}{step.landmark ? ` (${step.landmark})` : ""}</span></li>
            ))}
          </ol>
          {navigateUrl && <a className="secondary-button" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(navigateUrl)}`} target="_blank" rel="noreferrer">Navigate to {navigateUrl}</a>}
        </section>
      )}
      <div className="customer-voice">
        {retryMsg && <p role="alert" className="notice">{retryMsg}</p>}
        <button data-testid="customer-mic" type="button" disabled={sending || starting}
          className={`customer-mic-button ${recording ? "is-recording" : ""}`}
          aria-pressed={recording} aria-describedby="customer-mic-hint" onClick={() => void micTap()}>
          {recording ? <Square aria-hidden="true" /> : <Mic aria-hidden="true" />}
          <span>{sending ? "Sending directions…" : starting ? "Starting mic…" : recording ? "Listening… Tap to send" : "Tap to speak"}</span>
        </button>
        <p id="customer-mic-hint" className="control-hint">{sending
          ? "Sending your directions"
          : recording ? "Tap again to stop and send" : "Tap once to start recording"}</p>
        <button onClick={() => s.setDone(true)} className="text-button">End session</button>
      </div>
    </section>
  );
}
