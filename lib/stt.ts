// Server STT fallback using Google Cloud Speech-to-Text (free tier).
// Key-gated: GOOGLE_STT_KEY. The route is a thin wrapper around this.

export type SttResult = { text: string } | { keyMissing: true } | { failed: true };

export async function googleTranscribe(blob: Blob, key?: string): Promise<SttResult> {
  if (!key) return { keyMissing: true };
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
