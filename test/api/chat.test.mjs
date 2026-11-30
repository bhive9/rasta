// Unit test for the Gemini translation used by /api/chat.
// Run via: npm test
import { test, mock } from "node:test";
import assert from "node:assert";

const STEPS_JSON = {
  steps: [
    { action: "straight", text: "STRAIGHT", speak: "Go straight" },
    { action: "right", text: "1st RIGHT", speak: "Take the first right", landmark: "roundabout" },
    { action: "stop", text: "STOP at GUPTA DENTAL", speak: "Stop at Gupta Dental", landmark: "Gupta Dental" },
  ],
};

test("geminiTranslate asks Google's LLM with the api key and parses steps", async () => {
  const calls = [];
  mock.method(globalThis, "fetch", async (url, opts) => {
    calls.push({ url: String(url), opts });
    return new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(STEPS_JSON) }] } }] }),
      { status: 200 }
    );
  });
  const { chatWithGemini } = await import("../../lib/chat.ts");

  const out = await chatWithGemini(
    "Go straight, take the first right, stop at Gupta Dental",
    "steps",
    "g-key"
  );

  assert.deepStrictEqual(out, STEPS_JSON);
  assert.ok(calls[0].url.includes("generativelanguage.googleapis.com"), calls[0].url);
  assert.ok(calls[0].url.includes("gemini"), calls[0].url);
  assert.strictEqual(calls[0].opts.headers["x-goog-api-key"], "g-key");
  const body = JSON.parse(calls[0].opts.body);
  assert.ok(JSON.stringify(body).includes("Go straight, take the first right"), "transcript must be in the prompt");
});

test("geminiTranslate handles the driver ping mode", async () => {
  mock.method(globalThis, "fetch", async () =>
    new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"landmark":"IDFC Bank"}' } ] } }] }),
      { status: 200 }
    )
  );
  const { chatWithGemini } = await import("../../lib/chat.ts");
  const out = await chatWithGemini("Mere left pe IDFC bank hai", "ping", "g-key");
  assert.deepStrictEqual(out, { landmark: "IDFC Bank" });
});

test("geminiTranslate without a key reports keyMissing; errors report failed", async () => {
  const mod = await import("../../lib/chat.ts");
  const out = await mod.chatWithGemini("x", "steps", undefined);
  assert.deepStrictEqual(out, { keyMissing: true });

  mock.method(globalThis, "fetch", async () => new Response("{}", { status: 500 }));
  const bad = await mod.chatWithGemini("x", "steps", "g-key");
  assert.deepStrictEqual(bad, { failed: true });
});
