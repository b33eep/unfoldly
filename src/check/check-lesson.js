// Says whether a lesson is good enough to show, and names each problem with its place.
import { join } from "node:path";
import { chaptersToLookAt, loadChapters, problemsOfChapters } from "../chapters.js";
import { loadLesson } from "../lesson.js";
import { splitSentences } from "../live/beats.js";
import { doubtfulAbbreviations, unexplainedAbbreviations } from "./abbreviations.js";
import { claimsWithoutSource, doubtfulClaims, inventedWithoutNote, unknownSources } from "./claims.js";
import { lookInChrome } from "./look-in-chrome.js";
import { brokenScene, cutOffPictures, notInScene, samePictures, tooSmallTexts } from "./pictures.js";
import { placedBeats } from "./tellings.js";
import { textsOfLesson } from "./texts-of-lesson.js";
import { misplacedTrials, trialsOutOfRange, trialsToJudge, trialsWithoutEffect, trialsWithoutQuestion, unreadableTrials } from "./trials.js";

const USUALLY_MOST_STEPS = 7;
const USUALLY_MOST_CHAPTERS = 5;
const MOST_WORDS = 25;
const WORDS_TO_RECOGNIZE = 6;

const unknownFocus = ({ lesson }) => placedBeats(lesson).flatMap(({ focus, place }) =>
  (focus ?? []).filter((part) => !Object.hasOwn(lesson.parts, part))
    .map((part) => ({ place, message: `focus names "${part}", which is not one of the parts.` })));

const unknownControls = ({ lesson }) => [{ show: lesson.start, place: "start" }, ...placedBeats(lesson)].flatMap(({ show, try: trial, place }) =>
  [...Object.keys(show ?? {}).map((control) => ({ control, by: "show sets" })), ...(trial ? [{ control: trial.control, by: "try names" }] : [])]
    .filter(({ control }) => !Object.hasOwn(lesson.controls, control))
    .map(({ control, by }) => ({ place, message: `${by} "${control}", which is not one of the controls.` })));

const unusuallyManySteps = ({ lesson: { steps } }) => (steps.length > USUALLY_MOST_STEPS
  ? [{ place: "steps", message: `There are ${steps.length}, and usually ${USUALLY_MOST_STEPS} are the most. Is the picture still calm at the end, and does each step belong to the same topic?` }] : []);

const unusuallyManyChapters = ({ lesson: { deeper } }) => (deeper.length > USUALLY_MOST_CHAPTERS
  ? [{ place: "chapters", message: `There are ${deeper.length}, and usually ${USUALLY_MOST_CHAPTERS} are the most. Is each of them needed?` }] : []);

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
  const hasEntries = (list) => Array.isArray(list) && list.length > 0;
  const { steps, asides } = lesson;
  if (!hasEntries(steps) || !steps.every(hasEntries)) return [{ place: "steps", message: "There are none, or one of them has no sentences." }];
  const halfWritten = asides.flatMap(({ question, beats }, i) => [
    ...(isText(question) ? [] : [{ place: `aside ${i + 1}`, message: "It has no question." }]),
    ...(hasEntries(beats) ? [] : [{ place: `aside ${i + 1}`, message: "It has no sentences." }]),
  ]);
  if (halfWritten.length) return halfWritten;
  return [
    ...(isText(lesson.id) ? [] : [{ place: "id", message: "There is none." }]),
    ...(isText(lesson.title) ? [] : [{ place: "title", message: "There is none." }]),
    ...placedBeats(lesson).flatMap(({ text, focus, place }) => [
      ...(isText(text) ? [] : [{ place, message: "It has no text." }]),
      ...(focus === undefined || focus === null || Array.isArray(focus) ? [] : [{ place, message: "focus has to be a list of parts." }]),
    ]),
    ...unreadableTrials(lesson),
  ];
}

const RULES = [
  unknownFocus, unknownControls, longSentences, missingSources, unknownSources, unexplainedAbbreviations, claimsWithoutSource,
  inventedWithoutNote, misplacedTrials, trialsWithoutQuestion, trialsOutOfRange, brokenScene, notInScene, samePictures, trialsWithoutEffect, cutOffPictures, tooSmallTexts,
];
const QUESTIONS = [unusuallyManySteps, unusuallyManyChapters, doubtfulClaims, doubtfulAbbreviations, trialsToJudge];

async function checkAlone(lessonFile, { lesson, language }, { outFolder, look }) {
  const gaps = unreadable(lesson);
  if (gaps.length) return { problems: gaps, questions: [], pictures: [] };

  const seen = await look(lessonFile, { picturesFolder: join(outFolder, `${lesson.id}.${language.code}.pictures`) });
  const material = { lesson, language, texts: textsOfLesson(lesson, seen.textsInPictures), ...seen };
  const ask = (rules) => rules.flatMap((rule) => rule(material));
  return { problems: ask(RULES), questions: ask(QUESTIONS), pictures: seen.pictures };
}

/**
 * Checks a lesson and every chapter it names. Returns the `problems` with their places, the `questions` only somebody who reads
 * the lesson can answer, and the files with `pictures`: every step and aside in dark, light and on a phone, and every sentence, in
 * a folder for each lesson. `look` opens a lesson in Chrome.
 */
export async function checkLesson(lessonFile, { outFolder = "dist", look = lookInChrome } = {}) {
  const overview = await loadLesson(lessonFile);
  const chapters = await loadChapters(overview);
  const own = await checkAlone(lessonFile, overview, { outFolder, look });

  const inside = [];
  // One after the other: each look takes several tabs of Chrome.
  for (const chapter of chaptersToLookAt(overview, chapters)) {
    const withChapter = (found) => found.map(({ place, message }) => ({ place: `${chapter.place}, ${place}`, message }));
    const { problems, questions, pictures } = await checkAlone(chapter.file, chapter, { outFolder, look });
    inside.push({ problems: withChapter(problems), questions: withChapter(questions), pictures });
  }
  return {
    problems: [...own.problems, ...problemsOfChapters(overview, chapters), ...inside.flatMap(({ problems }) => problems)],
    questions: [...own.questions, ...inside.flatMap(({ questions }) => questions)],
    pictures: [...own.pictures, ...inside.flatMap(({ pictures }) => pictures)],
  };
}
