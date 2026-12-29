import assert from "node:assert/strict";
import { test } from "node:test";
import { loadLanguage } from "../src/languages.js";
import { splitSentences, toBeats } from "../src/live/beats.js";

const [german, english] = await Promise.all(["de", "en"].map((code) => loadLanguage(code)));

test("text is split at the ends of sentences and numbers stay whole", () => {
  assert.deepEqual(splitSentences("Pump 7 is still. Who waits? About 3.5 days.", english), ["Pump 7 is still.", "Who waits?", "About 3.5 days."]);
  assert.deepEqual(splitSentences("Nur Presse 2. Ärzte warten. «Weber» auch.", german), ["Nur Presse 2.", "Ärzte warten.", "«Weber» auch."]);
});

test("a period inside a sentence does not end it, as its language says", () => {
  assert.deepEqual(splitSentences("Maschinen, z. B. Pumpen, warten seit dem 3. Mai. Dr. Weber nicht.", german), ["Maschinen, z. B. Pumpen, warten seit dem 3. Mai.", "Dr. Weber nicht."]);
  assert.deepEqual(splitSentences("Ask Dr. Weber, e.g. Monday. No. That is wrong.", english), ["Ask Dr. Weber, e.g. Monday.", "No.", "That is wrong."]);
  for (const [sentence, language] of [
    ["The U.S. Federal Reserve raises rates.", english], ["E.g. Pumps wait.", english], ["See No. 7 and Fig. 2.", english],
    ["Um 500 v. Chr. lebten dort Menschen.", german], ["Ca. 30 % davon fehlen.", german], ["Z. B. Pumpen warten.", german], ["Der 2. Weltkrieg endete 1945.", german],
    ["John F. Kennedy spoke in 1961.", english], ["On Dec. 7, 1941, it began.", english], ["See p. 5 of it.", english], ["Siehe S. 5 im Buch.", german],
    ["Brot kostet Fr. 2.80 pro Stück.", german], ["Die Frage «Wer wartet?» hat keine Antwort.", german], ["\"Who waits?\" asks the AI.", english],
  ]) assert.deepEqual(splitSentences(sentence, language), [sentence]);
  assert.deepEqual(splitSentences("Er starb 44 v. Chr. Danach kam Augustus.", german), ["Er starb 44 v. Chr.", "Danach kam Augustus."]);
});

test("a sentence can begin with a number, and a line break does not end one", () => {
  assert.deepEqual(splitSentences("Prices rose in 2021. 2022 was worse.", english), ["Prices rose in 2021.", "2022 was worse."]);
  assert.deepEqual(splitSentences("Weber wartet auf die\nPumpe. 3 neue Aufträge kommen.", german), ["Weber wartet auf die Pumpe.", "3 neue Aufträge kommen."]);
});

test("sentences of a language nobody thought of are split too", () => {
  const spanish = { code: "es", periodsInside: null };
  assert.deepEqual(splitSentences("La bomba 7 falla. ¿Quién espera? ¡Keller! Nadie más.", spanish), ["La bomba 7 falla.", "¿Quién espera?", "¡Keller!", "Nadie más."]);
});

test("picture and focus belong to the first sentence", () => {
  assert.deepEqual(toBeats({ say: "One. Two.", show: '{"view":5}', focus: "rule,pump" }, english), [{ text: "One.", show: { view: 5 }, focus: ["rule", "pump"] }, { text: "Two." }]);
});
