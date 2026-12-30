// Every text a reader meets, in a lesson, in a chapter of a tour, or around the chapters.
import { placedBeats } from "./tellings.js";

const joined = (beats) => beats.map(({ text }) => text).join(" ");

/** Behind the sources button. What a source says about itself has that source. */
const behindSources = ({ note, sources }, told) => [
  { kind: "note", text: note ?? "", place: "note", told },
  ...sources.map(({ title: source, note: text = "" }, i) => ({ kind: "note", text, source, place: `source ${i + 1}, note`, told })),
];

/**
 * Every text of a lesson, with its kind, the place an author finds it at, and `told`: what the lesson has said
 * by then. A picture stands there while its whole step is told, and the title until the first step has been told.
 */
export function textsOfLesson({ title, steps, asides, note, sources, deeper }, textsInPictures) {
  const inPicture = (number, place, told) => textsInPictures.filter((seen) => seen[place] === number)
    .flatMap(({ texts }) => texts.map((text) => ({ kind: "picture", text, place: `${place} ${number + 1}, picture`, told })));
  const inTelling = (place, before) => (beats, i) => [
    ...beats.map((beat, j) => ({
      kind: "sentence", text: beat.text, source: beat.source, place: `${place} ${i + 1}, sentence ${j + 1}`,
      told: joined([...before(i), ...beats.slice(0, j + 1)]),
    })),
    ...inPicture(i, place, joined([...before(i), ...beats])),
  ];
  const allSteps = steps.flat();
  return [
    { kind: "title", text: title, place: "title", told: joined(steps[0]) },
    ...steps.flatMap(inTelling("step", (i) => steps.slice(0, i).flat())),
    ...asides.map(({ question }, i) => ({ kind: "question", text: question, place: `aside ${i + 1}, question`, told: joined(allSteps) })),
    ...deeper.map(({ question }, i) => ({ kind: "question", text: typeof question === "string" ? question : "", place: `chapter ${i + 1}, question`, told: joined(allSteps) })),
    ...asides.map(({ beats }) => beats).flatMap(inTelling("aside", () => allSteps)),
    ...behindSources({ note, sources }, joined(allSteps)),
  ];
}

/**
 * The same for a chapter of a tour, which has to explain everything itself: a reader can begin with it, and the short way leaves others out. A picture whose
 * scene names a `pictureSource` has that source, and what stands on a button is read like a sentence.
 */
export function textsOfChapter({ title, scenes, note, sources }, textsInPictures) {
  const all = joined(scenes.flatMap(({ sentences }) => sentences));
  return [
    { kind: "title", text: title, place: "title", told: all },
    ...scenes.flatMap((scene, i) => {
      const { sentences, pictureSource } = scene;
      const at = `scene ${i + 1}`;
      const before = scenes.slice(0, i).flatMap((earlier) => earlier.sentences);
      const toldBy = (sentence) => joined([...before, ...sentences.slice(0, sentence + 1)]);
      const atEnd = toldBy(sentences.length - 1);
      return [
        { kind: "title", text: scene.title, place: `${at}, title`, told: atEnd },
        ...sentences.flatMap(({ text, source, try: trial }, j) => [
          { kind: "sentence", text, source, place: `${at}, sentence ${j + 1}`, told: toldBy(j) },
          ...(trial?.choices ?? []).map(({ label }) => ({ kind: "button", text: label, place: `${at}, sentence ${j + 1}, button`, told: toldBy(j) })),
        ]),
        ...textsInPictures.filter((seen) => seen.scene === i).flatMap(({ texts }) => texts.map((text) => ({ kind: "picture", text, source: pictureSource, place: `${at}, picture`, told: atEnd }))),
      ];
    }),
    ...behindSources({ note, sources }, all),
  ];
}

/** The title and the subtitle of a tour, marked with `isOfPlan`, and after them what its chapters say, which can explain and prove what stands there. */
export function textsOfPlan({ title, subtitle, chapters }) {
  const sentencesOf = ({ scenes }) => scenes.flatMap(({ sentences }) => sentences);
  const told = joined(chapters.slice(0, 1).flatMap(sentencesOf));
  return [
    // One that is missing is a problem of its own.
    ...Object.entries({ title, subtitle }).filter(([, text]) => typeof text === "string").map(([place, text]) => ({ kind: "title", text, place, told, isOfPlan: true })),
    ...chapters.flatMap((chapter) => placedBeats(chapter).map(({ text, source, place }) => ({ kind: "sentence", text, source, place: `${chapter.place}, ${place}`, told: text }))),
  ];
}
