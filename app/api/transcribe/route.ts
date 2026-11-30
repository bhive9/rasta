import { NextResponse } from "next/server";
import { elevenlabsTranscribe } from "@/lib/stt";

// Speech-to-text: ElevenLabs Scribe. Key-gated.
export async function POST(req: Request) {
  const key = process.env.ELEVENLABS_API_KEY || process.env.ELEVEN_LABS_API_KEY;
  const out = await elevenlabsTranscribe(await req.blob(), key);
  if ("keyMissing" in out) {
    return NextResponse.json(
      { error: "key not set", keyMissing: true, hint: "Set ELEVENLABS_API_KEY (or ELEVEN_LABS_API_KEY) in .env" },
      { status: 501 }
    );
  }
  if ("failed" in out) {
    return NextResponse.json({ error: "stt failed" }, { status: 502 });
  }
  return NextResponse.json(out);
}
