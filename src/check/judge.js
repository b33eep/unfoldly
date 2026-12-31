// Holds what is told against every rule: a lesson, or a chapter of a tour in place of one.
import { doubtfulAbbreviations, unexplainedAbbreviations } from "./abbreviations.js";
import { claimsWithoutSource, doubtfulClaims, inventedWithoutNote, missingSources, unknownSources } from "./claims.js";
import { pathsInPage, withFileNames } from "./own-material.js";
import { brokenScenes, cutOffPictures, hiddenLines, notInScene, overlappingTexts, samePictures, tooSmallTexts } from "./pictures.js";
import { longSentences, unknownControls, unknownFocus } from "./sentences.js";
import { buttonsWithoutQuestion, misplacedTrials, trialsOutOfRange, trialsToJudge, trialsWithoutEffect, trialsWithoutQuestion } from "./trials.js";

const RULES = [
  unknownFocus, unknownControls, longSentences, missingSources, unknownSources, unexplainedAbbreviations, claimsWithoutSource,
  inventedWithoutNote, misplacedTrials, trialsWithoutQuestion, trialsOutOfRange, brokenScenes, notInScene, samePictures, trialsWithoutEffect, cutOffPictures, tooSmallTexts,
  overlappingTexts, hiddenLines, pathsInPage,
];
const QUESTIONS = [doubtfulClaims, doubtfulAbbreviations, buttonsWithoutQuestion, trialsToJudge];

/**
 * `material` has the `lesson`, its `language`, the `texts` a reader meets and everything Chrome saw. Returns the `problems` with their places, and the `questions`
 * only its author can answer: those of `asksFirst`, then those every telling raises. With them the `pictures`, and the `ends` among them.
 */
export function judge(material, asksFirst) {
  const read = { ...material, lesson: withFileNames(material.lesson) };
  const ask = (rules) => rules.flatMap((rule) => rule(read));
  return { problems: ask(RULES), questions: ask([...asksFirst, ...QUESTIONS]), pictures: material.pictures, ends: material.ends };
}
