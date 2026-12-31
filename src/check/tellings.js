// What is told at one go: a step or an aside of a lesson, or a scene of a chapter. Each with the picture it begins with.

/** The controls a telling ends with. */
export const controlsAfter = (before, beats) => Object.assign({ ...before }, ...beats.map(({ show }) => show));

/** A lesson has steps and a chapter of a tour has scenes. The rules take one in place of the other. */
const isChapter = (lesson) => Boolean(lesson.scenes);

/**
 * The steps, then the asides, or the scenes: the `kind` and `index` of each, its `beats`, the controls `before` it, and what has `listed` the parts and controls it can
 * name. An aside can be opened at any time, so it counts as coming after the last step.
 */
export function tellingsOf(lesson) {
  if (isChapter(lesson)) return lesson.scenes.map((scene, index) => ({ kind: "scene", index, beats: scene.sentences, before: scene.start, listed: scene }));
  const { start, steps, asides } = lesson;
  const atEnd = controlsAfter(start, steps.flat());
  return [
    ...steps.map((beats, index) => ({ kind: "step", index, beats, before: controlsAfter(start, steps.slice(0, index).flat()), listed: lesson })),
    ...asides.map(({ beats }, index) => ({ kind: "aside", index, beats, before: atEnd, listed: lesson })),
  ];
}

/** Every sentence with its place, the `kind` and `index` of its telling, whether it is the last one there, and the `picture` as it is by then. */
export const placedBeats = (lesson) => tellingsOf(lesson).flatMap(({ kind, index, beats, before, listed }) => beats.map((beat, i) => ({
  ...beat, place: `${kind} ${index + 1}, sentence ${i + 1}`, kind, index, isLast: i === beats.length - 1, picture: controlsAfter(before, beats.slice(0, i + 1)), listed,
})));

/** What each picture of its own begins with: a lesson has one, a chapter one for each scene. */
export const placedStarts = (lesson) => (isChapter(lesson)
  ? lesson.scenes.map((scene, i) => ({ show: scene.start, place: `scene ${i + 1}, start`, listed: scene }))
  : [{ show: lesson.start, place: "start", listed: lesson }]);

/** The same pictures with what Chrome has `seen` of each. `at` begins every place in it. `scenes` are in their order, and one that did not come up is missing. */
export const placedScenes = (lesson, scenes = []) => (isChapter(lesson)
  ? lesson.scenes.map((listed, i) => ({ at: `scene ${i + 1}, `, listed, seen: scenes[i] }))
  : [{ at: "", listed: lesson, seen: scenes[0] }]);
