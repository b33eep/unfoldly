import { inOrderOfSteps, loadAndRequireFittingChapters } from "../chapters.js";
import { loadLesson, tellings } from "../lesson.js";
import { isFromOwnMaterial } from "../own-material.js";
import { voiceBeats } from "../speech/voice.js";
import { isTour, loadAndRequireTellableTour } from "../tour.js";
import { writePage } from "./page.js";

/** Voices several lists of sentences in one go, so that together they run no more processes at once than one of them. */
async function voiceLists(lists, voice, language) {
  const voiced = await voice(lists.flat(), language);
  let taken = 0;
  return lists.map(({ length }) => voiced.slice(taken, (taken += length)));
}

async function voiceLessons(lessons, voice, language) {
  const voiced = (await voiceLists(lessons.flatMap(tellings), voice, language)).values();
  const next = () => voiced.next().value;
  return lessons.map((lesson) => {
    const steps = lesson.steps.map(next);
    return { ...lesson, steps, asides: lesson.asides.map((aside) => ({ ...aside, beats: next() })) };
  });
}

/** What a page of either kind says by itself, in its language. */
const wordsOf = ({ code, texts }, { title }, told) => ({ ...texts, language: code, title, fromOwnMaterial: isFromOwnMaterial(told) ? texts.fromOwnMaterial : "" });
const spokenBy = ({ texts, voices, credits }) => ({ texts, voices, credits });

/**
 * Builds a lesson and its chapters, or a tour, into one HTML file that works offline, and returns the path of that file. With `onlyListsChapters`
 * a lesson holds the questions that lead to the chapters, and not the chapters themselves.
 */
export async function buildLesson(lessonFile, { outFolder, voice = voiceBeats, languages, onlyListsChapters = false }) {
  if (await isTour(lessonFile)) return buildTour(lessonFile, { outFolder, voice, languages });
  const lessons = onlyListsChapters ? [await loadLesson(lessonFile, { languages })] : await loadAndRequireFittingChapters(lessonFile, { languages });
  const [{ lesson, language }] = lessons;

  async function tell() {
    const voiced = await voiceLessons(lessons.map((loaded) => loaded.lesson), voice, language);
    const [overview, ...built] = voiced.map((told, i) => ({ ...told, scene: i, deeper: undefined }));
    const chapters = onlyListsChapters ? inOrderOfSteps(lesson.deeper).map(({ question }, i) => ({ id: i + 1, question })) : built;
    return { ...overview, ...spokenBy(language), chapters };
  }

  return writePage({
    kind: "lesson", outFolder, name: `${lesson.id}.${language.code}.html`,
    tell, scenes: lessons.map(({ scene }) => scene), words: wordsOf(language, lesson, lessons.map((loaded) => loaded.lesson)),
  });
}

async function buildTour(tourFile, { outFolder, voice, languages }) {
  return buildTourPage(await loadAndRequireTellableTour(tourFile, { languages }), { outFolder, voice });
}

/** Builds a tour that is loaded and can be told, or a part of one, into its page. */
export async function buildTourPage({ tour, language }, { outFolder, voice }) {
  const scenes = tour.chapters.flatMap((chapter) => chapter.scenes);

  async function tell() {
    // Also in a finished one: a question of the reader can lead to one more chapter.
    const waiting = { text: language.texts.waiting };
    const voiced = (await voiceLists([[waiting], ...scenes.map(({ sentences }) => sentences)], voice, language)).values();
    const [saidWhileWaiting] = voiced.next().value;
    let number = 0;
    const chapters = tour.chapters.map((chapter) => ({
      ...chapter, place: undefined,
      scenes: chapter.scenes.map((scene) => ({ ...scene, scene: number++, sentences: voiced.next().value })),
    }));
    return { ...tour, ...spokenBy(language), waiting: saidWhileWaiting, chapters };
  }

  return writePage({
    kind: "tour", outFolder, name: `${tour.id}.${language.code}.html`,
    tell, scenes: scenes.map(({ scene }) => scene), words: { ...wordsOf(language, tour, [tour, ...tour.chapters]), subtitle: tour.subtitle },
  });
}
