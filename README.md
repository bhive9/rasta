# Raasta

Voice directions from customers, for lost delivery drivers. A hackathon prototype: the driver asks for help by voice, the customer answers by voice, and Raasta turns the Hinglish directions into simple, glanceable step cards with Hindi audio.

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
3. Switch the toggle to **Customer** → see the ping → **hold** the "Hold to speak" button and say directions; Raasta turns them into English step cards such as "RIGHT after 100m"
4. The toggle auto-switches back to **Driver** → full-screen step cards, one at a time, with Hindi audio; tap to advance
5. "Pahunch gaye?" → Yes ends the session

Note: speech recognition needs a Chromium browser (Chrome/Edge) and mic permission; other browsers get a typed-landmark fallback.

## Keys (all optional)

Raasta is fully functional keyless: speech-to-text and text-to-speech are browser APIs, and a built-in Hinglish parser turns speech into steps. Optional upgrades via `.env.example`:

- `OPENAI_API_KEY`: LLM translation (better with messy, multi-step Hinglish); falls back to the parser if unset or failing
- `NEXT_PUBLIC_GOOGLE_MAPS_KEY`: Street View image in the ping; features show a "key not set" placeholder without it

## Dev

```bash
npm run dev      # dev server
npm test         # parser unit tests
npm run test:e2e # Playwright end-to-end voice flow (mocked speech)
npm run build    # production build
```

Stack: Next.js 14 + TypeScript, Tailwind + shadcn/ui, Web Speech APIs. Spec-driven development via [OpenSpec](https://github.com/Fission-AI/OpenSpec): see `openspec/` and `brief.md`.
