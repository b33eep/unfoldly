// Writes numbers and abbreviations the way they are spoken. The speech model drops or misreads them otherwise.
import { anyOf, expandAbbreviations, INITIAL, NUMBER_ENDS, NUMBER_STARTS, periodsIn, RANGE, replacePowers, replaceSigns, replaceTimes, unifyNumbers } from "../../src/speech/wording.js";

const ONES = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"];
const TENS = ["", "", "zwanzig", "dreissig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig"];
const LARGE = [[1e9, "eine Milliarde", "Milliarden"], [1e6, "eine Million", "Millionen"]];
const LONGEST_NUMBER = 12;
const IRREGULAR_ORDINALS = { 1: "erste", 3: "dritte", 7: "siebte", 8: "achte" };

// Each unit with how one of it and how several are said. The case is unknown here; a sentence that needs another one says so in `spoken`.
const UNITS = {
  "%": ["ein Prozent", "Prozent"], "‰": ["ein Promille", "Promille"], "°C": ["ein Grad", "Grad"], "°": ["ein Grad", "Grad"],
  "€": ["ein Euro", "Euro"], $: ["ein Dollar", "Dollar"], CHF: ["ein Franken", "Franken"], "Fr.": ["ein Franken", "Franken"],
  "km/s": ["ein Kilometer pro Sekunde", "Kilometer pro Sekunde"], "km/h": ["ein Kilometer pro Stunde", "Kilometer pro Stunde"],
  "m/s": ["ein Meter pro Sekunde", "Meter pro Sekunde"], "m/s²": ["ein Meter pro Sekunde im Quadrat", "Meter pro Sekunde im Quadrat"],
  km: ["ein Kilometer", "Kilometer"], m: ["ein Meter", "Meter"], cm: ["ein Zentimeter", "Zentimeter"], mm: ["ein Millimeter", "Millimeter"],
  "km²": ["ein Quadratkilometer", "Quadratkilometer"], "m²": ["ein Quadratmeter", "Quadratmeter"], "cm²": ["ein Quadratzentimeter", "Quadratzentimeter"], "mm²": ["ein Quadratmillimeter", "Quadratmillimeter"],
  "m³": ["ein Kubikmeter", "Kubikmeter"], "cm³": ["ein Kubikzentimeter", "Kubikzentimeter"], "kg/m³": ["ein Kilogramm pro Kubikmeter", "Kilogramm pro Kubikmeter"],
  kg: ["ein Kilogramm", "Kilogramm"], g: ["ein Gramm", "Gramm"], t: ["eine Tonne", "Tonnen"], l: ["ein Liter", "Liter"],
  kWh: ["eine Kilowattstunde", "Kilowattstunden"], MW: ["ein Megawatt", "Megawatt"], kW: ["ein Kilowatt", "Kilowatt"], W: ["ein Watt", "Watt"],
  V: ["ein Volt", "Volt"], A: ["ein Ampere", "Ampere"], Hz: ["ein Hertz", "Hertz"], GB: ["ein Giga-Byte", "Giga-Byte"], MB: ["ein Mega-Byte", "Mega-Byte"],
};
const CALCULATION = { "+": "plus", "=": "gleich", "×": "mal", "·": "mal", "÷": "durch", "±": "plus minus", "<": "kleiner als", ">": "grösser als", "≈": "ungefähr" };
const NUMBERED = { S: "Seite", Art: "Artikel", Kap: "Kapitel" };
const CURRENCIES = ["€", "$", "CHF", "Fr."];
const SIZES = {
  "Mio.": ["eine Million", "Millionen"], Million: ["eine Million", "Millionen"], Millionen: ["eine Million", "Millionen"],
  "Mrd.": ["eine Milliarde", "Milliarden"], Milliarde: ["eine Milliarde", "Milliarden"], Milliarden: ["eine Milliarde", "Milliarden"],
};
const ABBREVIATIONS = {
  "z. B.": "zum Beispiel", "d. h.": "das heisst", "u. a.": "unter anderem", "v. Chr.": "vor Christus", "n. Chr.": "nach Christus", "ca.": "zirka",
  "bzw.": "beziehungsweise", "vgl.": "vergleiche", "Nr.": "Nummer", "Abb.": "Abbildung", "Dr.": "Doktor", "Prof.": "Professor", "St.": "Sankt",
};

// "1'200" and "1'200.50", "300 000" and "2 500 km" (but "Pumpe 7 125 Mal" has two numbers), "300.000" and "1.250.000,5", "20" and "3.5".
const NUMBER = `(?:[1-9]\\d{0,2}(?:['’]\\d{3})+(?:[.,]\\d+)?|(?:[1-9]\\d{1,2}(?: \\d{3})+|[1-9](?: \\d{3}){2,}|[1-9] 000|(?<=(?:${anyOf(CURRENCIES)})\\s?)[1-9] \\d{3}|[1-9] \\d{3}(?=\\s?(?:${anyOf([...Object.keys(SIZES), ...Object.keys(UNITS)])})(?![\\p{L}\\d])))(?:[.,]\\d+)?|[1-9]\\d{0,2}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:[.,]\\d+)?)${NUMBER_ENDS}`;
const AMOUNT = new RegExp(`(?:(${anyOf(CURRENCIES)})\\s?)?${NUMBER_STARTS}(${NUMBER})(?:${RANGE}(${NUMBER}))?(?:\\s?(${anyOf(Object.keys(SIZES))})(?!\\p{L}))?(?:\\s?(${anyOf(Object.keys(UNITS))})(?![\\p{L}\\d/²³]))?`, "gu");

