// Finds what a reader has to have explained: short forms such as AI, CO2, rpm and U.N., and codes such as EQ-07.
import { withoutNames } from "./names.js";

const DOTTED = /(?:\p{Lu}\.){2,}(?!\p{Lu}\.| ?\p{Lu}\p{Ll})/gu;
const TOKEN = new RegExp(`${DOTTED.source}|(?<=\\p{N}\\s?)\\p{L}+\\/\\p{L}+[²³]?|[\\p{L}\\p{N}_]+(?:-\\p{N}+)*`, "gu");
const NUMBER_BEFORE_UNIT = /^\p{N}+(?=\p{L}{2})/u;
const PLURAL_S = /(?<=\p{Lu}{2})s$/u;
const ROMAN_NUMERAL = /^[IVX]+$/;
const TWO_CAPITALS = /\p{Lu}{2}/u;
const LATER_CAPITAL = /.\p{Lu}/u;
const LETTER_AND_NUMBER = /^\p{Lu}(?:-?\p{N}+)+$/u;
const LATIN_WITHOUT_VOWEL = /^[b-df-hj-np-tv-xz]{2,}$/i;
// Words with a single capital inside are names, such as YouTube and iPad.
const LONGEST_MIXED = 4;
const NAME_LIKE_IPAD = /^\p{Ll}\p{Lu}\p{Ll}{2,}$/u;

// What may be a word or a symbol: "N" on a magnet, "psi" in "15 psi".
const SINGLE_CAPITAL = /(?<![\p{L}\p{N}_.’'°-])\p{Lu}(?![\p{L}\p{N}_’'-]|\.\p{L})(?<word> (?=\p{Ll}))?/gu;
const SHORT_AFTER_NUMBER = /(?<=(?<!\p{L}-?\p{N}*)\p{N}\s?)\p{L}{1,4}(?![\p{L}\p{N}/]|\.\p{L})/gu;
const SHORT_LABEL = /^\p{L}{1,3}$/u;

function isAbbreviation(token) {
  if (ROMAN_NUMERAL.test(token) || NAME_LIKE_IPAD.test(token)) return false;
  const letters = token.replace(/\P{L}/gu, "");
  return token.includes("/") || TWO_CAPITALS.test(letters) || LETTER_AND_NUMBER.test(token)
    || LATIN_WITHOUT_VOWEL.test(token.normalize("NFD")) || (letters.length <= LONGEST_MIXED && LATER_CAPITAL.test(letters));
}

/** What is left of a text without all that needs no explanation: "e.g.", "km/h", "US" and "U.S." */
function withoutFamiliar(text, { periodsInside, familiarShortForms }) {
  const isLetter = (form) => /^\p{L}$/u.test(form);
  const anyOf = (forms) => forms.toSorted((a, b) => b.length - a.length).map((form) => RegExp.escape(form)).join("|");
  const ends = "(?![\\p{L}\\p{N}_²³/]|-\\p{N})";
  // "5 A" is an amount, "A" alone may be anything.
  const forms = `(?<![\\p{L}_]|\\p{L}-)(?:${anyOf(familiarShortForms.filter((form) => !isLetter(form)))})${ends}`;
  const letters = `(?<=\\p{N}\\s?)(?:${anyOf(familiarShortForms.filter(isLetter)) || "(?!)"})${ends}`;
  return (periodsInside ? text.replace(periodsInside, " ") : text)
    .replace(DOTTED, (dotted) => (familiarShortForms.includes(dotted.replaceAll(".", "")) ? " " : dotted))
    .replace(new RegExp(`${forms}|${letters}`, "gu"), " ");
}

const unique = (values) => [...new Set(values)];

function abbreviationsIn(text, language) {
  const tokens = (withoutFamiliar(text, language).match(TOKEN) ?? []).map((token) => token.replace(NUMBER_BEFORE_UNIT, "").replace(PLURAL_S, ""));
  return unique(tokens.filter(isAbbreviation)).filter((short) => !language.familiarShortForms.includes(short));
}

function possibleSymbolsIn({ kind, text }, { invented, names }, language) {
  const rest = withoutFamiliar(withoutNames(text, [...invented, ...names]), language);
  const isWord = (short) => language.shortWords.includes(short);
  const capitals = [...rest.matchAll(SINGLE_CAPITAL)].filter(({ 0: found, groups }) => !(groups.word && isWord(found.trim()))).map(([found]) => found.trim());
  const others = [...(rest.match(SHORT_AFTER_NUMBER) ?? []), ...(kind === "picture" ? rest.match(SHORT_LABEL) ?? [] : [])];
  return unique([...capitals, ...others.filter((short) => capitals.includes(short) || !isWord(short))]).filter((short) => !isAbbreviation(short));
}

const isSaidIn = (words, text) => text.toLowerCase().includes(words.toLowerCase());

/** Names every abbreviation once, at the first place where a reader meets it without knowing what it means. */
export function unexplainedAbbreviations({ lesson, texts, language }) {
  const reported = new Set();
  const problemWith = (short, { place, told }) => {
    const words = lesson.abbreviations[short];
    const isExplanation = words && !abbreviationsIn(words, language).includes(short);
    if (reported.has(short) || (isExplanation && isSaidIn(words, told))) return [];
    reported.add(short);
    return [{
      place,
      message: isExplanation
        ? `"${short}" stands here before "${words}" has been said.`
        : `"${short}" is not explained. Say what it means when it first appears, and put those words under abbreviations.`,
    }];
  };
  return texts.flatMap((met) => {
    const explainedSymbols = possibleSymbolsIn(met, lesson, language).filter((short) => Object.hasOwn(lesson.abbreviations, short));
    return [...abbreviationsIn(withoutNames(met.text, lesson.names), language), ...explainedSymbols].flatMap((short) => problemWith(short, met));
  });
}

/** What only somebody who reads the lesson can judge: whether a symbol is familiar, and whether an explanation explains. */
export function doubtfulAbbreviations({ lesson, texts, language }) {
  const asked = new Set(Object.keys(lesson.abbreviations));
  const symbols = texts.flatMap((met) => possibleSymbolsIn(met, lesson, language).filter((short) => !asked.has(short)).map((short) => {
    asked.add(short);
    return { place: met.place, message: `"${short}" is not explained. Does every reader know it?` };
  }));
  const explained = Object.groupBy(Object.keys(lesson.abbreviations), (short) => lesson.abbreviations[short]);
  const explanations = Object.entries(explained).map(([words, shorts]) => ({ place: "abbreviations", message: `"${words}" explains ${shorts.join(", ")}. Does it say what that means?` }));
  return [...symbols, ...explanations];
}
