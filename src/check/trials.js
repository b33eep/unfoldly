// What a sentence lets the reader try in the picture: which pictures they can make of it, and the rules for it.
import { controlsAfter, placedBeats } from "./tellings.js";

// Shares of the way from one end to the other. What comes round again, such as a wheel, looks the same at simple ones.
const BETWEEN = [0.29, 0.62];

/** What the last of these sentences lets the reader try. */
export const trialOf = (beats) => beats.at(-1).try;

const isWhole = (number) => Math.abs(number - Math.round(number)) < 1e-6;
/** Whether whole steps lead from one value to the other. Without a step every value can be reached. */
const isOnStep = (from, value, step) => step === undefined || isWhole((value - from) / step);

/** The controls as the reader can set them: at both ends, and at a few places `between` them. */
export function trialPictures({ beats, before }) {
  const { control, from, to, step } = trialOf(beats);
  const picture = controlsAfter(before, beats);
  const setTo = (value) => ({ ...picture, [control]: value });
  const valueAt = (share) => from + (step ? step * Math.round((share * (to - from)) / step) : share * (to - from));
  return { from: setTo(from), between: BETWEEN.map((share) => setTo(valueAt(share))), to: setTo(to) };
}

/** The ends the reader can move to, each with the `change` it makes. The one the sentence begins with is its own picture already. */
export function endsOfTrial({ beats, before }) {
  const trial = trialOf(beats);
  if (!trial) return [];
  const { control } = trial;
  return ["from", "to"].filter((end) => trial[end] !== controlsAfter(before, beats)[control])
    .map((end) => ({ end, change: { [control]: trial[end] }, inWords: `${control} at ${trial[end]}` }));
}

const trialsIn = (lesson) => placedBeats(lesson).filter((beat) => beat.try !== undefined);

const isReadable = ({ control, from, to, step }) => typeof control === "string" && Number.isFinite(from) && Number.isFinite(to) && from < to
  && (step === undefined || step > 0) && isOnStep(from, to, step);

export const unreadableTrials = (lesson) => trialsIn(lesson).filter((beat) => !isReadable(beat.try ?? {}))
  .map(({ place }) => ({ place, message: "try has to be { control, from, to }: the name of a control and two numbers, the smaller one first. A step, if it has one, leads from one to the other in whole steps." }));

export const misplacedTrials = ({ lesson }) => trialsIn(lesson).filter(({ kind, index, isLast }) => !(kind === "step" && isLast && index < lesson.steps.length - 1))
  .map(({ place }) => ({ place, message: "It hands a control to the reader. Only the last sentence of a step can do that, and only when another step follows that begins with the answer." }));

export const trialsWithoutQuestion = ({ lesson }) => trialsIn(lesson).filter(({ text }) => !text.includes("?"))
  .map(({ place }) => ({ place, message: "It hands a control to the reader and asks nothing. Trying has to answer a question." }));

export const trialsOutOfRange = ({ lesson }) => trialsIn(lesson).flatMap(({ place, picture, try: { control, from, to, step } }) => {
  const begins = picture[control];
  if (!Object.hasOwn(lesson.controls, control) || (begins >= from && begins <= to && isOnStep(from, begins, step))) return [];
  return [{ place, message: `The reader can set "${control}" from ${from} to ${to}${step ? ` in steps of ${step}` : ""}, and the picture has it at ${begins} there. Change the range, or the picture with show.` }];
});

export const trialsWithoutEffect = ({ scene, trials = [] }) => trials
  .filter(({ control, images: [first, ...others] }) => first && scene?.controls?.includes?.(control) && others.every((image) => image === first))
  .map(({ place, control }) => ({ place, message: `Whatever the reader sets "${control}" to, the picture stays the same.` }));

/** Only somebody who knows the topic can tell whether trying helps. */
export const trialsToJudge = ({ lesson }) => trialsIn(lesson)
  .map(({ place, try: { control } }) => ({ place, message: `The reader can change "${control}" by themselves. Do they find the answer that way, and would they understand less if they only watched it?` }));
