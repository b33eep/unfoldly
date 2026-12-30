// What a sentence lets the reader try in the picture: which pictures they can make of it, and the rules for it.
import { controlsAfter, placedBeats } from "./tellings.js";

// How finely the way from one end to the other is looked at. A prime number, because what comes round again, such as a wheel, looks the same at simple shares.
const MOST_PARTS = 17;
// Where on that way an author gets a picture, as shares of it.
const SHOWN = [0, 0.29, 0.62, 1];

const isWhole = (number) => Math.abs(number - Math.round(number)) < 1e-6;
/** Whether whole steps lead from one value to the other. Without a step every value can be reached. */
const isOnStep = (from, value, step) => step === undefined || isWhole((value - from) / step);

/** The values a slider is looked at with, from one end to the other: every one a step allows, or as many as it takes to miss little. */
function valuesOfSlider({ from, to, step }) {
  const steps = step ? Math.round((to - from) / step) : Infinity;
  const parts = Math.min(steps, MOST_PARTS);
  // Rounded, so that a message can name the value that was drawn: to what the slider can stand at, or as exact as the range asks for.
  const decimals = Math.max(0, 2 - Math.floor(Math.log10(to - from)));
  const valueAt = (part) => (step
    ? Number((from + step * Math.round((part * steps) / parts)).toPrecision(12))
    : Number((from + (part * (to - from)) / parts).toFixed(decimals)));
  const shown = SHOWN.map((share) => Math.round(share * parts));
  return Array.from({ length: parts + 1 }, (_, part) => ({ value: part === 0 ? from : part === parts ? to : valueAt(part), isShown: shown.includes(part) }));
}

const valuesOf = ({ choices, ...slider }) => (choices ? choices.map(({ value }) => ({ value, isShown: true })) : valuesOfSlider(slider));

/**
 * What the reader can make of the picture: for each sentence that lets them try something its number, the `control`, and the `moments`. Each of those has its `value`,
 * the `change` they make with it and the `controls` then. Every button and a few places of a slider are `isShown` to the author.
 */
export const trialsOf = ({ beats, before }) => beats.flatMap(({ try: trial }, sentence) => {
  if (!trial) return [];
  const { control } = trial;
  const controls = controlsAfter(before, beats.slice(0, sentence + 1));
  return [{ sentence, control, moments: valuesOf(trial).map(({ value, isShown }) => ({ value, change: { [control]: value }, controls: { ...controls, [control]: value }, isShown })) }];
});

const trialsIn = (lesson) => placedBeats(lesson).filter((beat) => beat.try !== undefined);

const isSlider = ({ from, to, step }) => Number.isFinite(from) && Number.isFinite(to) && from < to && (step === undefined || step > 0) && isOnStep(from, to, step);
const isChoice = (choice) => Number.isFinite(choice?.value) && typeof choice.label === "string" && choice.label.trim() !== "";
const areChoices = (choices) => Array.isArray(choices) && choices.every(isChoice) && new Set(choices.map(({ value }) => value)).size === choices.length && choices.length > 1;

/** Only a page of a tour has a place for buttons. */
const isReadable = (trial, kind) => typeof trial.control === "string" && (kind === "scene" && trial.choices !== undefined ? areChoices(trial.choices) : isSlider(trial));

const SLIDER = "try has to be { control, from, to }: the name of a control and two numbers, the smaller one first. A step, if it has one, leads from one to the other in whole steps.";
const OR_BUTTONS = " Or it is { control, choices: [{ value, label }] } for buttons: two or more, each with another number and a text.";

export const unreadableTrials = (lesson) => trialsIn(lesson).filter((beat) => !isReadable(beat.try ?? {}, beat.kind))
  .map(({ place, kind }) => ({ place, message: kind === "scene" ? SLIDER + OR_BUTTONS : SLIDER }));

/** In a tour any sentence can do it: the voice waits there. */
export const misplacedTrials = ({ lesson }) => trialsIn(lesson).filter(({ kind, index, isLast }) => kind !== "scene" && !(kind === "step" && isLast && index < lesson.steps.length - 1))
  .map(({ place }) => ({ place, message: "It hands a control to the reader. Only the last sentence of a step can do that, and only when another step follows that begins with the answer." }));

const asksNothing = ({ text }) => !text.includes("?");

export const trialsWithoutQuestion = ({ lesson }) => trialsIn(lesson).filter((beat) => asksNothing(beat) && !beat.try.choices)
  .map(({ place }) => ({ place, message: "It hands a control to the reader and asks nothing. Trying has to answer a question." }));

/** Buttons are also there for a process somebody goes through step by step. */
export const buttonsWithoutQuestion = ({ lesson }) => trialsIn(lesson).filter((beat) => asksNothing(beat) && beat.try.choices)
  .map(({ place }) => ({ place, message: "It hands a control to the reader and asks nothing. Do the buttons lead through a process, or does a question belong here that trying answers?" }));

/** With buttons none is pressed until the reader does. */
export const trialsOutOfRange = ({ lesson }) => trialsIn(lesson).filter((beat) => !beat.try.choices).flatMap(({ place, picture, listed, try: { control, from, to, step } }) => {
  const begins = picture[control];
  if (!Object.hasOwn(listed.controls, control) || (begins >= from && begins <= to && isOnStep(from, begins, step))) return [];
  return [{ place, message: `The reader can set "${control}" from ${from} to ${to}${step ? ` in steps of ${step}` : ""}, and the picture has it at ${begins} there. Change the range, or the picture with show.` }];
});

export const trialsWithoutEffect = ({ trials = [] }) => trials
  .filter(({ isInScene, images: [first, ...others] }) => first && isInScene && others.every((image) => image === first))
  .map(({ place, control }) => ({ place, message: `Whatever the reader sets "${control}" to, the picture stays the same.` }));

/** Only somebody who knows the topic can tell whether trying helps. */
export const trialsToJudge = ({ lesson }) => trialsIn(lesson).map(({ place, kind, isLast, try: { control } }) => ({
  place,
  message: `The reader can change "${control}" by themselves. Do they find the answer that way, and would they understand less if they only watched it?`
    + (kind === "scene" && isLast ? " The scene ends there: where do they hear the answer?" : ""),
}));
