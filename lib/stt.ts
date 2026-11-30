// Speech-to-text via ElevenLabs Scribe. One provider, one call.

export type SttResult = { text: string } | { keyMissing: true } | { failed: true };

export async function elevenlabsTranscribe(blob: Blob, key?: string): Promise<SttResult> {
  if (!key) return { keyMissing: true };
  try {
    const form = new FormData();
    form.append("file", blob, "speech.webm");
    form.append("model_id", "scribe_v1");
    form.append("language_code", "eng"); // customers speak English; transcript in Latin script
    const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
      method: "POST",
      headers: { "xi-api-key": key },
      body: form,
    });
    if (!res.ok) return { failed: true };
    const data = await res.json();
    const text = data.text ?? data.transcription?.text;
    return typeof text === "string" && text.trim() ? { text } : { failed: true };
  } catch {
    return { failed: true };
  }
}
