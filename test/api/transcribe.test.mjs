// Unit test for the ElevenLabs STT used by /api/transcribe.
// Run via: npm test
import { test, mock } from "node:test";
import assert from "node:assert";

test("elevenlabsTranscribe posts to Scribe with the api key and parses the text", async () => {
  const calls = [];
  mock.method(globalThis, "fetch", async (url, opts) => {
    calls.push({ url: String(url), opts });
    return new Response(
      JSON.stringify({ language_code: "eng", text: "Go straight, take the first right" }),
      { status: 200 }
    );
  });
  const { elevenlabsTranscribe } = await import("../../lib/stt.ts");

  const out = await elevenlabsTranscribe(new Blob(["fakeaudio"], { type: "audio/webm" }), "el-key");

  assert.deepStrictEqual(out, { text: "Go straight, take the first right" });
  assert.ok(calls[0].url.includes("api.elevenlabs.io/v1/speech-to-text"), calls[0].url);
  assert.strictEqual(calls[0].opts.headers["xi-api-key"], "el-key");
  const form = calls[0].opts.body; // FormData
  assert.strictEqual(form.get("model_id"), "scribe_v1");
  assert.strictEqual(form.get("language_code"), "eng", "transcription must be requested in English");
  assert.ok(form.get("file"), "audio file must be attached");
});

test("elevenlabsTranscribe without a key reports keyMissing", async () => {
  const { elevenlabsTranscribe } = await import("../../lib/stt.ts");
  const out = await elevenlabsTranscribe(new Blob(["x"]), undefined);
  assert.deepStrictEqual(out, { keyMissing: true });
});

test("elevenlabsTranscribe surfaces API errors as failed", async () => {
  mock.method(globalThis, "fetch", async () => new Response("{}", { status: 403 }));
  const { elevenlabsTranscribe } = await import("../../lib/stt.ts");
  const out = await elevenlabsTranscribe(new Blob(["x"]), "el-key");
  assert.deepStrictEqual(out, { failed: true });
});

test("elevenlabsTranscribe reports empty transcripts as failed", async () => {
  mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ text: "  " }), { status: 200 })
  );
  const { elevenlabsTranscribe } = await import("../../lib/stt.ts");
  const out = await elevenlabsTranscribe(new Blob(["x"]), "el-key");
  assert.deepStrictEqual(out, { failed: true });
});
