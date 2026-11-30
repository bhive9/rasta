// Assert-based self-check for the keyless Hinglish parser.
// Run: npm test
import assert from "node:assert";
import { parseSteps, extractLandmarkPing } from "../lib/steps.ts";

// single instruction
const a = parseSteps("Yaha se 100 meter right le lo");
assert.strictEqual(a.length, 1);
assert.strictEqual(a[0].action, "right");
assert.strictEqual(a[0].text, "RIGHT after 100m");

// long multi-step utterance from the brief
const b = parseSteps(
  "Seedha aate raho, pehla right le lena, ek gol chakkar hoga beech me garden, waha se end pe aajao, Google Maps pe Gupta Dental daal do, waha se 3 ghar chhodke hai"
);
assert.ok(b.length >= 4, `expected >=4 steps, got ${b.length}`);
assert.strictEqual(b[0].action, "straight");
assert.ok(/1st RIGHT/.test(b[1].text), b[1].text);
assert.ok(b.some((s) => s.landmark === "roundabout"));
const stop = b[b.length - 1];
assert.strictEqual(stop.action, "stop");
assert.ok(stop.landmark?.includes("Gupta"), stop.landmark);
assert.ok(/3 ghar/.test(stop.modifier ?? ""), stop.modifier);
assert.ok(/^STOP/.test(stop.text), stop.text);

// driver ping landmark
assert.ok(extractLandmarkPing("Mere left pe IDFC bank hai")?.toLowerCase().includes("idfc"));

// self-correction: latest instruction wins is session-level; parser just parses
assert.strictEqual(parseSteps("nahi nahi, left le lo")[0].action, "left");

console.log("ALL PARSER CHECKS PASS");
