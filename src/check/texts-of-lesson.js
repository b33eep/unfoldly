const joined = (beats) => beats.map(({ text }) => text).join(" ");

/**
 * Every text a reader meets, with its kind, the place an author finds it at, and `told`: what the lesson has said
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
    // Behind the sources button. What a source says about itself has that source.
    { kind: "note", text: note ?? "", place: "note", told: joined(allSteps) },
    ...sources.map(({ title: source, note: text = "" }, i) => ({ kind: "note", text, source, place: `source ${i + 1}, note`, told: joined(allSteps) })),
  ];
}
