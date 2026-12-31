// Says whether a tour is good enough to show: each of its chapters, and whether they fit together.
import { join } from "node:path";
import { buildTourPage } from "../build/build-lesson.js";
import { loadTour, problemsByChapter, problemsOfPlan, requireChapters } from "../tour.js";
import { doubtfulAbbreviations, unexplainedAbbreviations } from "./abbreviations.js";
import { claimsWithoutSource, doubtfulClaims } from "./claims.js";
import { judge } from "./judge.js";
import { pathsInPlan, problemsOfOwnMaterial, withFileNames } from "./own-material.js";
import { repeatedSentences } from "./repeats.js";
import { unreadableSentences } from "./sentences.js";
import { placedBeats } from "./tellings.js";
import { textsOfChapter, textsOfPlan } from "./texts-of-lesson.js";
import { unreadableTrials } from "./trials.js";

const NOTHING = { problems: [], questions: [], pictures: [] };
const USUALLY_MOST = { chapters: 15, scenes: 5, sentences: 10 };

const unusuallyManyScenes = ({ lesson: { scenes } }) => (scenes.length > USUALLY_MOST.scenes
  ? [{ place: "scenes", message: `There are ${scenes.length}, and usually ${USUALLY_MOST.scenes} are the most. Are these two chapters?` }] : []);

const unusuallyManySentences = ({ lesson: { scenes } }) => scenes.flatMap(({ sentences }, i) => (sentences.length > USUALLY_MOST.sentences
  ? [{ place: `scene ${i + 1}`, message: `It has ${sentences.length} sentences, and usually ${USUALLY_MOST.sentences} are the most. Does one picture carry all of them?` }] : []));

const noSources = ({ lesson: { sources } }) => (sources.length ? [] : [{ place: "sources", message: "There are none. Does this chapter say only what another one has a source for?" }]);

/** The list at the side has it in full. */
const cutTitle = ({ cutTitles: [cut] = [] }) => (cut ? [{ place: "title", message: `Above the picture only its beginning can be read ${cut.size}. Would a shorter one do?` }] : []);

/** Looks at one chapter by itself, whatever the others are like. */
async function checkChapter(chapter, { tour, language }, { picturesFolder, look }) {
  const gaps = [...unreadableSentences(chapter), ...unreadableTrials(chapter)];
  if (gaps.length) return { ...NOTHING, problems: gaps };

  // Each scene has a page of its own, so that one that breaks leaves the others. A tour without a title is a problem of the plan, not of this chapter.
  const pages = chapter.scenes.map((scene) => (options) => buildTourPage({ tour: { ...tour, title: String(tour.title ?? ""), chapters: [{ ...chapter, scenes: [scene] }] }, language }, options));
  const seen = await look(chapter, { pages, picturesFolder: join(picturesFolder, chapter.id) });
  return judge({ lesson: { ...chapter, isFromOwnMaterial: tour.isFromOwnMaterial }, language, texts: textsOfChapter(chapter, seen.textsInPictures), ...seen }, [unusuallyManyScenes, unusuallyManySentences, noSources, cutTitle]);
}

/** The title and the subtitle stand there before the first chapter begins, and any chapter can have the source for them. So nobody can judge them before all chapters can be read. */
function judgeTitles({ tour, language }) {
  const { chapters } = tour;
  const all = (name) => chapters.flatMap((chapter) => chapter[name]);
  // The words of the first chapter count, for that is what is told next.
  const lesson = withFileNames({ sources: all("sources"), invented: all("invented"), names: all("names"), abbreviations: Object.assign({}, ...all("abbreviations").toReversed()) });
  const texts = textsOfPlan(tour);
  const isOfPlan = ({ place }) => texts.some((text) => text.isOfPlan && text.place === place);
  const ask = (rules) => rules.flatMap((rule) => rule({ lesson, texts, language })).filter(isOfPlan);
  return { problems: ask([unexplainedAbbreviations, claimsWithoutSource]), questions: ask([doubtfulClaims, doubtfulAbbreviations]) };
}

