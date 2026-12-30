// Compares what Chrome saw with what the lesson says about its picture.

/** The lists a scene has to give, so that a lesson can be compared with them. */
const LISTS = { parts: "getRegisteredIds() returns", controls: "the export controls is" };

export function brokenScene({ errors, scene }) {
  const wrongLists = scene ? Object.keys(LISTS).filter((name) => !Array.isArray(scene[name])) : [];
  return [...errors, ...wrongLists.map((name) => ({ place: "scene", message: `A lesson needs a list of names, but ${LISTS[name]} something else.` }))];
}

export function notInScene({ lesson, scene }) {
  const missing = (name) => (Array.isArray(scene?.[name]) ? Object.keys(lesson[name]).filter((listed) => !scene[name].includes(listed)) : []);
  return [
    ...missing("parts").map((part) => ({ place: "parts", message: `The scene does not draw "${part}".` })),
    ...missing("controls").map((control) => ({ place: "controls", message: `The scene has no control "${control}".` })),
  ];
}

export function samePictures({ images }) {
  return images.flatMap((image, i) => {
    const first = images.indexOf(image);
    return !image || first === i ? [] : [{ place: `step ${i + 1}`, message: `The picture is the same as in step ${first + 1}.` }];
  });
}

const EDGES = ["left", "right", "top", "bottom"];
const inWords = new Intl.ListFormat("en");

/** The pictures that are cut off in one size, each with its edges. A sentence counts only for what is not to be seen at the end of its step as well. */
function cutPictures(cuts) {
  const isAtEndToo = ({ telling, edge }) => cuts.some((cut) => cut.telling === telling && cut.edge === edge && cut.sentence === undefined);
  const placed = cuts.filter((cut) => cut.sentence === undefined || !isAtEndToo(cut))
    .map(({ telling, sentence, tried, edge }) => ({ edge, telling, place: sentence === undefined ? telling : `${telling}, sentence ${sentence + 1}${tried ? ` with ${tried}` : ""}` }));
  return Map.groupBy(placed, ({ place }) => place).entries().map(([place, ofPlace]) => ({
    place, isEnd: place === ofPlace[0].telling, edges: EDGES.filter((edge) => ofPlace.some((cut) => cut.edge === edge)),
  })).toArray();
}

/** Names each size and set of edges once, at the first picture: a frame that is too small cuts them all the same way. */
export function cutOffPictures({ cutOff = [] }) {
  return Map.groupBy(cutOff, ({ size }) => size).entries().flatMap(([size, cuts]) => (
    Map.groupBy(cutPictures(cuts), ({ edges }) => `${inWords.format(edges)} edge${edges.length > 1 ? "s" : ""}`).entries().map(([edges, [first, ...others]]) => ({
      place: first.isEnd ? `${first.place}, picture` : first.place,
      message: `It is cut off ${size}, at the ${edges}${others.length ? `, also in ${others.map(({ place }) => place).join(", ")}` : ""}. Make the frame of the scene larger, move things inwards, or let them fade out.`,
    }))
  )).toArray();
}
