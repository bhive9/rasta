import { NextResponse } from "next/server";
import { googleTranscribe } from "@/lib/stt";

// Server STT fallback for browsers whose built-in speech recognition
// fails (Brave, some Chromium builds). Google Speech-to-Text, key-gated.
export async function POST(req: Request) {
  const out = await googleTranscribe(await req.blob(), process.env.GOOGLE_STT_KEY);
  if ("keyMissing" in out) {
    return NextResponse.json({ error: "key not set", keyMissing: true, hint: "Set GOOGLE_STT_KEY in .env" }, { status: 501 });
  }
  if ("failed" in out) {
    return NextResponse.json({ error: "stt failed" }, { status: 502 });
  }
  return NextResponse.json(out);
}
