// Says whether a lesson is good enough to show, and names each problem with its place.
import { join } from "node:path";
import { loadLesson } from "../lesson.js";
import { splitSentences } from "../live/beats.js";
import { doubtfulAbbreviations, unexplainedAbbreviations } from "./abbreviations.js";
import { claimsWithoutSource, doubtfulClaims, inventedWithoutNote, unknownSources } from "./claims.js";
import { lookInChrome } from "./look-in-chrome.js";
import { brokenScene, cutOffPictures, notInScene, samePictures } from "./pictures.js";
import { textsOfLesson } from "./texts-of-lesson.js";

const USUALLY_MOST_STEPS = 7;
const MOST_WORDS = 25;
const WORDS_TO_RECOGNIZE = 6;

function placedBeats({ steps, asides }) {
  const placed = (name) => (beats, i) => beats.map((beat, j) => ({ ...beat, place: `${name} ${i + 1}, sentence ${j + 1}` }));
  return [...steps.flatMap(placed("step")), ...asides.map(({ beats }) => beats).flatMap(placed("aside"))];
}

const unknownFocus = ({ lesson }) => placedBeats(lesson).flatMap(({ focus, place }) =>
  (focus ?? []).filter((part) => !Object.hasOwn(lesson.parts, part))
    .map((part) => ({ place, message: `focus names "${part}", which is not one of the parts.` })));

const unknownControls = ({ lesson }) => [{ show: lesson.start, place: "start" }, ...placedBeats(lesson)].flatMap(({ show, place }) =>
  Object.keys(show ?? {}).filter((control) => !Object.hasOwn(lesson.controls, control))
    .map((control) => ({ place, message: `show sets "${control}", which is not one of the controls.` })));

const unusuallyManySteps = ({ lesson: { steps } }) => (steps.length > USUALLY_MOST_STEPS
  ? [{ place: "steps", message: `There are ${steps.length}, and usually ${USUALLY_MOST_STEPS} are the most. Is the picture still calm at the end, and does each step belong to the same topic?` }] : []);

const wordsIn = (sentence) => sentence.split(" ").filter((word) => /[\p{L}\p{N}]/u.test(word));

const longSentences = ({ lesson, language }) => placedBeats(lesson).flatMap(({ text, place }) =>
  splitSentences(text, language).map(wordsIn).filter((words) => words.length > MOST_WORDS)
    .map((words) => ({ place, message: `The sentence has ${words.length} words, ${MOST_WORDS} are the most: "${words.slice(0, WORDS_TO_RECOGNIZE).join(" ")} …"` })));

const isSource = ({ title, url }) => Boolean(title) && /^https?:$/.test(URL.parse(url)?.protocol);

function missingSources({ lesson: { sources } }) {
  if (!sources.length) return [{ place: "sources", message: "There are none." }];
  return sources.flatMap((source, i) => (isSource(source) ? [] : [{ place: `source ${i + 1}`, message: "It needs a title and a web address." }]));
}

/** Without these no rule can read the lesson. */
function unreadable(lesson) {
  const isText = (value) => typeof value === "string" && value.trim() !== "";
  return [
    ...(isText(lesson.title) ? [] : [{ place: "title", message: "There is none." }]),
    ...placedBeats(lesson).flatMap(({ text, focus, place }) => [
      ...(isText(text) ? [] : [{ place, message: "It has no text." }]),
      ...(focus === undefined || focus === null || Array.isArray(focus) ? [] : [{ place, message: "focus has to be a list of parts." }]),
    ]),
  ];
}

const RULES = [
  unknownFocus, unknownControls, longSentences, missingSources, unknownSources, unexplainedAbbreviations, claimsWithoutSource,
  inventedWithoutNote, brokenScene, notInScene, samePictures, cutOffPictures,
];
const QUESTIONS = [unusuallyManySteps, doubtfulClaims, doubtfulAbbreviations];

/**
 * Returns the `problems` with their places, the `questions` only somebody who reads the lesson can answer, and
 * the files with `pictures`: every step and aside in dark, light and on a phone, and every sentence. `look` opens the lesson in Chrome.
 */
export async function checkLesson(lessonFile, { outFolder = "dist", look = lookInChrome } = {}) {
  const { lesson, language } = await loadLesson(lessonFile);
  const gaps = unreadable(lesson);
  if (gaps.length) return { problems: gaps, questions: [], pictures: [] };

  const seen = await look(lessonFile, { picturesFolder: join(outFolder, `${lesson.id}.${language.code}.pictures`) });
  const material = { lesson, language, texts: textsOfLesson(lesson, seen.textsInPictures), ...seen };
  const ask = (rules) => rules.flatMap((rule) => rule(material));
  return { problems: ask(RULES), questions: ask(QUESTIONS), pictures: seen.pictures };
}
