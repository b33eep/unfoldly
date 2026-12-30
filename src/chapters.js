// The chapters a lesson names, and whether they can stand in one page with it.
import { existsSync } from "node:fs";
import { loadLesson } from "./lesson.js";

/** In the order of the steps they go deeper into. */
export const inOrderOfSteps = (chapters) => chapters.toSorted((one, other) => one.step - other.step);

/** Loads every chapter as far as possible. Its `place` has its number in the list of the author and its id, which its pictures are named after. One that cannot be read has a `reason` in place of its `lesson` and `language`. */
export function loadChapters({ lesson: { deeper }, file }, options) {
  return Promise.all(deeper.map(async ({ question, step, lesson: path }, i) => {
    const number = `chapter ${i + 1}`;
    const chapter = { number, place: number, question, step };
    if (typeof path !== "string" || !path.trim()) return { ...chapter, reason: "It names no lesson file." };
    try {
      const chapterFile = new URL(path, file);
      if (!existsSync(chapterFile)) return { ...chapter, reason: `There is no file "${path}".` };
      const loaded = await loadLesson(chapterFile, options);
      return { ...chapter, ...loaded, place: loaded.lesson.id ? `${number} (${loaded.lesson.id})` : number };
    } catch (error) {
      return { ...chapter, reason: `It cannot be read: ${error.message}` };
    }
  }));
}

/** The lesson that has the id of this chapter already: the overview or an earlier chapter. */
function ownerOfId(chapter, overview, chapters) {
  const earlier = chapters.slice(0, chapters.indexOf(chapter)).filter(({ reason }) => !reason);
  return [{ ...overview, number: "the overview" }, ...earlier].find(({ lesson: { id } }) => id && id === chapter.lesson.id);
}

/** The chapters that can be looked at. Two with the same id would share a folder for their pictures. */
export const chaptersToLookAt = (overview, chapters) => chapters.filter((chapter) => !chapter.reason && !ownerOfId(chapter, overview, chapters));

function problemsOfLink({ question, step }, { steps }) {
  const isStep = Number.isInteger(step) && step >= 1 && step <= steps?.length;
  return [
    ...(typeof question === "string" && question.trim() ? [] : ["It has no question that leads to it."]),
    // Without steps the overview has a problem of its own.
    ...(isStep || !steps?.length ? [] : [`Its step has to be a number from 1 to ${steps.length}, the step of the overview it goes deeper into.`]),
  ];
}

function problemsOfFile(chapter, overview, chapters) {
  if (chapter.reason) return [chapter.reason];
  const { language, deeper } = chapter.lesson;
  const owner = ownerOfId(chapter, overview, chapters);
  return [
    ...(language === overview.lesson.language ? [] : [`It is in "${language}", and the overview in "${overview.lesson.language}".`]),
    ...(owner ? [`Its id is taken by ${owner.number}.`] : []),
    ...(deeper.length ? ["It has chapters itself. Only the overview can have some."] : []),
  ];
}

export const problemsOfChapters = (overview, chapters) => chapters.flatMap((chapter) =>
  [...problemsOfLink(chapter, overview.lesson), ...problemsOfFile(chapter, overview, chapters)].map((message) => ({ place: chapter.place, message })));

/** Loads a lesson and after it its chapters in order, each with the `question` that leads to it. Throws when they do not fit. */
export async function loadAndRequireFittingChapters(lessonFile, options) {
  const overview = await loadLesson(lessonFile, options);
  const chapters = await loadChapters(overview, options);
  const problems = problemsOfChapters(overview, chapters).map(({ place, message }) => `  ${place}: ${message}`);
  if (problems.length) throw new Error(["The chapters do not fit the lesson.", ...problems].join("\n"));
  return [overview, ...inOrderOfSteps(chapters).map(({ question, ...chapter }) => ({ ...chapter, lesson: { ...chapter.lesson, question } }))];
}
