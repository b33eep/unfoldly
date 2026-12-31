// Finds numbers that somebody could want to look up, and looks at the sources for them.
import { isOwnFile } from "../own-material.js";
import { withoutNames } from "./names.js";

// A digit inside a name, such as in CO2, EQ-07 or 3D, is no amount. In "mid-1980s" it is one.
const AMOUNT_IN_DIGITS = /(?<![\p{L}\p{N}_]|(?<!\p{L})\p{Lu}[\p{L}\p{N}]*-)\p{N}(?:[.,'’]?\p{N})*(?!\p{N}|[DG](?![\p{L}\p{N}]))/gu;
const WHAT_IS_COUNTED = /^[\s-]?(?:[%‰]|°\p{L}?|\p{L}[\p{L}/]*[²³]?)/u;
const CURRENCY_BEFORE = /[$€£]$/;
const GROUPING = /(?<=\p{N})[.,'’](?=\p{N}{3}(?!\p{N}))/gu;

const NO_CLAIM = "the words under invented if they are made up, under names if they are a name";
const WHAT_TO_DO = {
  sentence: `Put the title of one under source, or ${NO_CLAIM}.`,
  picture: `Say it in a sentence that has one, name one for the whole picture under pictureSource, or put ${NO_CLAIM}.`,
  other: `Say it in a sentence that has one, or put ${NO_CLAIM}.`,
};

const isKnownSource = (source, { sources }) => sources.some(({ title }) => title === source);

/** Every number in a text, alone and together with what it counts, the way the voice says both. So "2 %" is "two percent". */
function amountsIn(text, patterns, { toSpeech }) {
  const spoken = (words) => toSpeech(words.replace(GROUPING, "")).toLowerCase().trim();
  return patterns.flatMap((pattern) => [...text.matchAll(pattern)].map(({ 0: written, index }) => {
    const [currency] = text.slice(0, index).match(CURRENCY_BEFORE) ?? [];
    const [counted = ""] = currency ? [] : text.slice(index + written.length).match(WHAT_IS_COUNTED) ?? [];
    const inFull = `${currency ?? ""}${written}${counted}`.trim();
    return { written: written.trim(), inFull, alone: spoken(written), whole: spoken(inFull) };
  }));
}

/** Compares a number with the sentences that have a source: it is "said", said about something else ("elsewhere", with that sentence), or "never". */
function comparerWithSources({ lesson, texts, language }) {
  const patterns = [AMOUNT_IN_DIGITS, language.amountWords, language.smallNumberWords];
  const said = texts.filter(({ source }) => source && isKnownSource(source, lesson)).flatMap(({ text, place }) => amountsIn(text, patterns, language).map((amount) => ({ ...amount, place })));
  return ({ alone, whole }) => {
    const sameNumber = said.filter((other) => other.alone === alone);
    // "2180 kilometers an hour" says "2,180 km/h". A number that counts nothing, on one side or the other, is mostly a year.
    const isSame = (other) => whole === alone || other.whole === other.alone || whole === other.whole || whole.startsWith(`${other.whole} `);
    if (sameNumber.some(isSame)) return { said: "said" };
    return sameNumber.length ? { said: "elsewhere", other: sameNumber[0] } : { said: "never" };
  };
}

/** The numbers in texts without a source of their own, with what the sentences with a source say about them. */
function numbersWithoutSource({ lesson, texts, language }, patterns) {
  const compare = comparerWithSources({ lesson, texts, language });
  const inPicture = new Set();
  return texts.flatMap(({ kind, text, place, source }) => {
    if (source || (kind === "picture" && lesson.pictureSource)) return [];
    return amountsIn(withoutNames(text, [...lesson.invented, ...lesson.names]), patterns, language).flatMap((amount) => {
      const { said, other } = kind === "sentence" ? { said: "never" } : compare(amount);
      // A picture grows, so the same number appears in one step after another.
      if (said === "said" || (kind === "picture" && inPicture.has(amount.whole))) return [];
      if (kind === "picture") inPicture.add(amount.whole);
      return [{ kind, place, said, other, amount: amount.written, inFull: amount.inFull }];
    });
  });
}

/** One problem is enough for a text: its source covers all of its numbers. */
const firstOfEachText = (found) => found.filter(({ place, kind }, i) => kind === "picture" || found.findIndex((other) => other.place === place) === i);

const certainPatterns = ({ amountWords }) => [AMOUNT_IN_DIGITS, amountWords];

export function claimsWithoutSource(material) {
  return firstOfEachText(numbersWithoutSource(material, certainPatterns(material.language)).filter(({ said }) => said === "never"))
    .map(({ kind, place, amount }) => ({ place, message: `"${amount}" has no source. ${WHAT_TO_DO[kind] ?? WHAT_TO_DO.other}` }));
}

/** Only somebody who reads the lesson can tell a claim from a count, and whether two sentences mean the same number. */
export function doubtfulClaims(material) {
  const small = firstOfEachText(numbersWithoutSource(material, [material.language.smallNumberWords]))
    .map(({ place, amount }) => ({ place, message: `"${amount}" has no source. Is it a claim, or does it count what the picture shows?` }));
  const elsewhere = numbersWithoutSource(material, certainPatterns(material.language)).filter(({ said }) => said === "elsewhere")
    .map(({ place, inFull, other }) => ({ place, message: `"${inFull}" is not what ${other.place} says with its source ("${other.inFull}"). Is this number covered?` }));
  return [...small, ...elsewhere];
}

export function unknownSources({ lesson, texts }) {
  const named = [...texts, { source: lesson.pictureSource, place: "pictureSource" }].filter(({ source }) => source && !isKnownSource(source, lesson));
  // Every text in the picture of a scene has the same one.
  return Map.groupBy(named, ({ source, place }) => JSON.stringify([source, place])).values().map(([first]) => first).toArray().map(({ source, place }) => ({ place, message: `"${source}" is not the title of one of the sources.` }));
}

export function inventedWithoutNote({ lesson: { invented, note } }) {
  return invented.length && !note ? [{ place: "note", message: "It has to say what is invented in this lesson." }] : [];
}

const isWebAddress = ({ url }) => /^https?:$/.test(URL.parse(url)?.protocol);
const isSource = (source) => Boolean(source.title) && (isOwnFile(source) || isWebAddress(source));

export function missingSources({ lesson: { sources, scenes } }) {
  // A chapter of a tour can live from what the others have a source for.
  if (!sources.length && !scenes) return [{ place: "sources", message: "There are none." }];
  return sources.flatMap((source, i) => (isSource(source) ? [] : [{ place: `source ${i + 1}`, message: "It needs a title, and a web address as url or the name of a file as file." }]));
}
