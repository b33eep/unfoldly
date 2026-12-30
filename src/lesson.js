import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadLanguage } from "./languages.js";

/** What a lesson may leave out. */
const DEFAULTS = { start: {}, words: {}, parts: {}, controls: {}, abbreviations: {}, invented: [], names: [], asides: [], sources: [], deeper: [] };

/** Loads a lesson file together with its language. The scene is named relative to the lesson. */
export async function loadLesson(lessonFile, { languages } = {}) {
  const file = lessonFile instanceof URL ? lessonFile : pathToFileURL(resolve(lessonFile));
  const lesson = { ...DEFAULTS, ...(await import(file)).default };
  return { lesson, language: await loadLanguage(lesson.language, { folder: languages }), file, scene: new URL(lesson.scene, file) };
}

/** The chapters a lesson names, in the order of the steps they go deeper into. */
export const chaptersInOrder = ({ deeper }) => deeper.toSorted((one, other) => one.step - other.step);

/**
 * Loads a lesson and after it its chapters, each a lesson file of its own with the `question` that leads to it.
 * A chapter has no chapters itself.
 */
export async function loadWithChapters(lessonFile, options) {
  const overview = await loadLesson(lessonFile, options);
  const chapters = await Promise.all(chaptersInOrder(overview.lesson).map(async ({ question, lesson: path }) => {
    const { lesson, ...rest } = await loadLesson(new URL(path, overview.file), options);
    return { ...rest, lesson: { ...lesson, question } };
  }));
  return [overview, ...chapters];
}

/** Everything a lesson tells: its steps, then what it has prepared beside them. */
export const tellings = ({ steps, asides }) => [...steps, ...asides.map(({ beats }) => beats)];
