// What a sentence lets the reader try in the picture: which pictures they can make of it, and the rules for it.
import { controlsAfter, placedBeats } from "./tellings.js";

// How finely the way from one end to the other is looked at. A prime number, because what comes round again, such as a wheel, looks the same at simple shares.
const MOST_PARTS = 17;
// Where on that way an author gets a picture, as shares of it.
const SHOWN = [0, 0.29, 0.62, 1];

/** What the last of these sentences lets the reader try. */
export const trialOf = (beats) => beats.at(-1).try;

const isWhole = (number) => Math.abs(number - Math.round(number)) < 1e-6;
/** Whether whole steps lead from one value to the other. Without a step every value can be reached. */
const isOnStep = (from, value, step) => step === undefined || isWhole((value - from) / step);

/**
 * What the reader can make of the picture, from one end to the other: every value a step allows, or as many as it takes to miss little.
 * Each has its `value`, the `change` they make with it and the `controls` then. A few of them `isShown` to the author.
 */
export function momentsOfTrial({ beats, before }) {
  const trial = trialOf(beats);
  if (!trial) return [];
  const { control, from, to, step } = trial;
  const steps = step ? Math.round((to - from) / step) : Infinity;
  const parts = Math.min(steps, MOST_PARTS);
  // Rounded, so that a message can name the value that was drawn: to what the slider can stand at, or as exact as the range asks for.
  const decimals = Math.max(0, 2 - Math.floor(Math.log10(to - from)));
  const valueAt = (part) => (step
    ? Number((from + step * Math.round((part * steps) / parts)).toPrecision(12))
    : Number((from + (part * (to - from)) / parts).toFixed(decimals)));
  const shown = SHOWN.map((share) => Math.round(share * parts));
  return Array.from({ length: parts + 1 }, (_, part) => {
    const value = part === 0 ? from : part === parts ? to : valueAt(part);
    return { value, change: { [control]: value }, controls: { ...controlsAfter(before, beats), [control]: value }, isShown: shown.includes(part) };
  });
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
