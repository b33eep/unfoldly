// A tour leads through a large topic: its file names the chapters in order, and each chapter is a file with its scenes.
import { existsSync } from "node:fs";
import { loadLanguage } from "./languages.js";
import { importLessonFile, toFileUrl } from "./lesson.js";

/** What a chapter and a scene may leave out. */
const CHAPTER_DEFAULTS = { sources: [] };
const SCENE_DEFAULTS = { start: {}, words: {}, parts: {}, controls: {}, sentences: [] };

/** A lesson has steps, a tour has chapters. */
export const isTour = async (lessonFile) => Array.isArray((await importLessonFile(toFileUrl(lessonFile))).chapters);

const isText = (value) => typeof value === "string" && value.trim() !== "";
const missing = (names, thing) => names.filter((name) => !isText(thing[name])).map((name) => `It has no ${name}.`);

/** Loads a chapter as far as possible. Its `place` is what its author finds it by. One that cannot be read has a `reason` in place of its scenes. */
async function loadChapter({ file: path, ...planned }, number, tourFile) {
  const chapter = { ...planned, place: isText(planned.id) ? `chapter ${number} (${planned.id})` : `chapter ${number}` };
  if (!isText(path)) return { ...chapter, reason: "It names no file." };
  const file = new URL(path, tourFile);
  if (!existsSync(file)) return { ...chapter, reason: `There is no file "${path}".` };
  try {
    const { scenes = [], ...told } = await importLessonFile(file);
    return {
      ...CHAPTER_DEFAULTS, ...told, ...chapter,
      scenes: scenes.map((scene) => ({ ...SCENE_DEFAULTS, ...scene, scene: isText(scene.scene) ? new URL(scene.scene, file) : undefined })),
    };
  } catch (error) {
    return { ...chapter, reason: `It cannot be read: ${error.message}` };
  }
}

function problemsOfScene({ sentences, scene, ...rest }) {
  const silent = sentences.flatMap(({ text }, i) => (isText(text) ? [] : [`Sentence ${i + 1} has no text.`]));
  return [...missing(["id", "title"], rest), ...(scene ? [] : ["It has no scene."]), ...(sentences.length ? silent : ["It has no sentences."])];
}

function problemsOfChapter(chapter) {
  const at = (place) => (message) => ({ place, message });
  const own = missing(["id", "title"], chapter).map(at(chapter.place));
  if (chapter.reason) return [...own, at(chapter.place)(chapter.reason)];
  if (!chapter.scenes.length) return [...own, at(chapter.place)("It has no scenes.")];
  return [...own, ...chapter.scenes.flatMap((scene, i) => problemsOfScene(scene).map(at(`${chapter.place}, scene ${i + 1}`)))];
}

const problemsOfTour = ({ chapters, ...tour }) => [
  ...missing(["id", "title"], tour).map((message) => ({ place: "tour", message })),
  ...(chapters.length ? chapters.flatMap(problemsOfChapter) : [{ place: "tour", message: "It has no chapters." }]),
];

/** Loads a tour with its language, and its chapters as far as possible. The `scene` of each scene is the address of what draws it. */
async function loadTour(tourFile, { languages } = {}) {
  const file = toFileUrl(tourFile);
  const { chapters: planned, ...tour } = await importLessonFile(file);
  const chapters = await Promise.all(planned.map((chapter, i) => loadChapter(chapter, i + 1, file)));
  return { tour: { subtitle: "", ...tour, chapters }, language: await loadLanguage(tour.language, { folder: languages }) };
}

/** Loads a tour, and throws when something is missing that telling it needs. */
export async function loadAndRequireTellableTour(tourFile, options) {
  const loaded = await loadTour(tourFile, options);
  const problems = problemsOfTour(loaded.tour).map(({ place, message }) => `  ${place}: ${message}`);
  if (problems.length) throw new Error(["The tour cannot be told.", ...problems].join("\n"));
  return loaded;
}
