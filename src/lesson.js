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

/** Everything a lesson tells: its steps, then what it has prepared beside them. */
export const tellings = ({ steps, asides }) => [...steps, ...asides.map(({ beats }) => beats)];
