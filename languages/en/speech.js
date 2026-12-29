// Writes numbers, units and short forms the way they are spoken. The speech model drops or misreads some of them otherwise.
// It reads letters such as "AI" and "EQ" right by itself.
import { anyOf, expandAbbreviations, INITIAL, NUMBER_ENDS, NUMBER_STARTS, periodsIn, RANGE, replacePowers, replaceSigns, replaceTimes, unifyNumbers } from "../../src/speech/wording.js";

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const LARGE = [[1e9, "billion"], [1e6, "million"], [1e3, "thousand"], [100, "hundred"]];
const LONGEST_NUMBER = 12;
const IRREGULAR_ORDINALS = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" };

// Each unit with how one of it and how several are said.
const UNITS = {
  "%": ["percent", "percent"], "°C": ["degree Celsius", "degrees Celsius"], "°F": ["degree Fahrenheit", "degrees Fahrenheit"], "°": ["degree", "degrees"],
  "km/s": ["kilometer per second", "kilometers per second"], "km/h": ["kilometer per hour", "kilometers per hour"], mph: ["mile per hour", "miles per hour"],
  "m/s": ["meter per second", "meters per second"], "m/s²": ["meter per second squared", "meters per second squared"],
  km: ["kilometer", "kilometers"], m: ["meter", "meters"], cm: ["centimeter", "centimeters"], mm: ["millimeter", "millimeters"], ft: ["foot", "feet"],
  "km²": ["square kilometer", "square kilometers"], "m²": ["square meter", "square meters"], "cm²": ["square centimeter", "square centimeters"], "mm²": ["square millimeter", "square millimeters"],
  "m³": ["cubic meter", "cubic meters"], "cm³": ["cubic centimeter", "cubic centimeters"], "kg/m³": ["kilogram per cubic meter", "kilograms per cubic meter"],
  kg: ["kilogram", "kilograms"], g: ["gram", "grams"], t: ["ton", "tons"], l: ["liter", "liters"], lb: ["pound", "pounds"],
  kWh: ["kilowatt-hour", "kilowatt-hours"], MW: ["megawatt", "megawatts"], kW: ["kilowatt", "kilowatts"], W: ["watt", "watts"],
  V: ["volt", "volts"], A: ["ampere", "amperes"], Hz: ["hertz", "hertz"], GB: ["gigabyte", "gigabytes"], MB: ["megabyte", "megabytes"],
};
const CALCULATION = { "+": "plus", "=": "equals", "×": "times", "·": "times", "÷": "divided by", "±": "plus or minus", "<": "less than", ">": "greater than", "≈": "about" };
const CENTS = ["cent", "cents"];
const CURRENCIES = { $: ["dollar", "dollars"], "€": ["euro", "euros"], "£": ["pound", "pounds"] };
const SIZES = ["thousand", "million", "billion", "trillion"];
const SHORT_SIZES = { k: "thousand", K: "thousand", m: "million", M: "million", bn: "billion", B: "billion", tn: "trillion", T: "trillion" };
const ABBREVIATIONS = {
  "e.g.": "for example", "i.e.": "that is", "vs.": "versus", "approx.": "approximately",
  "Dr.": "Doctor", "Prof.": "Professor", "Mr.": "Mister", "Mrs.": "Missus", "St.": "Saint",
};
const BEFORE_A_NUMBER = {
  No: "number", Fig: "figure", p: "page", pp: "pages",
  Jan: "January", Feb: "February", Mar: "March", Apr: "April", Jun: "June", Jul: "July", Aug: "August", Sep: "September", Sept: "September", Oct: "October", Nov: "November", Dec: "December",
};
const SHORT_BEFORE_A_NUMBER = `(?<!\\p{L})(${anyOf(Object.keys(BEFORE_A_NUMBER))})\\. ?(?=\\d)`;
/** Periods that do not end a sentence. */
export const periodsInside = periodsIn(Object.keys(ABBREVIATIONS).concat("Ms.", "U.S."), [SHORT_BEFORE_A_NUMBER.replace(" ?(?=", "(?= ?"), INITIAL]);

const NUMBER = `(?:\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)${NUMBER_ENDS}`;
const ONE_OR_TWO_NUMBERS = `${NUMBER_STARTS}(${NUMBER})(?:${RANGE}[$€£]?(${NUMBER}))?`;
const MONEY = new RegExp(`([$€£])${ONE_OR_TWO_NUMBERS}(?:\\s?(${anyOf(SIZES)})|\\s?(bn|tn|m)|(${anyOf(Object.keys(SHORT_SIZES))}))?(?![\\p{L}\\d])`, "gu");
const MEASURE = new RegExp(`(\\b[Aa]n? )?${ONE_OR_TWO_NUMBERS}(?: (${anyOf(SIZES)}))?\\s?(${anyOf(Object.keys(UNITS))})(?![\\p{L}\\d/²³]|\\.M)`, "gu");
const WITH_COMMAS = new RegExp(`${NUMBER_STARTS}\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?${NUMBER_ENDS}`, "g");
const SIGNS = /°C|°F|[%°$€£]/g;
const YEAR = /(?<![\d.,])(?:1[1-9]|20)\d\d(?=s?\b)(?![.,]\d)/g;
const DECADE = /['’]?\b([2-9]0)(?=s\b)/g;
const TIME = { before: /(?:^|\s)(?:at|until|before|after|around) $/i, after: new RegExp(`^(?:(?:${RANGE}| to | and )\\d{1,2}[:.]\\d\\d)? ?[ap]\\.?m\\b`, "i") };
const RATIO = /(?<=\d) ?: ?(?=\d)/g;
const CHAPTER = /(?<![\d.])\d{1,2}(?:\.\d{1,2}){2,}(?![\d.]*\d)/g;
const MONTH_AND_DAY = /\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})(?!\d|,\d{3}|st|nd|rd|th)/g;