function problemsOfWhole(tour) {
  const { chapters } = tour;
  if (!chapters.length) return [];
  const isInShortWay = ({ inShortWay }) => inShortWay;
  return [
    ...(chapters.some(isInShortWay) ? [] : [{ place: "tour", message: "The short way is empty. Mark the chapters it needs with inShortWay: true." }]),
    // One that cannot be read may have some.
    ...(chapters.some(({ sources, isBeingMade }) => isBeingMade || !sources || sources.length) ? [] : [{ place: "tour", message: "None of its chapters names a source." }]),
    ...problemsOfOwnMaterial({ saysSo: tour.isFromOwnMaterial, sources: chapters.flatMap(({ sources = [] }) => sources), place: "tour", isIncomplete: chapters.some(({ sources, isBeingMade }) => isBeingMade || !sources) }),
    ...pathsInPlan(tour),
  ];
}

const unusuallyManyChapters = ({ chapters }) => (chapters.length > USUALLY_MOST.chapters
  ? [{ place: "tour", message: `It has ${chapters.length} chapters, and usually ${USUALLY_MOST.chapters} are the most. Is each of them needed?` }] : []);

/** What only somebody who reads all of it can notice. */
const toldInOtherWords = ({ chapters }) => (chapters.length > 1
  ? [{ place: "tour", message: "Does a chapter say again in other words what another one has said, or something that does not fit it? This check notices only the same words, so read the whole text once." }] : []);

/** How the chapters fit together. `readable` are those that can be told, and `ends` the pictures their scenes end with. */
async function checkWhole({ tour, language }, { readable, ends, picturesFolder, compare }) {
  const sentences = readable.flatMap((chapter) => placedBeats(chapter).map(({ text, place }) => ({ chapter, text, place: `${chapter.place}, ${place}` })));
  const titles = readable.length && readable.length === tour.chapters.length ? judgeTitles({ tour, language }) : NOTHING;
  return {
    problems: [...problemsOfWhole(tour), ...titles.problems],
    questions: [...titles.questions, ...unusuallyManyChapters(tour), ...repeatedSentences(sentences), ...toldInOtherWords(tour)],
    pictures: await compare(ends, { picturesFolder }),
  };
}

/**
 * Checks a tour, or `onlyChapter` of it, so that several can be made side by side. Returns the same as `checkLesson`. The whole tour gets sheets with the picture
 * each scene ends with, too: only there can somebody see whether the chapters look alike.
 */
export async function checkTour(tourFile, { outFolder, onlyChapter, look, compare }) {
  const loaded = await loadTour(tourFile, { onlyReady: onlyChapter === undefined });
  const { tour, language } = loaded;
  const wanted = requireChapters(onlyChapter, tour);
  const picturesFolder = join(outFolder, `${tour.id ?? "tour"}.${language.code}.pictures`);
  const chosen = problemsByChapter(tour.chapters).filter(({ chapter }) => wanted.includes(chapter));
  const found = [{ ...NOTHING, problems: problemsOfPlan(tour) }];

  // One after the other: each look takes several tabs of Chrome.
  for (const { chapter, problems } of chosen) {
    if (chapter.isBeingMade) { found.push({ ...NOTHING, problems: [...problems, { place: chapter.place, message: "It is marked with isBeingMade. Take that away once it is ready." }] }); continue; }
    if (problems.length) { found.push({ ...NOTHING, problems }); continue; }
    const checked = await checkChapter(chapter, loaded, { picturesFolder, look });
    const withChapter = ({ place, message }) => ({ place: `${chapter.place}, ${place}`, message });
    found.push({ ...checked, problems: checked.problems.map(withChapter), questions: checked.questions.map(withChapter) });
  }

  if (onlyChapter === undefined) {
    const readable = chosen.filter(({ chapter, problems }) => !chapter.isBeingMade && !problems.length).map(({ chapter }) => chapter);
    found.push(await checkWhole(loaded, { readable, ends: found.flatMap(({ ends = [] }) => ends), picturesFolder, compare }));
  }
  return { problems: found.flatMap(({ problems }) => problems), questions: found.flatMap(({ questions }) => questions), pictures: found.flatMap(({ pictures }) => pictures) };
}