const SIGNS = new RegExp(anyOf(Object.keys(UNITS).filter((unit) => !/[a-z]/i.test(unit))), "g");

// "Der 2. Weltkrieg", "am 3. Mai", "im 18. und 19. Jahrhundert". Without a word before it, only a date or a century counts.
const BEFORE_DER = "[Ii]n|[Aa]n|[Aa]uf|[Mm]it|[Aa]us|[Bb]ei|[Nn]ach|[Ss]eit|[Vv]on|[Vv]or|[Zz]u|[Uu]nter|[Üü]ber|[Hh]inter|[Nn]eben|[Zz]wischen|[Ww]ährend";
const BEFORE_ORDINAL = "[Dd]er|[Dd]ie|[Dd]as|[Dd]em|[Dd]en|[Dd]es|[Ii]m|[Aa]m|[Vv]om|[Zz]um|[Bb]eim|[Zz]ur";
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const DATES = anyOf([...MONTHS, "Jahrhundert", "Jahrtausend"]);
const DATE_IN_DIGITS = /(?<![\d.])(\d{1,2})\.(0?[1-9]|1[0-2])\.(?=\d{4}(?!\d))/g;
const TIME = { before: /(?:^|\s)(?:um|ab|gegen|seit) $/i, after: new RegExp(`^(?:(?:${RANGE}| bis | und )\\d{1,2}[:.]\\d\\d)? Uhr`) };
const RATIO = /(?<=\d) ?: ?(?=\d)/g;
const CHAPTER = /(?<![\d.])\d{1,2}(?:\.\d{1,2}){2,}(?![\d.]*\d)/g;
const ORDINALS = new RegExp(`(?<!\\p{L})(?:((?:${BEFORE_DER}) der|${BEFORE_ORDINAL}) )?(?<!\\d)(\\d{1,2})\\.(?: und (\\d{1,2})\\.)?(?= (\\p{Lu}\\p{L}*))`, "gu");

/** Periods that do not end a sentence. */
export const periodsInside = periodsIn(Object.keys(ABBREVIATIONS).filter((short) => !short.endsWith("Chr.")).concat("Mio.", "Mrd."), [
  "(?<!\\p{L})[vn]\\.(?= ?Chr\\.)",
  "(?<!\\p{L})(?:S|Art|Kap)\\.(?= ?\\d)",
  INITIAL,
  "(?<!\\p{L})Fr\\.(?= ?\\d)",
  `(?<!\\p{L})(?:${BEFORE_ORDINAL}) \\d{1,2}\\.(?= \\p{Lu})`,
  `(?<!\\d)\\d{1,2}\\.(?= (?:${DATES}))`,
]);

// These are read as a word, not letter by letter.
const READ_AS_WORD = new Set(["NASA", "NATO", "AIDS", "UNO", "SIM", "PIN", "RAM"]);

// Found by listening: with spaces between the letters the model spells them clearly, with periods it swallows the words
// around them. Only "KI" needs the periods. A Q is clear only as "Ku".
const SPELLED_WITH_PERIODS = new Set(["KI"]);

function spellOut(letters) {
  if (READ_AS_WORD.has(letters)) return letters;
  if (SPELLED_WITH_PERIODS.has(letters)) return `${[...letters].join(".")}.`;
  return [...letters].map((letter) => (letter === "Q" ? "Ku" : letter)).join(" ");
}

const joined = (n) => (n === 1 ? "ein" : belowMillion(n));

function belowMillion(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return (n % 10 ? `${joined(n % 10)}und` : "") + TENS[Math.floor(n / 10)];
  if (n < 1000) return `${joined(Math.floor(n / 100))}hundert${n % 100 ? belowMillion(n % 100) : ""}`;
  return `${joined(Math.floor(n / 1000))}tausend${n % 1000 ? belowMillion(n % 1000) : ""}`;
}

const digitByDigit = (digits) => [...digits].map((digit) => ONES[digit]).join(" ");

export function numberInWords(digits) {
  if (/^0\d/.test(digits) || digits.length > LONGEST_NUMBER) return digitByDigit(digits);
  const n = Number(digits);
  if (n >= 1100 && n < 2000) return `${belowMillion(Math.floor(n / 100))}hundert${n % 100 ? belowMillion(n % 100) : ""}`;
  const [size, one, several] = LARGE.find(([least]) => n >= least) ?? [];
  if (!size) return belowMillion(n);
  const count = Math.floor(n / size);
  return [count === 1 ? one : `${belowMillion(count)} ${several}`, n % size ? numberInWords(String(n % size)) : ""].join(" ").trim();
}

