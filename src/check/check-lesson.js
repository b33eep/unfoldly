// Says whether a lesson or a tour is good enough to show, and names each problem with its place.
import { join } from "node:path";
import { buildLesson } from "../build/build-lesson.js";
import { chaptersToLookAt, loadChapters, problemsOfChapters } from "../chapters.js";
import { loadLesson } from "../lesson.js";
import { isFromOwnMaterial } from "../own-material.js";
import { isTour } from "../tour.js";
import { checkTour } from "./check-tour.js";
import { judge } from "./judge.js";
import { lookInChrome } from "./look-in-chrome.js";
import { problemsOfOwnMaterial } from "./own-material.js";
import { unreadableSentences } from "./sentences.js";
import { replaceOverviewOfTour } from "./sheets.js";
import { textsOfLesson } from "./texts-of-lesson.js";
import { unreadableTrials } from "./trials.js";

const USUALLY_MOST_STEPS = 7;
const USUALLY_MOST_CHAPTERS = 5;

const unusuallyManySteps = ({ lesson: { steps } }) => (steps.length > USUALLY_MOST_STEPS
  ? [{ place: "steps", message: `There are ${steps.length}, and usually ${USUALLY_MOST_STEPS} are the most. Is the picture still calm at the end, and does each step belong to the same topic?` }] : []);

const unusuallyManyChapters = ({ lesson: { deeper } }) => (deeper.length > USUALLY_MOST_CHAPTERS
  ? [{ place: "chapters", message: `There are ${deeper.length}, and usually ${USUALLY_MOST_CHAPTERS} are the most. Is each of them needed?` }] : []);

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
    ...unreadableSentences(lesson),
    ...unreadableTrials(lesson),
  ];
}

/** Looks at one lesson of a page. `isOwnMaterial` says whether anything in that page is from material of one's own. */
async function checkAlone(lessonFile, { lesson, language }, { outFolder, look, isOwnMaterial }) {
  const gaps = unreadable(lesson);
  if (gaps.length) return { problems: gaps, questions: [], pictures: [] };

  // The questions of the chapters take room from the picture. A chapter whose scene breaks must not hide this lesson.
  const page = (options) => buildLesson(lessonFile, { ...options, onlyListsChapters: true });
  const seen = await look(lesson, { pages: [page], picturesFolder: join(outFolder, `${lesson.id}.${language.code}.pictures`) });
  return judge({ lesson: { ...lesson, isFromOwnMaterial: isOwnMaterial }, language, texts: textsOfLesson(lesson, seen.textsInPictures), ...seen }, [unusuallyManySteps, unusuallyManyChapters]);
}

/** Checks a lesson and every chapter it names. */
async function checkWithChapters(lessonFile, { outFolder, look }) {
  const overview = await loadLesson(lessonFile);
  const chapters = await loadChapters(overview);
  const lessons = [overview, ...chapters.filter(({ reason }) => !reason)].map(({ lesson }) => lesson);
  const options = { outFolder, look, isOwnMaterial: isFromOwnMaterial(lessons) };
  const own = await checkAlone(lessonFile, overview, options);

  const ownMaterial = problemsOfOwnMaterial({
    saysSo: lessons.some((lesson) => lesson.isFromOwnMaterial), sources: lessons.flatMap(({ sources }) => sources),
    place: "isFromOwnMaterial", isIncomplete: chapters.some(({ reason }) => reason),
  });

  const inside = [];
  // One after the other: each look takes several tabs of Chrome.
  for (const chapter of chaptersToLookAt(overview, chapters)) {
    const withChapter = (found) => found.map(({ place, message }) => ({ place: `${chapter.place}, ${place}`, message }));
    const { problems, questions, pictures } = await checkAlone(chapter.file, chapter, options);
    inside.push({ problems: withChapter(problems), questions: withChapter(questions), pictures });
  }
  return {
    problems: [...own.problems, ...ownMaterial, ...problemsOfChapters(overview, chapters), ...inside.flatMap(({ problems }) => problems)],
    questions: [...own.questions, ...inside.flatMap(({ questions }) => questions)],
    pictures: [...own.pictures, ...inside.flatMap(({ pictures }) => pictures)],
  };
}

/**
 * Checks a lesson with its chapters, or a tour. Returns the `problems` with their places, the `questions` only somebody who reads
 * it can answer, and the files with `pictures`: every step, aside or scene in dark, light and on a phone, and every sentence, in
 * a folder for each lesson and each chapter of a tour. With `onlyChapter`, the id of one, nothing else of a tour is looked at. `look` opens a page in Chrome, and `compare` puts the scenes of a whole tour on sheets there.
 */
export async function checkLesson(lessonFile, { outFolder = "dist", onlyChapter, look = lookInChrome, compare = replaceOverviewOfTour } = {}) {
  if (await isTour(lessonFile)) return checkTour(lessonFile, { outFolder, onlyChapter, look, compare });
  return checkWithChapters(lessonFile, { outFolder, look });
}
