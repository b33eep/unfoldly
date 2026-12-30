// What a tour tells and in which order: all of it, the short way, or a chapter beside the short way.
import { secondsOf } from "./telling.js";

/** Seconds of silence after a sentence, longer where a scene or a chapter ends. */
const REST = { sentence: 0.35, scene: 0.9, chapter: 1.5 };

/** Every scene of a chapter in order. Each knows its `chapter`, and each of its sentences the rest after it. For a chapter that is still being made one stands in its place that `isAwaited`. */
export function scenesOf(chapter) {
  if (chapter.isBeingMade) return [{ chapter, isAwaited: true, title: chapter.title, beats: [] }];
  return chapter.scenes.map((scene, i) => {
    const restAtEnd = i === chapter.scenes.length - 1 ? REST.chapter : REST.scene;
    const beats = scene.sentences.map((sentence, k) => ({ ...sentence, rest: k === scene.sentences.length - 1 ? restAtEnd : REST.sentence }));
    return { ...scene, chapter, beats };
  });
}

/** How many seconds these sentences take at the usual speed, with the rests after them. */
export const lengthOf = (beats, voice) => beats.reduce((sum, beat) => sum + secondsOf(beat, voice) + beat.rest, 0);
/** The same for scenes. A chapter that is still being made takes as long as it is planned to. */
export const lengthOfAll = (scenes, voice) => scenes.reduce((sum, { beats, isAwaited, chapter }) => sum + (isAwaited ? chapter.minutes * 60 : lengthOf(beats, voice)), 0);

/** The same place among other scenes, which can hold a newer version of its chapter. Where that says something else, the sentence begins again, and what was awaited begins with its first scene. */
export function placeAmong(scenes, { scene, ...position }) {
  const inChapter = scenes.filter(({ chapter }) => chapter.id === scene.chapter.id);
  const same = inChapter.find(({ id }) => id === scene.id);
  if (!same) return { scene: inChapter[0], sentence: 0 };
  const sentence = Math.min(position.sentence, Math.max(0, same.beats.length - 1));
  const isUnchanged = same.beats[sentence]?.text === scene.beats[position.sentence]?.text;
  return isUnchanged ? { scene: same, ...position } : { scene: same, sentence };
}

/**
 * Where the reader is and where it goes on. `way` holds those of the `scenes` they have chosen to hear. A scene that is not among them belongs to an extra:
 * the rest of its chapter is told, and then the way goes on where it was left. A place is a `scene` with the number of a `sentence`.
 */
export function createRoute(scenes, way) {
  let scene = way[0];
  let left = null; // While an extra is told: the place it was opened from, or none when the way was over already.
  const isExtra = () => !way.includes(scene);
  /** The scenes the current one is told among. */
  const around = () => (isExtra() ? scenes.filter(({ chapter }) => chapter === scene.chapter) : way);

  return {
    start: () => way[0],
    scene: () => scene,
    isExtra,
    around,
    left: () => left,
    /** Takes newer versions of the scenes, at the same places. */
    renew(newScenes, newWay) {
      ({ scene } = placeAmong(newScenes, { scene, sentence: 0 }));
      left = left && placeAmong(newScenes, left);
      scenes = newScenes;
      way = newWay;
    },
    way: () => way,
    /** Goes to a scene. `from` is the place the reader leaves for it. */
    enter(next, from) {
      if (way.includes(next)) left = null;
      else if (!isExtra()) left = from;
      scene = next;
    },
    /** Where it goes on by itself after this scene, or nothing at the end. */
    next() {
      const among = around(), following = among[among.indexOf(scene) + 1];
      if (following) return { scene: following, sentence: 0 };
      return isExtra() ? left : null;
    },
    /** The scene before this one. The first one has only itself. */
    previous() {
      const among = around();
      return among[Math.max(0, among.indexOf(scene) - 1)];
    },
  };
}
