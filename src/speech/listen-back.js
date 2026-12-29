// Speaks a lesson and listens to it. A voice that drops a number or misreads an abbreviation shows here.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadLanguage } from "../languages.js";
import { hear, SAMPLE_RATE } from "./hearing.js";
import { speakToFile } from "./voice.js";

const WAV_HEADER = 44;
const VOICE_RATE = 24000;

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

/**
 * Two ways to write the same words become the same here: digits or words, capitals, hyphens, punctuation.
 * A sign that no rule puts into words stays, so that it shows as a difference.
 */
const asSpoken = (text, { toSpeech }) => toSpeech(text).toLowerCase().normalize("NFC").replaceAll("ß", "ss").replace(/[^\p{L}\p{N}\p{S}%‰/§]/gu, "");

export async function listenBack(lessonFile) {
  const { default: lesson } = await import(pathToFileURL(resolve(lessonFile)));
  const language = await loadLanguage(lesson.language);
  const beats = [...lesson.steps, ...lesson.asides.map((aside) => aside.beats)].flat();
  const recordings = beats.flatMap(({ text, spoken = text }) => language.voices.map(({ id }) => ({ voice: id, written: spoken })));
  const differences = [];
  for (const { voice, written } of recordings) {
    const heard = await hear(toHearingRate(await readFile(await speakToFile(written, voice, language))));
    if (asSpoken(heard, language) !== asSpoken(written, language)) differences.push({ voice, written, heard });
  }
  return { count: recordings.length, differences };
}
