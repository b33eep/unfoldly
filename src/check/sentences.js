// The rules for a sentence: what it can name, and how long it can be.
import { splitSentences } from "../live/beats.js";
import { placedBeats, placedStarts } from "./tellings.js";

const MOST_WORDS = 25;
const WORDS_TO_RECOGNIZE = 6;

export const unknownFocus = ({ lesson }) => placedBeats(lesson).flatMap(({ focus, place, listed }) =>
  (focus ?? []).filter((part) => !Object.hasOwn(listed.parts, part))
    .map((part) => ({ place, message: `focus names "${part}", which is not one of the parts.` })));

export const unknownControls = ({ lesson }) => [...placedStarts(lesson), ...placedBeats(lesson)].flatMap(({ show, try: trial, place, listed }) =>
  [...Object.keys(show ?? {}).map((control) => ({ control, by: "show sets" })), ...(trial ? [{ control: trial.control, by: "try names" }] : [])]
    .filter(({ control }) => !Object.hasOwn(listed.controls, control))
    .map(({ control, by }) => ({ place, message: `${by} "${control}", which is not one of the controls.` })));

const wordsIn = (sentence) => sentence.split(" ").filter((word) => /[\p{L}\p{N}]/u.test(word));

export const longSentences = ({ lesson, language }) => placedBeats(lesson).flatMap(({ text, place }) =>
  splitSentences(text, language).map(wordsIn).filter((words) => words.length > MOST_WORDS)
    .map((words) => ({ place, message: `The sentence has ${words.length} words, ${MOST_WORDS} are the most: "${words.slice(0, WORDS_TO_RECOGNIZE).join(" ")} …"` })));

const isText = (value) => typeof value === "string" && value.trim() !== "";

/** Without these no rule can read the sentences. */
export const unreadableSentences = (lesson) => placedBeats(lesson).flatMap(({ text, focus, place }) => [
  ...(isText(text) ? [] : [{ place, message: "It has no text." }]),
  ...(focus === undefined || focus === null || Array.isArray(focus) ? [] : [{ place, message: "focus has to be a list of parts." }]),
]);
