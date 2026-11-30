// Unit test for the Google STT fallback used by /api/transcribe.
// Run: node --test test/api/
import { test, mock } from "node:test";
import assert from "node:assert";

test("googleTranscribe calls Google Speech-to-Text with the API key", async () => {
  const calls = [];
  mock.method(globalThis, "fetch", async (url, opts) => {
    calls.push({ url: String(url), opts });
    return new Response(
      JSON.stringify({ results: [{ alternatives: [{ transcript: "Mere left pe IDFC bank hai" }] }] }),
      { status: 200 }
    );
  });
  const { googleTranscribe } = await import("../../lib/stt.ts");

  const out = await googleTranscribe(new Blob(["fakeaudio"], { type: "audio/webm" }), "test-key");

  assert.deepStrictEqual(out, { text: "Mere left pe IDFC bank hai" });
  assert.ok(calls[0].url.includes("speech.googleapis.com"), calls[0].url);
  assert.ok(calls[0].url.includes("key=test-key"), "API key must be sent");
  const body = JSON.parse(calls[0].opts.body);
  assert.strictEqual(body.config.encoding, "WEBM_OPUS");
  assert.strictEqual(body.config.languageCode, "hi-IN");
  assert.ok(body.audio.content.length > 0, "audio content must be sent");
});

test("googleTranscribe without a key reports keyMissing", async () => {
  const { googleTranscribe } = await import("../../lib/stt.ts");
  const out = await googleTranscribe(new Blob(["x"]), undefined);
  assert.deepStrictEqual(out, { keyMissing: true });
});

test("googleTranscribe surfaces Google errors as failed", async () => {
  mock.method(globalThis, "fetch", async () => new Response("{}", { status: 403 }));
  const { googleTranscribe } = await import("../../lib/stt.ts");
  const out = await googleTranscribe(new Blob(["x"]), "test-key");
  assert.deepStrictEqual(out, { failed: true });
});
