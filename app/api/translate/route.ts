import { NextResponse } from "next/server";
import { translateToSteps } from "@/lib/steps";

export async function POST(req: Request) {
  const { transcript } = await req.json().catch(() => ({ transcript: "" }));
  if (!transcript || typeof transcript !== "string") {
    return NextResponse.json({ error: "transcript required" }, { status: 400 });
  }
  const { steps, tier } = await translateToSteps(transcript);
  return NextResponse.json({ steps, tier, keyMissing: !process.env.OPENAI_API_KEY });
}
