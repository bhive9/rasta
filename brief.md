# Raasta — Product Brief (prototype scope)

Mobile web app prototype that helps lost delivery drivers get voice directions from customers, translated into simple on-screen steps.

## Users

- **Driver**: Delivery rider in Indian cities (Bengaluru, Delhi, Pune). Bike, one hand on handlebar, phone mounted, helmet on. Speaks Hinglish, Hindi, or regional-accented Hindi. Low patience, glances at the screen for under 2 seconds.
- **Customer**: Waiting at home. Speaks casual Hinglish, the way they would on a phone call, with landmarks, gestures and approximate distances.

## Voice flow (prototype)

1. **Driver asks for help.** Large mic button. Driver says e.g. "Mere left pe IDFC bank hai." The app transcribes it, extracts the landmark ("IDFC Bank, on my left"), and sends the customer view an in-app ping: a live location pin and the quoted line.
2. **Customer opens the ping.** Sees a map pin, with a big "Hold to speak" button. They say e.g. "Yaha se 100 meter right le lo", or "Seedha aate raho, pehla right le lena, ek gol chakkar hoga beech me garden, waha se end pe aajao, Google Maps pe Gupta Dental daal do, waha se 3 ghar chhodke hai."
3. **Translation.** An LLM splits the speech into ordered steps, each with an action (straight, left, right, U-turn, stop), distance or count ("1st right", "after 3 houses"), and an optional landmark. If a Places key is set, searchable landmarks (Gupta Dental) are queried near the driver's location with a "Navigate" button that opens Google Maps.
4. **Driver screen.** Full-screen, high-contrast cards (Uber design language), one step at a time, large icon and max 6 words: "100m baad RIGHT". The next step is greyed below. Steps advance on tap. The driver also hears a short Hindi audio line ("100 meter baad right") so they don't need to look.
5. **Completion.** "Pahunch gaye?" with Yes/No buttons.

## When things go wrong (prototype scope)

- **Low transcription confidence**: don't guess. Customer sees "Samajh nahi aaya, dobara bolein" with a retry. Driver sees "Customer message aa raha hai…".
- **Mixed languages / accents**: transcribe with a multilingual model set to Hindi-English code-switching. Normalise variants (mere/meri, daayein/right, gol chakkar/roundabout).
- **Self-correction** ("nahi nahi, left"): the latest instruction replaces the previous one, and the card updates visibly.
- **No network or GPS**: keep the last steps cached, show a "Location weak" banner.
- **Driver speech unclear**: ask to repeat once, then fall back to typing a landmark.

## Optional features (behind a "key not set" message)

- Street View image of the driver's spot in the customer ping.
- Google Places landmark search with top-3 disambiguation ("Kaunsa Gupta Dental?") — the driver never sees an unverified landmark.

## Cut from the prototype (pitch-deck material for the finale)

- Push notifications (in-app ping instead; demo toggle switches views).
- Always-listening trigger phrase ("help"/"madad"/"raasta batao").
- GPS-drift contradiction detection ("Raasta alag lag raha hai" after 20s off-route).
- 60s customer silence → one-tap call.
- Noise-suppression tuning.
- Live GPS auto-advance of steps (tap-advance in the prototype).

## Build

Single mobile-first web app with two views: Driver and Customer. A demo toggle switches between them. UI/UX inspired by Uber's design system.
