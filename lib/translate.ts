// Direction translation via Google's Gemini LLM. The LLM does all the
// language work: one API call in, steps or landmark JSON out.

export type StepAction = "straight" | "left" | "right" | "uturn" | "stop";

export type Step = {
  action: StepAction;
  /** Card line, <= 6 English words, e.g. "RIGHT after 100m" */
  text: string;
  /** Short spoken line in English */
  speak?: string;
  /** Optional landmark, e.g. "Gupta Dental" */
  landmark?: string;
};

const STEPS_PROMPT = `You convert a customer's spoken delivery directions into ordered steps for a lost driver on a bike. The customer speaks casual English or Hinglish.
Reply ONLY with JSON: {"steps":[{"action":"straight|left|right|uturn|stop","text":"<=6 English words like 'RIGHT after 100m' or 'STOP at GUPTA DENTAL'","speak":"short natural spoken line in English","landmark":"landmark name or empty"}]}
Rules: keep the spoken order; merge repeated instructions; empty landmark unless a place is named. If the text contains no directions, return {"steps":[]}.`;

const PING_PROMPT = `A delivery driver asked a customer for help. Extract the landmark he is near.
Reply ONLY with JSON: {"landmark":"landmark name or empty string"}`;

export type Translation =
  | { steps: Step[] }
  | { landmark: string }
  | { keyMissing: true }
  | { failed: true };

export async function translateWithGemini(
  transcript: string,
  mode: "steps" | "ping",
  key?: string
): Promise<Translation> {
  if (!key) return { keyMissing: true };
  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash-lite";
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: mode === "ping" ? PING_PROMPT : STEPS_PROMPT }] },
          contents: [{ parts: [{ text: transcript }] }],
          generationConfig: { temperature: 0, responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(10000),
      }
    );
    if (!res.ok) return { failed: true };
    const data = await res.json();
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = JSON.parse(raw ?? "{}");
    if (mode === "ping") {
      const landmark = typeof parsed.landmark === "string" ? parsed.landmark.trim() : "";
      return { landmark };
    }
    return Array.isArray(parsed.steps) ? { steps: parsed.steps } : { failed: true };
  } catch {
    return { failed: true };
  }
}
