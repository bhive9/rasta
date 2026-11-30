// Rasta direction translation: deterministic Hinglish parser (tier 1)
// plus LLM path (tier 2, key-gated). One interface: translateToSteps.

export type StepAction = "straight" | "left" | "right" | "uturn" | "stop";

export type Step = {
  action: StepAction;
  /** Short display line, max 6 words, e.g. "100m baad RIGHT" */
  text: string;
  /** Raw distance or count, e.g. "100m", "1st", "3 ghar" */
  modifier?: string;
  /** Optional landmark, e.g. "Gupta Dental" */
  landmark?: string;
};

const ACTION_WORDS: [RegExp, StepAction][] = [
  [/left|baayen|bayen|baayein/, "left"],
  [/right|daayein|dayein|daayen/, "right"],
  [/u ?turn|ulta|wapas mur|peeche mur|ghoom jao|wapas aa jao/, "uturn"],
  [/ruko|ruk jao|stop|pahunch|pahonch|aa gaye|mil gaya|wahi hai/, "stop"],
  [/seedha|sidha|straight|aate raho|chalte raho|saamne|aajao|aa jao|jao|end pe/, "straight"],
];

const NUM = "ek|do|teen|char|chaar|paanch|panch|1|2|3|4|5";
const ORDINAL = new RegExp(`pehla|pehli|pahla|(?:${NUM})(?:st|nd|rd|th)`, "i");
const DISTANCE = /(\d+|aadhe?|aadha|ek|do|teen)\s*(meter|metre|meeter|m|km|kilometer)\b/i;
const AFTER_COUNT = new RegExp(`(\\d+|${NUM})\\s*(ghar|house|makaan|building)\\w*\\s*(chhod|baad|cross)?`, "i");
const SPLIT = /[,.;।]|phir|uske baad|uske baad|fir|wahan se|waha se|then/gi;

function normalize(t: string): string {
  return t
    .toLowerCase()
    .replace(/gol chakkar|golmud|gol chakkur/g, "roundabout")
    .replace(/daayein|dayein|daayen|dayen/g, "right")
    .replace(/baayein|bayein|baayen|bayen|laayein.*side/g, "left")
    .replace(/\bdai(n|yei)n\b/g, "right")
    .replace(/\s+/g, " ")
    .trim();
}

/** Landmark for the driver ping, e.g. "mere left pe IDFC bank hai" -> IDFC Bank. */
export function extractLandmarkPing(transcript: string): string | undefined {
  const m = normalize(transcript).match(/(?:pe|par|paas|me|mein|near|side)\s+([a-z][a-z0-9 ]{2,30})/i);
  if (!m) return undefined;
  const w = m[1].trim().replace(/\b(hai|he|hai na|wala|wali)\b/g, "").trim();
  return w.length > 2 ? w.replace(/\b\w/g, (c) => c.toUpperCase()) : undefined;
}

function extractLandmark(chunk: string): string | undefined {
  // "google maps pe X daal do", "X pe pahunchoge", "X ke aage"
  const m = chunk.match(/(?:maps? pe|pe|par|ke aage|ke baad|ke saamne)\s+([a-z][a-z ]{2,30}?)(?:\s+daal|\s+dal|ke|\s+pahunch|$)/i);
  if (!m) return undefined;
  const w = m[1].trim().replace(/\b(do|dena|de dena|karo|kar dena|hai|me|mein|aajao|aa jao|jao|raho|aate|chalte|lena|le lena|end)\b/g, "").trim();
  return w.length > 2 ? w.replace(/\b\w/g, (c) => c.toUpperCase()) : undefined;
}

