import assert from "node:assert/strict";
import { test } from "node:test";
import { numberInWords, toSpeech } from "../languages/de/speech.js";

const speaks = (cases) => { for (const [written, spoken] of cases) assert.equal(toSpeech(written), spoken); };

test("German numbers are written out", () => {
  const cases = {
    0: "null", 1: "eins", 7: "sieben", 12: "zwölf", 21: "einundzwanzig", 30: "dreissig", 101: "einhunderteins", 125: "einhundertfünfundzwanzig",
    36400: "sechsunddreissigtausendvierhundert", 1000000: "eine Million", 2500000: "zwei Millionen fünfhunderttausend", 8000000000: "acht Milliarden", "07": "null sieben",
  };
  for (const [digits, words] of Object.entries(cases)) assert.equal(numberInWords(digits), words);
});

test("German years, dates and ranges", () => speaks([
  ["Im Jahr 1984.", "Im Jahr neunzehnhundertvierundachtzig."],
  ["Im Jahr 2026.", "Im Jahr zweitausendsechsundzwanzig."],
  ["Von 10–20 Personen.", "Von zehn bis zwanzig Personen."],
  ["Im Jahr 1969 – 8 Jahre danach.", "Im Jahr neunzehnhundertneunundsechzig – acht Jahre danach."],
  ["In den 1980er-Jahren.", "In den neunzehnhundertachtziger-Jahren."],
  ["Seit dem 1.3.2024, um 14:30 Uhr, 14.30 Uhr und 1:00 Uhr.", "Seit dem ersten März zweitausendvierundzwanzig, um vierzehn Uhr dreissig, vierzehn Uhr dreissig und ein Uhr."],
  ["Zwischen 8:00 und 9:00 Uhr, offen 8:30–17:30 Uhr.", "Zwischen acht Uhr und neun Uhr, offen acht Uhr dreissig bis siebzehn Uhr dreissig."],
  ["Um 500 v. Chr. lebten dort Menschen.", "Um fünfhundert vor Christus lebten dort Menschen."],
]));

test("German ordinals follow their article", () => speaks([
  ["Am 3. Mai und am 21. Juni.", "Am dritten Mai und am einundzwanzigsten Juni."],
  ["Der 1. August ist ein Feiertag.", "Der erste August ist ein Feiertag."],
  ["Das 20. Jahrhundert war laut.", "Das zwanzigste Jahrhundert war laut."],
  ["Im 18. und 19. Jahrhundert.", "Im achtzehnten und neunzehnten Jahrhundert."],
  ["Der 2. Weltkrieg endete 1945.", "Der zweite Weltkrieg endete neunzehnhundertfünfundvierzig."],
  ["Am 01. August.", "Am ersten August."],
  ["In der 2. Hälfte, auf die 3. Stufe.", "In der zweiten Hälfte, auf die dritte Stufe."],
  ["Auf Presse 2. Dann nicht.", "Auf Presse zwei. Dann nicht."],
]));

test("German decimals and grouped numbers", () => speaks([
  ["Etwa 3.5 % von 1'200.", "Etwa drei Komma fünf Prozent von zwölfhundert."],
  ["Nach 1'200.5 Metern.", "Nach zwölfhundert Komma fünf Metern."],
  ["Siehe Nr.5 und die Schritte 1,2,3.", "Siehe Nummer fünf und die Schritte eins, zwei, drei."],
  ["Pumpe 7 125 Mal, und 300 000 Teile.", "Pumpe sieben einhundertfünfundzwanzig Mal, und dreihunderttausend Teile."],
  ["Es gilt 3 + 4 = 7 und 7/8.", "Es gilt drei plus vier gleich sieben und sieben durch acht."],
  ["Im Verhältnis von 1:10 mischen.", "Im Verhältnis von eins zu zehn mischen."],
  ["Es sind 2 500 km, 5 000 Teile und 9 000 000 Einwohner.", "Es sind zweitausendfünfhundert Kilometer, fünftausend Teile und neun Millionen Einwohner."],
  ["Rund 2\u00a0500 oder 300\u202f000 Teile für CHF 1 250.", "Rund zweitausendfünfhundert oder dreihunderttausend Teile für zwölfhundertfünfzig Franken."],
  ["Offen 24/7, im Winter 2024/25.", "Offen vierundzwanzig, sieben, im Winter zweitausendvierundzwanzig, fünfundzwanzig."],
  ["Also 5 - 3 = 2 und 3 · 4 = 12.", "Also fünf minus drei gleich zwei und drei mal vier gleich zwölf."],
  ["Auf ±0.5 mm, wenn 7 > 5 und 3 < 4.", "Auf plus minus null Komma fünf Millimeter, wenn sieben grösser als fünf und drei kleiner als vier."],
  ["Der Massstab ist 1:50.", "Der Massstab ist eins zu fünfzig."],
  ["Rund 300.000 oder 1.250.000 Teile.", "Rund dreihunderttausend oder eine Million zweihundertfünfzigtausend Teile."],
  ["Der Draht ist 0.125 mm dick.", "Der Draht ist null Komma eins zwei fünf Millimeter dick."],
  ["Kapitel 3.2.1 erklärt das.", "Kapitel drei Punkt zwei Punkt eins erklärt das."],
  ["Nach 0.001 Sekunden.", "Nach null Komma null null eins Sekunden."],
]));

