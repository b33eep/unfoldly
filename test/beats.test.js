import assert from "node:assert/strict";
import { test } from "node:test";
import { splitSentences, toBeats } from "../src/live/beats.js";

test("text is split at the ends of sentences and numbers stay whole", () => {
  assert.deepEqual(splitSentences("Pump 7 is still. Who waits? About 3.5 days."), ["Pump 7 is still.", "Who waits?", "About 3.5 days."]);
});

test("picture and focus belong to the first sentence", () => {
  assert.deepEqual(toBeats({ say: "One. Two.", show: '{"view":5}', focus: "rule,pump" }), [{ text: "One.", show: { view: 5 }, focus: ["rule", "pump"] }, { text: "Two." }]);
});
