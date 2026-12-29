// What the languages share when they write numbers and abbreviations the way they are spoken.

/** A pattern for any of these, the longest first. */
export const anyOf = (words) => [...words].sort((a, b) => b.length - a.length).map(RegExp.escape).join("|");

/** "z. B." is also found as "z.B." and, at the start of a sentence, as "Z. B." */
function shortForm(short) {
  const [first, ...rest] = short;
  const eitherCase = `[${first.toLowerCase()}${first.toUpperCase()}]`;
  return `(?<![\\p{L}\\d])${eitherCase}${rest.join("").split(" ").map(RegExp.escape).join("\\s?")}`;
}

const isCapital = (letter) => letter !== letter.toLowerCase();

/** Writes abbreviations out. At the start of a sentence they keep their capital letter. */
export function expandAbbreviations(text, abbreviations) {
  return Object.entries(abbreviations).reduce((result, [short, long]) =>
    result.replace(new RegExp(shortForm(short), "gu"), (found) => (isCapital(found[0]) ? long[0].toUpperCase() + long.slice(1) : long)), text);
}

/** Where a period does not end the sentence: in these abbreviations and in these further patterns. */
export const periodsIn = (abbreviations, patterns) => new RegExp([...abbreviations.map(shortForm), ...patterns].join("|"), "gu");

/** The F in "John F. Kennedy". */
export const INITIAL = "(?<=\\p{Lu}\\p{L}+ )\\p{Lu}\\.(?= \\p{Lu})";

/** Stands between the two numbers of a range such as "5–10" until the range is put into words. */
export const RANGE = "\uE000";
/** A number is found whole or not at all. Without these a pattern could take the 2 out of "20" or the 50 out of "1.50". */
export const NUMBER_STARTS = "(?<!\\d[.,'’]?)";
export const NUMBER_ENDS = "(?!\\d|[.,'’]\\d)";

/** Makes different ways to write a number the same: lowered digits, minus signs, dashes of a range. */
export function unifyNumbers(text) {
  return text
    .replace(/[₀-₉]/g, (digit) => String(digit.charCodeAt(0) - "₀".charCodeAt(0)))
    .replace(/(?<=[A-ZÄÖÜ])-(?=\d)/g, " ")
    .replace(/(?<=\d|\d ?(?:%|°C?|[$€£]|bn|tn|[kKmMBT]))[–-](?=[\d$€£])/g, RANGE)
    // "5 - 3 = 2" is a calculation, "1969 – 8 years later" is not.
    .replace(/(?<=\d) [-–] (?=[\d.,'’ +×÷·−–-]*=)/g, " − ")
    .replace(/(?<=^|[\s(])[-−–](?=[\d$€£])/g, "− ");
}

const RAISED = { "⁰": 0, "¹": 1, "²": 2, "³": 3, "⁴": 4, "⁵": 5, "⁶": 6, "⁷": 7, "⁸": 8, "⁹": 9 };
/** Finds powers such as "³" in "10³ m", says them with `inWords(exponent, isNegative)`, and the unit behind them in the plural. */
export const replacePowers = (text, units, inWords) =>
  text.replace(new RegExp(`(⁻?)([⁰¹²³⁴-⁹]+)(?:\\s?(${anyOf(Object.keys(units))})(?![\\p{L}\\d]))?`, "gu"), (_, minus, raised, unit) =>
    ` ${inWords([...raised].map((digit) => RAISED[digit]).join(""), Boolean(minus))} ${units[unit]?.[1] ?? ""} `);

const HOUR_AND_MINUTE = /(?<![\d:.])([01]?\d|2[0-4])([:.])([0-5]\d)(?!\d|[:.]\d)/g;
/**
 * Finds times of day. "1:50" alone may be a ratio, so a time needs minutes such as "05", a word in front
 * that announces it (`before`) or something behind it that says so (`after`).
 */
export const replaceTimes = (text, { before, after }, inWords) =>
  text.replace(HOUR_AND_MINUTE, (found, hour, separator, minute, at) => {
    const isAnnounced = separator === ":" && (minute.startsWith("0") || before.test(text.slice(0, at)));
    return isAnnounced || after.test(text.slice(at + found.length)) ? inWords(Number(hour), Number(minute)) : found;
  });

/** Puts signs such as + and = into words. */
export const replaceSigns = (text, words) => text.replace(new RegExp(anyOf(Object.keys(words)), "g"), (sign) => ` ${words[sign]} `);
