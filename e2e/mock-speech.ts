// Playwright init script: replaces Web Speech recognition with a scripted
// mock so e2e tests can drive the voice flow without a real microphone.
// Set window.__transcript before triggering a listen; `["text", 0.2]`
// simulates a low-confidence result, `undefined` simulates failure.
export const MOCK_SPEECH = `
  class FakeRecognition {
    constructor() { this.lang = "hi-IN"; this.interimResults = false; }
    start() {
      this._t = setTimeout(() => this._fire(), 60);
    }
    _fire() {
      clearTimeout(this._t);
      const t = window.__transcript;
      if (t === undefined || t === null) {
        this.onerror && this.onerror({ error: window.__speechError || "not-allowed" });
      } else {
        const [text, conf] = Array.isArray(t) ? t : [t, 0.95];
        this.onresult && this.onresult({ results: [[{ transcript: text, confidence: conf }]] });
      }
      this.onend && this.onend();
    }
    stop() { this._fire(); }
    abort() { this._fire(); }
  }
  window.SpeechRecognition = FakeRecognition;
  window.webkitSpeechRecognition = FakeRecognition;
`;
