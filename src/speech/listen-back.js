// Speaks a lesson and listens to it. A voice that drops a number or misreads an abbreviation shows here.
import { readFile } from "node:fs/promises";
import { loadAndRequireFittingChapters } from "../chapters.js";
import { tellings } from "../lesson.js";
import { isTour, loadAndRequireTellableTour } from "../tour.js";
import { hear, SAMPLE_RATE } from "./hearing.js";
import { speakToFile, VOICE_RATE, WAV_HEADER } from "./voice.js";

/** The voice writes 24,000 values per second, the hearing model takes 16,000. */
function toHearingRate(wav) {
  const spoken = wav.subarray(WAV_HEADER);
  const at = (i) => spoken.readInt16LE(Math.min(i * 2, spoken.length - 2));
  const pcm = Buffer.alloc(Math.floor((spoken.length / 2) * (SAMPLE_RATE / VOICE_RATE)) * 2);
  for (let i = 0; i < pcm.length / 2; i++) {
    const place = (i * VOICE_RATE) / SAMPLE_RATE;
    const before = Math.floor(place);
    pcm.writeInt16LE(Math.round(at(before) + (at(before + 1) - at(before)) * (place - before)), i * 2);
  }
  return pcm;
}

// The hearing model writes "the same$10".
const GLUED_AMOUNT = /(?<=\p{L})(?=[$€£]\d)/gu;

/**
 * Two ways to write the same words become the same here: digits or words, capitals, hyphens, punctuation.
 * A sign that no rule puts into words stays, so that it shows as a difference.
 */
const asSpoken = (text, { toSpeech }) => toSpeech(text.replace(GLUED_AMOUNT, " ")).toLowerCase().normalize("NFC").replaceAll("ß", "ss").replace(/[^\p{L}\p{N}\p{S}%‰/§]/gu, "");

async function beatsOfLesson(lessonFile) {
  const lessons = await loadAndRequireFittingChapters(lessonFile);
  return { language: lessons[0].language, beats: lessons.flatMap(({ lesson }) => tellings(lesson)).flat() };
}

async function beatsOfTour(tourFile, onlyChapter) {
  const { tour, language } = await loadAndRequireTellableTour(tourFile, { onlyChapter });
  return { language, beats: tour.chapters.flatMap(({ scenes }) => scenes.flatMap(({ sentences }) => sentences)) };
}

/** Listens to a lesson and its chapters, or to a tour or `onlyChapter` of it, the id of one. */
export async function listenBack(lessonFile, { onlyChapter } = {}) {
  const { language, beats } = await (await isTour(lessonFile) ? beatsOfTour(lessonFile, onlyChapter) : beatsOfLesson(lessonFile));
  const recordings = beats.flatMap(({ text, spoken = text }) => language.voices.map(({ id }) => ({ voice: id, written: spoken })));
  const differences = [];
  for (const { voice, written } of recordings) {
    const heard = await hear(toHearingRate(await readFile(await speakToFile(written, voice, language))));
    if (asSpoken(heard, language) !== asSpoken(written, language)) differences.push({ voice, written, heard });
  }
  return { count: recordings.length, differences };
}
