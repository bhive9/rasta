import { NextResponse } from "next/server";

// Server STT fallback for browsers whose built-in speech recognition
// fails (Brave, some Chromium builds). Key-gated like the LLM tier.
export async function POST(req: Request) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "key not set", keyMissing: true }, { status: 501 });
  }
  const baseUrl = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
  const model = process.env.OPENAI_STT_MODEL || "whisper-1";
  try {
    const form = new FormData();
    form.append("file", await req.blob(), "speech.webm");
    form.append("model", model);
    const res = await fetch(`${baseUrl}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    });
    if (!res.ok) {
      return NextResponse.json({ error: "stt failed" }, { status: 502 });
    }
    const data = await res.json();
    return NextResponse.json({ text: data.text ?? "" });
  } catch {
    return NextResponse.json({ error: "stt failed" }, { status: 502 });
  }
}
