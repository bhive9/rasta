// Server STT fallback for browsers whose built-in speech recognition
// fails (Brave, some Chromium builds). Provider chain: ElevenLabs Scribe
// first (ELEVENLABS_API_KEY), then Google Speech-to-Text (GOOGLE_STT_KEY).

export type SttResult = { text: string } | { keyMissing: true } | { failed: true };

export async function elevenlabsTranscribe(blob: Blob, key: string): Promise<SttResult> {
  try {
    const form = new FormData();
    form.append("file", blob, "speech.webm");
    form.append("model_id", "scribe_v1");
    const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
      method: "POST",
      headers: { "xi-api-key": key },
      body: form,
    });
    if (!res.ok) return { failed: true };
    const data = await res.json();
    // Scribe puts the text at the top level; accept the nested form too
    const text = data.text ?? data.transcription?.text;
    return typeof text === "string" && text.trim() ? { text } : { failed: true };
  } catch {
    return { failed: true };
  }
}

export async function googleTranscribe(blob: Blob, key: string): Promise<SttResult> {
  try {
    const buf = Buffer.from(await blob.arrayBuffer());
    const res = await fetch(`https://speech.googleapis.com/v1/speech:recognize?key=${key}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        config: {
          encoding: "WEBM_OPUS",
          languageCode: "hi-IN", // Hinglish speech; en-IN words survive
          sampleRateHertz: 48000,
        },
        audio: { content: buf.toString("base64") },
      }),
    });
    if (!res.ok) return { failed: true };
    const data = await res.json();
    const text = data.results?.[0]?.alternatives?.[0]?.transcript;
    return text ? { text } : { failed: true };
  } catch {
    return { failed: true };
  }
}

export async function serverTranscribe(
  blob: Blob,
  keys: { elevenlabs?: string; google?: string }
): Promise<SttResult> {
  if (keys.elevenlabs) return elevenlabsTranscribe(blob, keys.elevenlabs);
  if (keys.google) return googleTranscribe(blob, keys.google);
  return { keyMissing: true };
}
