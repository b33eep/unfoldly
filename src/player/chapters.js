// The chapters of a tour as the page has them. More can arrive, and a corrected one takes the place of the old one.
import { scenesOf } from "./route.js";

/** A chapter keeps its list of scenes, so that a scene is the same thing wherever it is named, and the `version` of the tour it was built with. */
function withTellings(chapter, version) {
  const own = { ...chapter, version };
  own.tellings = scenesOf(own);
  return own;
}

const allOf = ({ chapters, version }) => chapters.map((chapter) => withTellings(chapter, version));

export function createChapters(tour) {
  const knownAtFirst = new Set(tour.chapters.map(({ id }) => id));
  const visited = new Set();
  let newest = allOf(tour);
  let chapters = newest;
  const scenes = () => chapters.flatMap(({ tellings }) => tellings);

  return {
    all: () => chapters,
    scenes,
    /** The scenes of the way with this name: "whole", or "short". */
    way: (name) => (name === "short" ? scenes().filter(({ chapter }) => chapter.inShortWay) : scenes()),
    isUnfinished: () => chapters.some(({ isBeingMade }) => isBeingMade),
    /** It came after the page was opened, without having been planned, and the reader has not been there yet. */
    isNew: ({ id }) => !knownAtFirst.has(id) && !visited.has(id),
    markVisited({ id }) { visited.add(id); },
    /** Keeps what was built last. It counts from the next `renew` on. */
    take(newerTour) { newest = allOf(newerTour); },
    hasNewer: () => chapters.some((chapter) => !newest.includes(chapter)),
    /** Puts the newest version in the place of each chapter, but for the one with this id, if one is being told. */
    renew(toldId) {
      const told = chapters.find(({ id, isBeingMade }) => id === toldId && !isBeingMade);
      chapters = newest.map((chapter) => (chapter.id === told?.id ? Object.assign(told, { number: chapter.number }) : chapter));
    },
  };
}
