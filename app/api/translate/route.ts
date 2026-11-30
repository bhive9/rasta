import { NextResponse } from "next/server";
import { translateWithGemini } from "@/lib/translate";

// Direction translation: Google Gemini. Key-gated.
export async function POST(req: Request) {
  const { transcript, mode } = await req.json().catch(() => ({}));
  if (!transcript || typeof transcript !== "string") {
    return NextResponse.json({ error: "transcript required" }, { status: 400 });
  }
  if (mode !== "steps" && mode !== "ping") {
    return NextResponse.json({ error: "mode required (steps|ping)" }, { status: 400 });
  }
  const out = await translateWithGemini(transcript, mode, process.env.GOOGLE_API_KEY);
  if ("keyMissing" in out) {
    return NextResponse.json(
      { error: "key not set", keyMissing: true, hint: "Set GOOGLE_API_KEY in .env" },
      { status: 501 }
    );
  }
  if ("failed" in out) {
    return NextResponse.json({ error: "translation failed" }, { status: 502 });
  }
  return NextResponse.json(out);
}
