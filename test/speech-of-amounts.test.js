import assert from "node:assert/strict";
import { test } from "node:test";
import { loadLanguage } from "../src/languages.js";

const PARTS = {
  de: { signs: ["", "CHF ", "Fr. ", "€ ", "$"], sizes: ["", " Mio.", " Mrd.", " Millionen"], units: ["", " %", " km", " m²", " kWh", " °C", " €"], grouped: ["1'200", "1'234.50", "300.000", "1.250.000,5"] },
  en: { signs: ["", "$", "€", "£"], sizes: ["", " million", " trillion", "K", "M", "B", "bn"], units: ["", "%", " km", " m²", " kWh", " °C", " mph"], grouped: ["1,200", "1,234.50", "300,000", "1,250,000.5"] },
};
const NUMBERS = ["0", "1", "7", "20", "100", "1500", "2026", "0.125", "3.5", "2.80", "10–20", "007", "1.2.3", "1,2,3"];
const AROUND = [["Etwa ", " davon."], ["±", " > 5"], ["5 - ", " = 2"], ["(", ")"], ["", ""]];

for (const [code, { signs, sizes, units, grouped }] of Object.entries(PARTS)) {
  test(`no digit and no sign of an amount reaches the voice: ${code}`, async () => {
    const { toSpeech } = await loadLanguage(code);
    const left = [];
    for (const sign of signs) for (const number of [...NUMBERS, ...grouped]) for (const size of sizes) for (const unit of sign ? [""] : units) for (const [before, after] of AROUND) {
      const written = before + sign + number + size + unit + after;
      const spoken = toSpeech(written);
      if (/[\p{N}\p{S}%²³–\uE000]/u.test(spoken)) left.push(`${written} → ${spoken}`);
    }
    assert.deepEqual(left, []);
  });
}
