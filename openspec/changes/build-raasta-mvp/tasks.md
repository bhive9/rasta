# Tasks

## 1. App shell

- [ ] 1.1 Scaffold Next.js + TypeScript app with Tailwind and shadcn/ui in the repo root (app router, minimal deps), verify `npm run dev` serves the main screen
- [ ] 1.2 Build the demo toggle and view switch (Driver/Customer) with shared session context, verify toggle switches views without reload
- [ ] 1.3 Add Uber-inspired global styles (high contrast, huge type, mobile-first), verify no horizontal scroll at 390px width
- [ ] 1.4 Add `.env.example` with placeholder keys and a `useKeys` check that renders "key not set" for gated features, verify keyless `npm run dev` shows the main screen

## 2. Voice capture

- [ ] 2.1 Implement the speech recognition hook (Web Speech API, Hindi-English config, unsupported-browser detection) and verify transcription of a test utterance in the browser console
- [ ] 2.2 Build the driver mic button flow: tap to speak, transcription shown, unsupported browser gets typed fallback input, verify both paths render
- [ ] 2.3 Implement low-confidence handling: customer sees "Samajh nahi aaya, dobara bolein" retry and driver sees "Customer message aa raha hai…", verify by simulating a low-confidence result
- [ ] 2.4 Build customer hold-to-speak with release-to-send and the two-failure → typed-landmark fallback, verify recording stops on release and fallback appears after two failures

## 3. Direction translation

- [ ] 3.1 Implement the deterministic Hinglish parser `translateToSteps` (actions, distances, counts, landmarks, variant normalisation) and verify with a node-based check covering the two brief examples
- [ ] 3.2 Add the LLM tier behind the key check with parser fallback on failure, verify tier selection and fallback with and without a key
- [ ] 3.3 Add `/api/translate` route that returns steps JSON, verify with curl for both tiers
- [ ] 3.4 Implement "latest instruction wins" step replacement, verify a corrected utterance updates the existing steps

## 4. Customer ping

- [ ] 4.1 Send the driver ping (quoted line + geolocation pin) to the customer view and verify the ping renders on the customer screen
- [ ] 4.2 Handle missing geolocation gracefully (location-unavailable note, flow continues), verify with geolocation blocked
- [ ] 4.3 Add key-gated Street View image and Places search (top match + Navigate link) with "key not set" placeholders, verify both states render

## 5. Driver guidance

- [ ] 5.1 Build the step-card screen: one full-screen high-contrast card, ≤6 words, icon, greyed next step, verify with the parsed brief example
- [ ] 5.2 Add tap-to-advance and Hindi TTS per step (`hi-IN` speechSynthesis, silent degrade), verify tap advances and audio fires when a voice exists
- [ ] 5.3 Add the completion flow ("Pahunch gaye?" Yes/No, "mil gaya" ends session, No prompts customer re-describe), verify both branches on both views
- [ ] 5.4 Cache steps in localStorage and show the "Location weak" banner when network/GPS is gone, verify offline steps remain viewable with banner

## 6. Docker and integration

- [ ] 6.1 Add Dockerfile (multi-stage) and `docker-compose.yml` exposing 3000:3000, verify `docker compose up` from a clean checkout shows the Raasta main screen with no keys and no .env
- [ ] 6.2 Run the full demo path end-to-end (driver request → ping → hold-to-speak → steps → completion) with zero keys and confirm 300+ lines of own code, `git status` clean after commit
- [ ] 6.3 Create the public GitHub repo, push main, and verify the commit history starts after the hackathon window (submission requirement: public repo, own commits)
