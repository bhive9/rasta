import { NextResponse } from "next/server";
import { serverTranscribe } from "@/lib/stt";

// Server STT fallback for browsers whose built-in speech recognition
// fails. Providers, in order: ElevenLabs Scribe, Google Speech-to-Text.
export async function POST(req: Request) {
  const out = await serverTranscribe(await req.blob(), {
    elevenlabs: process.env.ELEVENLABS_API_KEY || process.env.ELEVEN_LABS_API_KEY,
    google: process.env.GOOGLE_STT_KEY,
  });
  if ("keyMissing" in out) {
    return NextResponse.json(
      { error: "key not set", keyMissing: true, hint: "Set ELEVENLABS_API_KEY (or GOOGLE_STT_KEY) in .env" },
      { status: 501 }
    );
  }
  if ("failed" in out) {
    return NextResponse.json({ error: "stt failed" }, { status: 502 });
  }
  return NextResponse.json(out);
}