function parseChunk(chunk: string): Step | null {
  const t = normalize(chunk);
  if (!t) return null;
  const dist = t.match(DISTANCE)?.[0];
  const after = t.match(AFTER_COUNT)?.[0];
  const landmark = extractLandmark(t);
  // explicit action, or infer "stop" for destination-shaped chunks
  const action = ACTION_WORDS.find(([re]) => re.test(t))?.[1] ?? (after || landmark ? "stop" : null);
  if (!action) return null;
  const ordinal = action === "left" || action === "right" ? (t.match(ORDINAL)?.[0] ?? undefined) : undefined;
  const ordinalDisplay = ordinal?.replace(/pehla|pehli|pahla/i, "1st").replace(/dusra|tesra|teesra/i, (m) => (m.toLowerCase().startsWith("d") ? "2nd" : "3rd"));
  const modifier = dist ?? after ?? ordinal;

  const distShort = dist
    ? dist.replace(/metre|meter|meeter/, "m").replace(/kilometer/, "km").replace(/\s+(m|km)\b/, "$1")
    : undefined;
  // counts are spoken as "3 ghar chhod"; display them in English
  const afterDisplay = after
    ? "after " + after.replace(/\bghar\w*|makaan\b/, "houses").replace(/\bhouse\b/, "houses").replace(/\bchhod\w*\s*/, "")
    : undefined;
  let text: string;
  if (action === "stop") {
    text = ["STOP", afterDisplay ?? (distShort ? distShort + " after" : ""), landmark?.toUpperCase()].filter(Boolean).join(" ");
  } else if (action === "straight") {
    text = ["STRAIGHT", distShort, landmark?.toUpperCase()].filter(Boolean).join(" ");
  } else if (action === "uturn") {
    text = ["U-TURN", distShort ? distShort + " after" : "", landmark?.toUpperCase()].filter(Boolean).join(" ");
  } else {
    text = ordinalDisplay
      ? [ordinalDisplay, action.toUpperCase(), landmark?.toUpperCase()].filter(Boolean).join(" ")
      : [action.toUpperCase(), distShort ? "after " + distShort : "", landmark?.toUpperCase()].filter(Boolean).join(" ");
  }
  return { action, text, modifier, landmark };
}

/** Tier 1: no keys, no network. */
export function parseSteps(transcript: string): Step[] {
  const chunks = normalize(transcript).split(SPLIT).filter(Boolean);
  const steps: Step[] = [];
  let last: Step | null = null;
  for (const c of chunks) {
    // roundabouts/gardens mark the leg they interrupt
    if (/roundabout/.test(c) && last && !last.landmark) last.landmark = "roundabout";
    const s = parseChunk(c);
    if (!s) continue;
    if (last && s.action === last.action && !s.modifier && !last.modifier) continue; // duplicate words
    // consecutive destination talk merges into one stop
    if (last && s.action === "stop" && last.action === "stop") {
      last.landmark = last.landmark ?? s.landmark;
      last.modifier = s.modifier ?? last.modifier;
      last.text = ["STOP", s.text.replace(/^STOP\s*/, ""), (last.landmark ?? s.landmark ?? "").toUpperCase()]
        .filter((p, i, a) => p && a.indexOf(p) === i)
        .join(" ");
      continue;
    }
    steps.push(s);
    last = s;
  }
  return steps;
}

const SYSTEM_PROMPT = `You translate Indian customer voice directions into ordered route steps for a delivery driver. Reply ONLY with JSON: {"steps":[{"action":"straight|left|right|uturn|stop","modifier":"100m|1st|3 ghar|","landmark":"Gupta Dental|","text":"<=6 English words like 'RIGHT after 100m'"}]}. The driver reads English; keep card text in simple English. Order steps as spoken.`;

/** The line spoken aloud for a step, in simple English. */
export function spokenText(step: Step): string {
  const m = step.modifier?.match(/(\d+(?:\.\d+)?)\s*(m|km)/i);
  const d = m ? (m[2].toLowerCase() === "km" ? `${m[1]} kilometers` : `${m[1]} meters`) : undefined;
  switch (step.action) {
    case "left":
    case "right":
      if (d) return `Turn ${step.action} after ${d}`;
      if (step.modifier) {
        const ord = step.modifier.replace(/pehla|pehli|pahla/i, "1st").replace(/dusra/i, "2nd").replace(/tesra|teesra/i, "3rd");
        return `Take the ${ord} ${step.action}`;
      }
      return `Turn ${step.action}`;
    case "straight":
      return d ? `Go straight for ${d}` : "Go straight";
    case "uturn":
      return "Take a U turn";
    case "stop":
      return step.landmark ? `Stop at ${step.landmark}` : "You have arrived";
  }
}

/** Tier 2: LLM when a key exists; falls back to tier 1 on any failure. */
export async function translateToSteps(transcript: string): Promise<{ steps: Step[]; tier: "llm" | "parser" }> {
  const key = process.env.OPENAI_API_KEY;
  const baseUrl = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  if (key) {
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: transcript },
          ],
          response_format: { type: "json_object" },
          temperature: 0,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const data = await res.json();
        const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
        if (Array.isArray(parsed.steps) && parsed.steps.length > 0) {
          return { steps: parsed.steps as Step[], tier: "llm" };
        }
      }
    } catch {
      // fall through to parser
    }
  }
  return { steps: parseSteps(transcript), tier: "parser" };
}
