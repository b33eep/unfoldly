// A tour leads through a large topic: its file names the chapters in order, and each chapter is a file with its scenes. A chapter that `isBeingMade` is planned, and its file may be there half-written.
import { existsSync } from "node:fs";
import { loadLanguage } from "./languages.js";
import { importLessonFile, toFileUrl } from "./lesson.js";
import { withOnlyFileNames } from "./own-material.js";

/** What a chapter and a scene may leave out. */
const CHAPTER_DEFAULTS = { sources: [], abbreviations: {}, invented: [], names: [] };
const SCENE_DEFAULTS = { start: {}, words: {}, parts: {}, controls: {} };

/** A lesson has steps, a tour has chapters. */
export const isTour = async (lessonFile) => Array.isArray((await importLessonFile(toFileUrl(lessonFile))).chapters);

const isText = (value) => typeof value === "string" && value.trim() !== "";
const missing = (names, thing) => names.filter((name) => !isText(thing[name])).map((name) => `It has no ${name}.`);
const listOr = (value) => (Array.isArray(value) ? value : []);

/**
 * Loads a chapter as far as possible. Its `number` stands before its title, and its `place` is what its author finds it by. One that cannot be read has a `reason` in place of its scenes.
 * With `onlyReady`, one that `isBeingMade` has no scenes yet, whatever is in its file. Otherwise it is like any other.
 */
async function loadChapter({ file: path, isBeingMade, minutes, ...planned }, number, tourFile, { onlyReady }) {
  const chapter = { ...planned, number, place: isText(planned.id) ? `chapter ${number} (${planned.id})` : `chapter ${number}` };
  if (onlyReady && isBeingMade) return { ...CHAPTER_DEFAULTS, ...chapter, isBeingMade, minutes, scenes: [] };
  if (!isText(path)) return { ...chapter, reason: "It names no file." };
  const file = new URL(path, tourFile);
  if (!existsSync(file)) return { ...chapter, reason: `There is no file "${path}".` };
  try {
    const { scenes, sources = [], ...told } = await importLessonFile(file);
    return {
      ...CHAPTER_DEFAULTS, ...told, ...chapter, sources: withOnlyFileNames(sources),
      scenes: listOr(scenes).map((scene) => ({ ...SCENE_DEFAULTS, ...scene, sentences: listOr(scene.sentences), scene: isText(scene.scene) ? new URL(scene.scene, file) : undefined })),
    };
  } catch (error) {
    return { ...chapter, reason: `It cannot be read: ${error.message}` };
  }
}

/** The first one before this that has the same id. A question from the page finds its chapter and its scene by them. */
const ownerOfId = (thing, all) => all.slice(0, all.indexOf(thing)).find(({ id }) => isText(id) && id === thing.id);

function problemsOfScene({ sentences, scene, ...rest }) {
  const silent = sentences.flatMap(({ text }, i) => (isText(text) ? [] : [`Sentence ${i + 1} has no text.`]));
  return [...missing(["id", "title"], rest), ...(scene ? [] : ["It has no scene."]), ...(sentences.length ? silent : ["It has no sentences."])];
}

const at = (place) => (message) => ({ place, message });

/** The page says how long the tour is before all of it is there. */
const problemsOfLength = ({ minutes, place }) => (Number.isFinite(minutes) && minutes > 0 ? [] : [at(place)("It is still being made, so it needs its planned minutes, a number.")]);

function problemsOfChapter(chapter) {
  const own = missing(["id", "title"], chapter).map(at(chapter.place));
  if (chapter.isBeingMade) return [...own, ...problemsOfLength(chapter)];
  if (chapter.reason) return [...own, at(chapter.place)(chapter.reason)];
  if (!chapter.scenes.length) return [...own, at(chapter.place)("It has no scenes.")];
  return [...own, ...chapter.scenes.flatMap((scene, i) => {
    const owner = ownerOfId(scene, chapter.scenes);
    const taken = owner ? [`Its id is taken by scene ${chapter.scenes.indexOf(owner) + 1}.`] : [];
    return [...taken, ...problemsOfScene(scene)].map(at(`${chapter.place}, scene ${i + 1}`));
  })];
}

/** What keeps each chapter from being told, with the chapter itself. */
export const problemsByChapter = (chapters) => chapters.map((chapter) => {
  const owner = ownerOfId(chapter, chapters);
  const taken = owner ? [`Its id is taken by chapter ${chapters.indexOf(owner) + 1}.`].map(at(chapter.place)) : [];
  return { chapter, problems: [...taken, ...problemsOfChapter(chapter)] };
});

/** What the tour itself lacks, whatever is in its chapters. */
export function problemsOfPlan({ chapters, ...tour }) {
  const isReady = ({ isBeingMade }) => !isBeingMade;
  const without = !chapters.length ? ["It has no chapters."] : chapters.some(isReady) ? [] : ["None of its chapters is ready."];
  return [...missing(["id", "title"], tour), ...without].map(at("tour"));
}

/** Loads a tour with its language, and its chapters as far as possible, or with `onlyReady` those that are not being made any more. The `scene` of each scene is the address of what draws it. */
export async function loadTour(tourFile, { languages, onlyReady = false } = {}) {
  const file = toFileUrl(tourFile);
  const { chapters: planned, ...tour } = await importLessonFile(file);
  const chapters = await Promise.all(planned.map((chapter, i) => loadChapter(chapter, i + 1, file, { onlyReady })));
  return { tour: { subtitle: "", ...tour, chapters }, language: await loadLanguage(tour.language, { folder: languages }) };
}

/** Returns the chapters that have this id, or all of them without one. Throws when none has it. */
export function requireChapters(id, { chapters }) {
  if (id === undefined) return chapters;
  const named = chapters.filter((chapter) => chapter.id === id);
  if (!named.length) throw new Error(`The tour has no chapter "${id}". It has: ${chapters.map((chapter) => chapter.id).join(", ")}.`);
  return named;
}

/** Loads a tour with the chapters that are ready, or `onlyChapter` of it, which may still be being made. Throws when something is missing that telling it needs. */
export async function loadAndRequireTellableTour(tourFile, { onlyChapter, languages } = {}) {
  const { tour, language } = await loadTour(tourFile, { languages, onlyReady: onlyChapter === undefined });
  const chapters = requireChapters(onlyChapter, tour);
  const inThem = problemsByChapter(tour.chapters).filter(({ chapter }) => chapters.includes(chapter)).flatMap(({ problems }) => problems);
  const problems = [...problemsOfPlan(tour), ...inThem].map(({ place, message }) => `  ${place}: ${message}`);
  if (problems.length) throw new Error(["The tour cannot be told.", ...problems].join("\n"));
  return { tour: { ...tour, chapters }, language };
}
