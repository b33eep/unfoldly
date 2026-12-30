// A lesson as its steps and asides, each with the picture it begins with.

/** The controls a telling ends with. */
export const controlsAfter = (before, beats) => Object.assign({ ...before }, ...beats.map(({ show }) => show));

/** The steps, then the asides: the `kind` and `index` of each, its `beats`, and the controls `before` it. An aside can be opened at any time, so it counts as coming after the last step. */
export function tellingsOf({ start, steps, asides }) {
  const atEnd = controlsAfter(start, steps.flat());
  return [
    ...steps.map((beats, index) => ({ kind: "step", index, beats, before: controlsAfter(start, steps.slice(0, index).flat()) })),
    ...asides.map(({ beats }, index) => ({ kind: "aside", index, beats, before: atEnd })),
  ];
}

/** Every sentence with its place, the `kind` and `index` of its telling, whether it is the last one there, and the `picture` as it is by then. */
export const placedBeats = (lesson) => tellingsOf(lesson).flatMap(({ kind, index, beats, before }) => beats.map((beat, i) => ({
  ...beat, place: `${kind} ${index + 1}, sentence ${i + 1}`, kind, index, isLast: i === beats.length - 1, picture: controlsAfter(before, beats.slice(0, i + 1)),
})));
