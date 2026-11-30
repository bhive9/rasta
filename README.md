# Rasta

Voice directions from customers, for lost delivery drivers. A hackathon prototype: the driver asks for help by voice, the customer answers by voice, and Rasta turns the Hinglish directions into simple, glanceable step cards with Hindi audio.

## Run it

One command, no keys needed:

```bash
docker compose up
```

Then open http://localhost:3000: the app starts and shows its main screen with **zero secret keys**.

Without Docker:

```bash
npm install
npm run build
npm start
```

## How to demo

The app has one screen with a **demo toggle** (top right) that switches between the Driver and Customer views: in a real deployment these are two phones.

1. **Driver view** → tap the big mic, say e.g. *"Mere left pe IDFC bank hai"* (speak the way you would on a call)
2. The app transcribes it and sends a ping (quoted line + your location) to the **Customer view**
3. Switch the toggle to **Customer** → see the ping → **tap the mic** and say directions, then **tap again** to send; Rasta turns them into English step cards such as "RIGHT after 100m"
4. The toggle auto-switches back to **Driver** → full-screen step cards, one at a time, with spoken English audio; tap to advance
5. "Reached?" → Yes ends the session

Note: the mic records in any browser (Chromium recommended) and transcribes through the server; if a key is missing you get a clear message and a typed-landmark fallback.

## Keys (all optional)

Rasta needs two keys for the voice flow, both in `.env`:

- `ELEVEN_LABS_API_KEY`: speech-to-text (ElevenLabs Scribe) for driver and customer speech
- `GEMINI_API_KEY`: Gemini turns the transcript into route steps and extracts landmarks
- `NEXT_PUBLIC_GOOGLE_MAPS_KEY` (optional): Street View image in the ping; a "key not set" placeholder without it

For the Docker demo, put the Maps key in `.env` and rebuild:

```bash
docker compose up --build
```

Compose reads `.env` and passes the key as a build arg, since `NEXT_PUBLIC_*` values are baked into the client bundle at build time.

The app itself starts keyless: the main screen renders, and key-gated features show a clear message instead of failing.

## Dev

```bash
npm run dev      # dev server
npm test         # API unit tests
npm run test:e2e # Playwright end-to-end voice flow (mocked speech)
npm run build    # production build
```

Stack: Next.js 14 + TypeScript, Tailwind + shadcn/ui, Web Speech APIs. Spec-driven development via [OpenSpec](https://github.com/Fission-AI/OpenSpec): see `openspec/` and `brief.md`.
