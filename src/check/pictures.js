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

const placeOf = ({ telling, sentence }) => (sentence === undefined ? telling : `${telling}, sentence ${sentence + 1}`);

/** The pictures that are cut off in one size, each with its edges. A sentence counts only for what is not to be seen at the end of its step as well. */
function cutPictures(cuts) {
  const isAtEndToo = ({ telling, edge }) => cuts.some((cut) => cut.telling === telling && cut.edge === edge && cut.sentence === undefined);
  const counted = cuts.filter((cut) => cut.sentence === undefined || !isAtEndToo(cut));
  return Map.groupBy(counted, (cut) => JSON.stringify([placeOf(cut), cut.change])).values().map((ofPicture) => {
    const [cut] = ofPicture;
    return { ...cut, place: placeOf(cut), isEnd: cut.sentence === undefined, edges: EDGES.filter((edge) => ofPicture.some((other) => other.edge === edge)) };
  }).toArray();
}

/** Names each place once, with all the values the reader can set there that cut the picture off. */
function placesOf(pictures) {
  return Map.groupBy(pictures, ({ place, change }) => `${place}${change ? ` with ${Object.keys(change)[0]} at ` : ""}`).entries()
    .map(([place, there]) => (there[0].change ? place + inWords.format(there.map(({ change }) => String(Object.values(change)[0]))) : place)).toArray();
}

/** Names each size and set of edges once, at the first picture: a frame that is too small cuts them all the same way. */
export function cutOffPictures({ cutOff = [] }) {
  return Map.groupBy(cutOff, ({ size }) => size).entries().flatMap(([size, cuts]) => (
    Map.groupBy(cutPictures(cuts), ({ edges }) => `${inWords.format(edges)} edge${edges.length > 1 ? "s" : ""}`).entries().map(([edges, pictures]) => {
      const [first, ...others] = placesOf(pictures);
      return {
        place: pictures[0].isEnd ? `${first}, picture` : first,
        message: `It is cut off ${size}, at the ${edges}${others.length ? `, also in ${others.join(", ")}` : ""}. Make the frame of the scene larger, move things inwards, or let them fade out.`,
      };
    })
  )).toArray();
}