test("German units", () => speaks([
  ["Bei -5 °C und 120 km/h.", "Bei minus fünf Grad und einhundertzwanzig Kilometer pro Stunde."],
  ["Nach 1 km und 2,5 m.", "Nach ein Kilometer und zwei Komma fünf Meter."],
  ["Es braucht 3 kWh und kostet 1 €.", "Es braucht drei Kilowattstunden und kostet ein Euro."],
  ["Nur 1 % davon.", "Nur ein Prozent davon."],
  ["Licht legt 300'000 km/s zurück.", "Licht legt dreihunderttausend Kilometer pro Sekunde zurück."],
  ["Noch 20 GB frei.", "Noch zwanzig Giga-Byte frei."],
  ["Auf 20 m² und mit 9.81 m/s².", "Auf zwanzig Quadratmeter und mit neun Komma acht eins Meter pro Sekunde im Quadrat."],
  ["Etwa 20%-30% davon, bei –5 °C.", "Etwa zwanzig Prozent bis dreissig Prozent davon, bei minus fünf Grad."],
  ["Ein Draht mit 1.5 mm² und Luft mit 1,2 kg/m³.", "Ein Draht mit eins Komma fünf Quadratmillimeter und Luft mit eins Komma zwei Kilogramm pro Kubikmeter."],
  ["Ein Nanometer sind 10⁻⁹ m.", "Ein Nanometer sind zehn hoch minus neun Meter."],
  ["Rund 10³ Teile CO₂.", "Rund zehn hoch drei Teile C O zwei."],
  ["Etwa 5–10 km.", "Etwa fünf bis zehn Kilometer."],
]));

test("German amounts in millions and in money", () => speaks([
  ["Vor 1 Mio. Jahren und vor 3 Mio. Jahren.", "Vor eine Million Jahren und vor drei Millionen Jahren."],
  ["Das kostet 1,5 Mio. € oder 2 Mrd. Franken.", "Das kostet eins Komma fünf Millionen Euro oder zwei Milliarden Franken."],
  ["Die Sonne ist 150 Mio. km entfernt.", "Die Sonne ist einhundertfünfzig Millionen Kilometer entfernt."],
  ["Brot kostet Fr. 2.80 oder 3,05 €.", "Brot kostet zwei Franken achtzig oder drei Euro fünf."],
  ["Es kostet CHF 1'234.50, Fr. 20.– oder CHF 20–30.", "Es kostet zwölfhundertvierunddreissig Franken fünfzig, zwanzig Franken oder zwanzig bis dreissig Franken."],
  ["Es waren 5 Mio.", "Es waren fünf Millionen."],
  ["Das kostet CHF 20, € 5 oder $5.", "Das kostet zwanzig Franken, fünf Euro oder fünf Dollar."],
]));

test("German abbreviations", () => speaks([
  ["Ein Betrieb fragt seine KI: Wer wartet, wenn Pumpe 7 ausfällt?", "Ein Betrieb fragt seine K.I.: Wer wartet, wenn Pumpe sieben ausfällt?"],
  ["Aus EQ-07 wird Pumpe 7.", "Aus E Ku null sieben wird Pumpe sieben."],
  ["Die NASA und die KI-Firma.", "Die NASA und die K.I.-Firma."],
  ["Das ist KI.", "Das ist K.I."],
  ["Die EU, die AHV und ein USB-Stecker.", "Die E U, die A H V und ein U S B-Stecker."],
  ["Eine Maschine, z. B. eine Pumpe, d. h. ca. 3 Teile.", "Eine Maschine, zum Beispiel eine Pumpe, das heisst zirka drei Teile."],
  ["Ca. 30 % fehlen. Z. B. Pumpen.", "Zirka dreissig Prozent fehlen. Zum Beispiel Pumpen."],
  ["«Fertigt» gilt nur für Maschinen.", "Fertigt gilt nur für Maschinen."],
  ["Siehe S. 5 und Art. 3.", "Siehe Seite fünf und Artikel drei."],
  ["Forschung & Lehre.", "Forschung und Lehre."],
]));
