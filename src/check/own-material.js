// A page from documents of one's own has to say so at its start, and must not tell where they lie on the machine.
import { isFromOwnMaterial, isOwnFile } from "../own-material.js";

const NOT_SAID = "A source is a file of one's own. Say so with isFromOwnMaterial: true, and the start of the page says it too.";
const NO_FILE = "The page is made from material of one's own, and none of its sources names a file.";

/** Whether a page that begins with `saysSo` fits the `sources` of all it holds. While it `isIncomplete`, what is missing may still name a file. */
export function problemsOfOwnMaterial({ saysSo, sources, place, isIncomplete }) {
  const hasFile = sources.some(isOwnFile);
  if (hasFile && !saysSo) return [{ place, message: NOT_SAID }];
  return saysSo && !hasFile && !isIncomplete ? [{ place, message: NO_FILE }] : [];
}

/** The name of a file is a name: "costs-2026.csv" makes no claim, and "csv" in it needs no explanation. */
export const withFileNames = (lesson) => ({ ...lesson, names: [...lesson.names, ...lesson.sources.filter(isOwnFile).map(({ file }) => file)] });

const FOLDER_OF_A_SYSTEM = String.raw`(?:Users|home|Volumes|mnt|media|tmp|var|private|opt|root)`;
const KIND_OF_DOCUMENT = "(?:pdf|docx?|xlsx?|pptx?|od[tsp]|pages|numbers|key|csv|tsv|txt|md|rtf|html?|json|xml|ya?ml|eml|msg|png|jpe?g)";
const WEB_ADDRESS = /(?:https?:\/\/|www\.)\S+/g;
const PATHS = new RegExp([
  String.raw`file:\/\/\S+`,
  String.raw`(?<![\p{L}\p{N}])[A-Za-z]:[\\/]\S+`,
  String.raw`\\\\[\p{L}\p{N}]\S+`,
  String.raw`(?<![\p{L}\p{N}])~[\\/]\S+`,
  String.raw`(?<![\p{L}\p{N}.])(?:\/[A-Za-z])?\/${FOLDER_OF_A_SYSTEM}\/\S+`,
  // From a folder to a document in it, such as "client/2026/costs.csv".
  String.raw`(?:[\p{L}\p{N}_.-]+[\\/])+[\p{L}\p{N}_.-]+\.${KIND_OF_DOCUMENT}(?![\p{L}\p{N}])`,
].join("|"), "giu");

const pathsIn = (text) => (text.replace(WEB_ADDRESS, "").match(PATHS) ?? []).map((path) => path.replace(/[.,;:!?)"'»“”’]+$/, ""));

const textsIn = (value) => {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([name, inside]) => [name, ...textsIn(inside)]);
};

const without = (thing, ...names) => Object.fromEntries(Object.entries(thing).filter(([name]) => !names.includes(name)));

/** Everything written in the file of a lesson, a chapter or a tour, with its `field`. The addresses the build needs do not get into the page. */
function writtenIn(told) {
  const inPage = {
    ...without(told, "scene", "place", "chapters"),
    scenes: told.scenes?.map((scene) => without(scene, "scene")),
    deeper: told.deeper?.map(({ question }) => question),
  };
  return Object.entries(inPage).flatMap(([field, value]) => textsIn(value).map((text) => ({ text, field })));
}

/** Each path once, with the first place that has it. */
function namePaths(texts) {
  const places = new Map();
  for (const { text, place } of texts) for (const path of pathsIn(text)) if (!places.has(path)) places.set(path, place);
  return [...places].map(([path, place]) => ({ place, message: `"${path}" is a path. It would be in the page: say only the name of the file.` }));
}

/** A lesson about computers may speak of paths. In a page from own material, one is most likely from this machine. Also what nobody sees, such as `parts`, is in the page. */
export function pathsInPage({ lesson, texts }) {
  if (!isFromOwnMaterial([lesson])) return [];
  return namePaths([...writtenIn(lesson).map(({ text, field }) => ({ text, place: field })), ...texts.filter(({ kind }) => kind === "picture")]);
}

/** The same for what stands in the file of a tour itself, beside its chapters. */
export const pathsInPlan = (tour) => (tour.isFromOwnMaterial ? namePaths(writtenIn(tour).map(({ text }) => ({ text, place: "tour" }))) : []);
