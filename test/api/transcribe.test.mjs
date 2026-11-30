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

test("googleTranscribe surfaces Google errors as failed", async () => {
  mock.method(globalThis, "fetch", async () => new Response("{}", { status: 403 }));
  const { googleTranscribe } = await import("../../lib/stt.ts");
  const out = await googleTranscribe(new Blob(["x"]), "test-key");
  assert.deepStrictEqual(out, { failed: true });
});

test("elevenlabsTranscribe posts to Scribe with the api key and parses the text", async () => {
  const calls = [];
  mock.method(globalThis, "fetch", async (url, opts) => {
    calls.push({ url: String(url), opts });
    return new Response(
      JSON.stringify({ language_code: "hin", transcription: { text: "Mere left pe IDFC bank hai" } }),
      { status: 200 }
    );
  });
  const { elevenlabsTranscribe } = await import("../../lib/stt.ts");

  const out = await elevenlabsTranscribe(new Blob(["fakeaudio"], { type: "audio/webm" }), "el-key");

  assert.deepStrictEqual(out, { text: "Mere left pe IDFC bank hai" });
  assert.ok(calls[0].url.includes("api.elevenlabs.io/v1/speech-to-text"), calls[0].url);
  assert.strictEqual(calls[0].opts.headers["xi-api-key"], "el-key");
  const form = calls[0].opts.body; // FormData
  assert.strictEqual(form.get("model_id"), "scribe_v1");
  assert.ok(form.get("file"), "audio file must be attached");
});

test("serverTranscribe prefers ElevenLabs, falls back to Google, else keyMissing", async () => {
  const mod = await import("../../lib/stt.ts");
  const seen = [];
  mock.method(globalThis, "fetch", async (url, opts) => {
    seen.push({ url: String(url), opts });
    const isEleven = String(url).includes("elevenlabs.io");
    const body = isEleven
      ? { transcription: { text: "hello" } }
      : { results: [{ alternatives: [{ transcript: "hello" }] }] };
    return new Response(JSON.stringify(body), { status: 200 });
  });

  // both keys: ElevenLabs wins
  let out = await mod.serverTranscribe(new Blob(["x"]), { elevenlabs: "el", google: "g" });
  assert.deepStrictEqual(out, { text: "hello" });
  assert.ok(seen[0].url.includes("elevenlabs.io"), "ElevenLabs must be tried first");

  // google only
  seen.length = 0;
  out = await mod.serverTranscribe(new Blob(["x"]), { google: "g" });
  assert.deepStrictEqual(out, { text: "hello" });
  assert.ok(seen[0].url.includes("speech.googleapis.com"), "Google must be used when no ElevenLabs key");

  // neither
  out = await mod.serverTranscribe(new Blob(["x"]), {});
  assert.deepStrictEqual(out, { keyMissing: true });
});