function wholeAndDecimals(number) {
  const isGroupedByPeriods = /^[1-9]\d{0,2}(?:\.\d{3})+(?:,|$)/.test(number);
  return number.replace(isGroupedByPeriods ? /\./g : /['’ ]/g, "").split(/[.,]/);
}

function writtenNumberInWords(number) {
  const [whole, decimals] = wholeAndDecimals(number);
  return numberInWords(whole) + (decimals ? ` Komma ${digitByDigit(decimals)}` : "");
}

function amountInWords(amount, currency, from, to, size, unit, at, text) {
  const isOne = from === "1" && !to;
  const measure = UNITS[currency ?? unit];
  const [whole, cents] = wholeAndDecimals(from);
  if (cents?.length === 2 && !to && !size && CURRENCIES.includes(currency ?? unit)) {
    return [amountInWords(amount, currency, whole, to, size, unit, at, text), Number(cents) ? belowMillion(Number(cents)) : ""].join(" ").trimEnd();
  }
  const words = [];
  if (isOne && size) words.push(SIZES[size][0]);
  else if (isOne && measure) words.push(measure[0]);
  else words.push(writtenNumberInWords(from), to ? `bis ${writtenNumberInWords(to)}` : "", size ? SIZES[size][1] : "");
  if (measure && (size || !isOne)) words.push(measure[1]);
  const isGluedBefore = /[\p{L}.]$/u.test(text.slice(0, at));
  // "4K" is two words, "1980er" is one.
  const isGluedAfter = /^(?!er(?!\p{L}))\p{L}/u.test(text.slice(at + amount.length));
  return `${isGluedBefore ? " " : ""}${words.filter(Boolean).join(" ")}${isGluedAfter ? " " : ""}`;
}

const timeInWords = (hour, minute) => `${joined(hour)} Uhr${minute ? ` ${belowMillion(minute)}` : ""}`;

function ordinalsInWords(all, before, first, second, noun) {
  if (!before && !new RegExp(`^(?:${DATES})`).test(noun)) return all;
  const ending = /^d(?:er|ie|as)$/i.test(before ?? "") ? "" : "n";
  const inWords = (digits) => (IRREGULAR_ORDINALS[Number(digits)] ?? `${belowMillion(Number(digits))}${digits < 20 ? "te" : "ste"}`) + ending;
  return [before, inWords(first), second && `und ${inWords(second)}`].filter(Boolean).join(" ");
}

export function toSpeech(text) {
  // A space that must not break stands between the groups of one number.
  const written = unifyNumbers(text.replace(/[«»„“”"]/g, "").replace(/(?<=\d)[\u00a0\u202f\u2009](?=\d{3})/g, "'"));
  const inWords = replaceTimes(written, TIME, timeInWords)
    .replace(/(Uhr(?: \p{Ll}+)?) Uhr/gu, "$1")
    .replace(/(?<!\p{L})(S|Art|Kap)\. ?(?=\d)/gu, (_, short) => `${NUMBERED[short]} `)
    .replace(/(?<=\d)\.[–-](?!\d)/g, "")
    .replaceAll("− ", "minus ")
    .replace(DATE_IN_DIGITS, (_, day, month) => `${Number(day)}. ${MONTHS[month - 1]} `)
    .replace(RATIO, " zu ")
    .replace(/(?<![\d/])(\d) ?\/ ?(\d)(?![\d/])/g, "$1 durch $2")
    .replace(/(?<=\d)\/(?=\d)/g, ", ")
    .replace(ORDINALS, ordinalsInWords)
    .replace(CHAPTER, (chapter) => chapter.split(".").map(numberInWords).join(" Punkt "))
    .replace(AMOUNT, amountInWords)
    // What no rule knows is still said: a dropped digit would be worse than an odd reading.
    .replace(/\d+/g, (digits) => ` ${numberInWords(digits)}`)
    .replace(SIGNS, (sign) => ` ${UNITS[sign][1]} `)
    .replaceAll(RANGE, " bis ");
  return expandAbbreviations(replacePowers(replaceSigns(inWords, CALCULATION), UNITS, (exponent, isNegative) => `hoch ${isNegative ? "minus " : ""}${numberInWords(exponent)}`), ABBREVIATIONS)
    .replace(/(?<!\p{L})[A-ZÄÖÜ]{2,5}(?!\p{Ll})/gu, spellOut)
    .replace(/\s*&\s*/g, " und ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/(?<=\p{Lu}\.)\.(?!\.)/gu, "")
    .trim()
    // A sentence can end with an abbreviation, whose period is gone now.
    .replace(/(?<=[\p{L}\d])$/u, text.trimEnd().endsWith(".") ? "." : "");
}

/** Units are spoken in full. */
export const unitsInFull = Object.keys(UNITS);
