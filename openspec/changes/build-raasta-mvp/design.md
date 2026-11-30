# Design

## Context

Greenfield Next.js app; see proposal.md for motivation and the five capability specs for behavior. Constraints that shape this design: keyless start under Docker, one exposed port, mobile-first single app, submission in ~2 days, judged on a 3-minute demo.

## Goals / Non-Goals

Goals: one deployable app that demos the full voice flow end-to-end, works with zero keys, and upgrades with keys.

Non-Goals: push notifications, wake-word listening, GPS-drift detection, calling the customer, real backends, auth, databases, maps rendering beyond a pin (no tile library needed for the prototype).

## Decisions

- **Single Next.js (App Router) + TypeScript app, no separate backend.** Client components run speech recognition, TTS, geolocation; one server route (`/api/translate`) calls the LLM when a key exists. Fewest moving parts; Docker is a plain Node build. Alternative (separate FastAPI voice service) rejected: two containers, two ports, no demo gain.
- **Session state in plain React context, not a database or module store.** The demo toggle switches views in one browser, so driver and customer state live in one client-side tree; localStorage only for the offline-steps cache the spec asks for. No server-side session.
- **Speech recognition: Web Speech API (`webkitSpeechRecognition`) with a single `hi-IN` locale, which carries English words within Hindi speech.** Keyless, in-browser. Risk: Chrome-only; acceptable for a demo. Low confidence = result confidence below threshold or empty final result.
- **Translation tiers behind one interface `translateToSteps(text) → Step[]`.** Tier 1: deterministic parser: regex/keyword rules for actions (left/right/seedha/straight/U-turn/wapas/stop), Hindi numerals and units (meter, "pehla/1st", "3 ghar chhodke"), landmark extraction (proper-noun-ish phrase after "pe/par/daal do"). Tier 2: fetch to an OpenAI-compatible endpoint with a strict JSON prompt; on any failure, tier 1 output is returned. One interface keeps the UI oblivious to the tier.
- **TTS: `speechSynthesis` with an `en-IN` voice, reading a simple English line per step.** Keyless; degrade silently when no voice exists.
- **Maps enrichment: no SDK.** Places search and Street View are plain image/link requests built from the key; without a key, render a "key not set" card. A pin is drawn as a styled div, not a tile map.
- **Typeface: Inter via next/font/google, close free stand-in for Uber Move.**
- **Styling: Tailwind CSS + shadcn/ui components copied into the repo.** Restyle the copied primitives toward Uber's language: black/white, huge type, high-contrast cards. Radix-based primitives give hold-to-speak press behavior, toasts and dialogs for free; MUI/Ant rejected as too heavy and wrong-looking for this.
- **Docker: multi-stage Node build, `next start` on port 3000, `docker-compose.yml` maps `3000:3000`.**

## Risks / Trade-offs

- [Web Speech API unsupported in some browsers] → Detect and show a typed-landmark fallback immediately, not just after two failures.
- [Deterministic parser misses unusual phrasing] → Acceptable: demo script uses known phrasings; LLM tier covers real-world variety when key is set.
- [No English TTS voice on the demo machine] → Check early; any English voice works for the video.
- [Geolocation requires HTTPS or localhost] → Demo runs locally / via https preview; noted in README.
- [Single-browser session state lost on refresh] → localStorage cache of steps; refresh mid-demo replays last state.

## Migration Plan

Not applicable (greenfield). Rollback = revert to previous commit.

## Open Questions

None blocking; LLM provider default (OpenAI-compatible base URL) is confirmed as the only key-gated path.