function belowHundred(n) {
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : "");
}

const digitByDigit = (digits) => [...digits].map((digit) => ONES[digit]).join(" ");

export function numberInWords(digits) {
  if (/^0\d/.test(digits) || digits.length > LONGEST_NUMBER) return digitByDigit(digits);
  const n = Number(digits);
  const [size, name] = LARGE.find(([least]) => n >= least) ?? [];
  if (!size) return belowHundred(n);
  return `${numberInWords(String(Math.floor(n / size)))} ${name}${n % size ? ` ${numberInWords(String(n % size))}` : ""}`;
}

/** Four digits without a comma or a unit are read in pairs, like a year. */
function yearInWords(digits) {
  const [century, rest] = [Number(digits.slice(0, 2)), Number(digits.slice(2))];
  if (century === 20 && rest < 10) return numberInWords(digits);
  if (rest === 0) return `${belowHundred(century)} hundred`;
  return `${belowHundred(century)} ${rest < 10 ? "oh " : ""}${belowHundred(rest)}`;
}

/** Digits with or without commas and decimals, as an amount and never as a year. */
function writtenNumberInWords(number) {
  const [whole, decimals] = number.replaceAll(",", "").split(".");
  return numberInWords(whole) + (decimals ? ` point ${digitByDigit(decimals)}` : "");
}

function amountInWords({ from, to, size, names, isAttribute }) {
  const isSingular = isAttribute || (from === "1" && !to && !size);
  return [writtenNumberInWords(from), to && `to ${writtenNumberInWords(to)}`, size, names[isSingular ? 0 : 1]].filter(Boolean).join(" ");
}

function moneyInWords({ from, to, size, names }) {
  const [, whole, cents] = /^([\d,]+)\.(\d\d)$/.exec(from) ?? [];
  if (!cents || to || size) return amountInWords({ from, to, size, names });
  return `${amountInWords({ from: whole, names })} and ${amountInWords({ from: String(Number(cents)), names: CENTS })}`;
}

function timeInWords(hour, minute) {
  if (minute === 0) return `${belowHundred(hour)} o'clock`;
  return `${belowHundred(hour)} ${minute < 10 ? "oh " : ""}${belowHundred(minute)}`;
}

const ordinal = (digits) => numberInWords(digits).replace(/[a-z]+$/, (last) => IRREGULAR_ORDINALS[last] ?? `${last.replace(/y$/, "ie")}th`);

function putNumbersIntoWords(text) {
  return text
    .replace(new RegExp(SHORT_BEFORE_A_NUMBER, "gu"), (_, short) => `${BEFORE_A_NUMBER[short]} `)
    .replaceAll("− ", "minus ")
    .replace(RATIO, " to ")
    .replace(/(?<![\d/])(\d) ?\/ ?(\d)(?![\d/])/g, "$1 over $2")
    .replace(/(?<=\d)\/(?=\d)/g, ", ")
    .replace(CHAPTER, (chapter) => chapter.split(".").map(numberInWords).join(" point "))
    .replace(MONEY, (_, sign, from, to, size, spacedSize, shortSize) => moneyInWords({ from, to, size: size ?? SHORT_SIZES[spacedSize ?? shortSize], names: CURRENCIES[sign] }))
    // "a 100 watt bulb", but "100 watts".
    .replace(MEASURE, (_, article, from, to, size, unit) => (article ?? "") + amountInWords({ from, to, size, names: UNITS[unit], isAttribute: Boolean(article) }))
    .replace(WITH_COMMAS, writtenNumberInWords)
    .replace(MONTH_AND_DAY, (_, month, day) => `${month} ${ordinal(day)}`)
    .replace(YEAR, yearInWords)
    .replace(DECADE, (_, tens) => numberInWords(tens))
    .replace(/tys\b/g, "ties")
    .replace(/\b(\d+)(?:st|nd|rd|th)\b/g, (_, digits) => ordinal(digits))
    .replace(/\d+(?:\.\d+)?/g, (number, at, all) => ` ${writtenNumberInWords(number)}${/[a-z]/i.test(all[at + number.length] ?? "") ? " " : ""}`)
    // What no rule knows is still said: a dropped sign would be worse than an odd reading.
    .replace(SIGNS, (sign) => ` ${(UNITS[sign] ?? CURRENCIES[sign])[1]} `)
    .replaceAll(RANGE, " to ");
}

export function toSpeech(text) {
  const written = replaceTimes(unifyNumbers(expandAbbreviations(text.replace(/[«»„“”"]/g, ""), ABBREVIATIONS)), TIME, timeInWords);
  return replacePowers(replaceSigns(putNumbersIntoWords(written), CALCULATION), UNITS, (exponent, isNegative) => `to the power of ${isNegative ? "minus " : ""}${numberInWords(exponent)}`)
    .replace(/\s*&\s*/g, " and ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .trim();
}

/** Units are spoken in full. */
export const unitsInFull = Object.keys(UNITS);
