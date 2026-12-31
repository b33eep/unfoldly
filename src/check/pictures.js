// Compares what Chrome saw with what the lesson says about its picture.
import { placedScenes } from "./tellings.js";

/** The lists a scene has to give, so that a lesson can be compared with them. */
const LISTS = { parts: "getRegisteredIds() returns", controls: "the export controls is" };

export function brokenScenes({ lesson, errors, scenes }) {
  const wrongLists = placedScenes(lesson, scenes).flatMap(({ at, seen }) => (seen ? Object.keys(LISTS).filter((name) => !Array.isArray(seen[name])) : [])
    .map((name) => ({ place: at ? at.slice(0, -2) : "scene", message: `A lesson needs a list of names, but ${LISTS[name]} something else.` })));
  return [...errors, ...wrongLists];
}

export const notInScene = ({ lesson, scenes }) => placedScenes(lesson, scenes).flatMap(({ at, listed, seen }) => {
  const missing = (name) => (Array.isArray(seen?.[name]) ? Object.keys(listed[name]).filter((entry) => !seen[name].includes(entry)) : []);
  return [
    ...missing("parts").map((part) => ({ place: `${at}parts`, message: `The scene does not draw "${part}".` })),
    ...missing("controls").map((control) => ({ place: `${at}controls`, message: `The scene has no control "${control}".` })),
  ];
});

export function samePictures({ lesson, images }) {
  const kind = lesson.scenes ? "scene" : "step";
  return images.flatMap((image, i) => {
    const first = images.indexOf(image);
    return !image || first === i ? [] : [{ place: `${kind} ${i + 1}`, message: `The picture is the same as in ${kind} ${first + 1}.` }];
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

const TO_FIT = {
  flat: "Draw it further inside, make the viewBox larger, or leave something out.",
  in3D: "Make the frame of the scene larger, move things inwards, or let them fade out.",
};

/** Names each size and set of edges once, at the first picture: a frame that is too small cuts them all the same way. */
export function cutOffPictures({ cutOff = [] }) {
  return Map.groupBy(cutOff, ({ size, isFlat }) => `${isFlat ? "flat" : "in3D"} ${size}`).values().flatMap((cuts) => {
    const [{ size, isFlat }] = cuts;
    return Map.groupBy(cutPictures(cuts), ({ edges }) => `${inWords.format(edges)} edge${edges.length > 1 ? "s" : ""}`).entries().map(([edges, pictures]) => {
      const [first, ...others] = placesOf(pictures);
      return {
        place: pictures[0].isEnd ? `${first}, picture` : first,
        message: `It is cut off ${size}, at the ${edges}${others.length ? `, also in ${others.join(", ")}` : ""}. ${TO_FIT[isFlat ? "flat" : "in3D"]}`,
      };
    });
  }).toArray();
}

const LONGEST_NAMED = 40; // Letters of a text that a message repeats.
const inShort = (text) => (text.length > LONGEST_NAMED ? `${text.slice(0, LONGEST_NAMED).trimEnd()} …` : text);

/** The steps of a lesson are one picture that grows, and each scene of a chapter has its own. */
const pictureOf = (telling) => (telling.startsWith("scene") ? telling : "");

/** Names the smallest text of a picture in each size of the page, and how many others there are. A text that is too small where there is more room is not named again. */
export const tooSmallTexts = ({ tooSmall = [] }) => Map.groupBy(tooSmall, ({ place }) => pictureOf(place)).values().flatMap(tooSmallInPicture).toArray();

function tooSmallInPicture(tooSmall) {
  const named = new Set();
  const fromLargest = tooSmall.toSorted((one, other) => one.look - other.look);
  return Map.groupBy(fromLargest, ({ size }) => size).values().flatMap((inSize) => {
    const texts = [...Map.groupBy(inSize.filter(({ text }) => !named.has(text)), ({ text }) => text).values().map(([first]) => first)];
    if (!texts.length) return [];
    texts.forEach(({ text }) => named.add(text));
    const [{ place, text, size, letters, least }, ...others] = texts.toSorted((one, other) => one.letters - other.letters);
    const also = others.length ? ` So ${others.length === 1 ? "is one more text" : `are ${others.length} more texts`}.` : "";
    return [{
      place: `${place}, picture`,
      message: `"${inShort(text)}" is too small to read ${size}: ${letters} pixels, and ${least} are the least.${also} Draw less side by side, make the viewBox lower, or say it with fewer words.`,
    }];
  }).toArray();
}

/** Names the first two texts that lie on each other, and how many others do there. In the same picture the same two are not named again. */
export function overlappingTexts({ overlaps = [] }) {
  const pairs = Map.groupBy(overlaps, ({ telling, texts }) => JSON.stringify([pictureOf(telling), texts])).values().map(([first]) => first).toArray();
  return Map.groupBy(pairs, (pair) => placesOf([{ ...pair, place: placeOf(pair) }])[0]).entries().map(([place, there]) => {
    const [{ texts: [one, other], size, sentence }, ...others] = there;
    const also = others.length ? ` So ${others.length === 1 ? "does one more pair" : `do ${others.length} more pairs`} there.` : "";
    return {
      place: sentence === undefined ? `${place}, picture` : place,
      message: `"${inShort(one)}" and "${inShort(other)}" lie on each other ${size}.${also} Move them apart, or let one go before the other comes.`,
    };
  }).toArray();
}

/** Below the picture of a tour there is room for a few lines, and they move on only with the next sentence. */
export const hiddenLines = ({ tooLong = [] }) => Map.groupBy(tooLong, (sentence) => placeOf(sentence)).entries().map(([place, [{ size }]]) => (
  { place, message: `It has more lines than can be seen at once ${size}. Make two sentences of it, each with its part of the picture.` }
)).toArray();
