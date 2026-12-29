import assert from "node:assert/strict";
import { test } from "node:test";
import { numberInWords, toSpeech } from "../languages/de/speech.js";

test("German numbers are written out", () => {
  const cases = { 0: "null", 1: "eins", 7: "sieben", 12: "zwölf", 21: "einundzwanzig", 30: "dreissig", 101: "einhunderteins", 125: "einhundertfünfundzwanzig", 1984: "neunzehnhundertvierundachtzig", 2026: "zweitausendsechsundzwanzig", 36400: "sechsunddreissigtausendvierhundert", "07": "null sieben" };
  for (const [digits, words] of Object.entries(cases)) assert.equal(numberInWords(digits), words);
});

test("German sentences are written the way they are spoken", () => {
  assert.equal(toSpeech("Ein Betrieb fragt seine KI: Wer wartet, wenn Pumpe 7 ausfällt?"), "Ein Betrieb fragt seine K.I.: Wer wartet, wenn Pumpe sieben ausfällt?");
  assert.equal(toSpeech("Aus EQ-07 wird Pumpe 7."), "Aus E Ku null sieben wird Pumpe sieben.");
  assert.equal(toSpeech("Etwa 3.5 % von 1'200."), "Etwa drei Komma fünf Prozent von zwölfhundert.");
  assert.equal(toSpeech("«Fertigt» gilt nur für Maschinen."), "Fertigt gilt nur für Maschinen.");
  assert.equal(toSpeech("Die NASA und die KI-Firma."), "Die NASA und die K.I.-Firma.");
});
