# Proposal

## Why

Wisprflow hackathon submission due 30 Nov 11:59 pm: a working Raasta prototype is the deliverable (runnable code + demo video + deck). Raasta helps lost delivery drivers get voice directions from customers, translated into simple on-screen steps. Nothing exists yet; this change builds the whole MVP.

## What Changes

- Greenfield: single Next.js + TypeScript mobile-first web app with two views (Driver, Customer) switched by a demo toggle.
- Driver view: large mic button; speech-to-text captures the driver's request ("Mere left pe IDFC bank hai"); landmark extracted; an in-app ping (quoted line + location pin) opens on the Customer view.
- Customer view: sees the ping, "Hold to speak" button records directions in casual Hinglish.
- Translation engine, two tiers:
  - Tier 1 (keyless, always on): deterministic Hinglish parser splits speech into ordered steps (action: straight/left/right/U-turn/stop; distance or count; optional landmark).
  - Tier 2 (optional): LLM translation when an API key is set; "key not set" message shown when it is not.
- Driver step cards: full-screen, high-contrast (Uber-inspired), one step at a time, large icon, max 6 words in English ("RIGHT after 100m"), next step greyed below, tap to advance, spoken English line per step (browser speechSynthesis).
- Completion: "Pahunch gaye?" Yes/No; either party ends with "mil gaya".
- Failure handling: low transcription confidence → "Samajh nahi aaya, dobara bolein" retry (driver sees "Customer message aa raha hai…"); self-correction replaces the previous instruction; cached steps + "Location weak" banner when GPS/network absent; driver speech unclear → repeat once, then typed-landmark fallback.
- Optional key-gated features: Google Places landmark search with top-3 disambiguation; Street View image in the ping.
- Deployment: docker-compose.yml exposing the app port; .env.example with placeholder values; app starts and shows its main screen with no keys.

## Capabilities

### New Capabilities
- `voice-capture`: capturing speech in both views (mic button, hold-to-speak, low-confidence retry, typed-landmark fallback) via the browser Web Speech API.
- `direction-translation`: turning customer speech into ordered route steps: deterministic Hinglish parser (tier 1) and LLM path (tier 2, key-gated), self-correction semantics.
- `driver-guidance`: the driver step-card UI: one step, high contrast, tap advance, English step audio, completion flow.
- `customer-ping`: the in-app handoff from driver to customer: ping with quoted line and location pin, optional Street View / Places enrichment behind key checks.
- `demo-shell`: the single Next.js app shell: demo toggle between views, keyless start, docker-compose deployment, .env.example.

### Modified Capabilities

(none: greenfield)

## Impact

- New codebase: Next.js app (app router, TypeScript), no database, no backend services beyond the Next server.
- New dependencies: minimal: Next.js/React; speech and TTS via browser APIs; LLM via fetch to OpenAI-compatible endpoint (only when key present); Docker + docker-compose files.
- Submission constraints from requirements.md bind this change: keyless start, exposed port, ~300+ lines own code, .env.example.
