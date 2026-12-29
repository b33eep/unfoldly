// Opens a lesson in Chrome, takes pictures of it, and notes what is to be seen there.
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildLesson } from "../build/build-lesson.js";
import { openChrome } from "../chrome.js";
import { loadLesson } from "../lesson.js";
import { describeScene, drawAndCollectNewTexts, drawPicture, holdTimeAndChance, showStill, watchTextsInPicture } from "./in-page.js";

const THEMES = ["dark", "light"];
const VIEWPORT = { width: 1280, height: 800 };
const TABS = 4;
// Long enough for everything in a scene to arrive where it belongs.
const FRAMES = 60;
const FRAME_MS = 50;

const placeOf = (telling, i) => `${telling} ${i + 1}, picture`;

const withoutVoice = async (beats) => beats;

async function openTab(browser, noteError) {
  const tab = await browser.newPage();
  tab.on("pageerror", noteError);
  tab.on("console", (message) => { if (message.type() === "error") noteError(message.text()); });
  await tab.setViewport(VIEWPORT);
  await tab.evaluateOnNewDocument(holdTimeAndChance);
  await tab.evaluateOnNewDocument(watchTextsInPicture);
  return tab;
}

/** Returns whether the page got as far as showing the lesson. If not, it has reported why. */
async function openLesson(tab, address, theme = THEMES[0]) {
  await tab.emulateMediaFeatures([{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: "reduce" }]);
  await tab.goto(address);
  return tab.evaluate(() => Boolean(globalThis.unfoldly));
}

/** Below the first line Chrome writes where in the bundled page it happened, which says nothing to an author. */
const firstLine = (message) => message.split("\n")[0];
// A scene can throw anything, also a bare text.
const messageOf = (thrown) => firstLine(String(thrown?.message ?? thrown));

/** Several tabs share the jobs. The results come in the order of the jobs. A job that breaks has none, and its error is kept. */
async function shareAmongTabs(browser, jobs) {
  const errors = [];
  const results = [];
  const open = jobs.entries();
  await Promise.all(Array.from({ length: TABS }, async () => {
    let place;
    const noteError = (thrown) => { errors.push({ place, message: messageOf(thrown) }); };
    const tab = await openTab(browser, noteError);
    for (const [i, job] of open) {
      ({ place } = job);
      results[i] = await job.run(tab).catch(noteError);
    }
  }));
  return { results, errors };
}

/** Names each error once: at the first step it happens in, or at the scene when it happens in all of them. */
function errorsByPlace(errors, { steps, asides }) {
  const places = [...steps.map((_, i) => placeOf("step", i)), ...asides.map((_, i) => placeOf("aside", i))];
  return [...new Set(errors.map(({ message }) => message))].map((message) => {
    const broken = places.filter((place) => errors.some((error) => error.message === message && error.place === place));
    const isEverywhere = steps.every((_, i) => broken.includes(placeOf("step", i)));
    return { place: isEverywhere || !broken.length ? "scene" : broken[0], message };
  });
}

/** The controls each telling ends with. */
const controlsAfter = (before, beats) => Object.assign({ ...before }, ...beats.map(({ show }) => show));

/** The controls after each sentence, for the steps one after the other. */
function controlsAlong(before, beats) {
  return beats.map((_, i) => controlsAfter(before, beats.slice(0, i + 1)));
}

/** Everything there is to do in Chrome, by what comes out of it. */
function jobsFor({ start, steps, asides }, address, { picturesFolder, everySentence }) {
  const inPage = (place, theme, use) => ({ place, run: async (tab) => ((await openLesson(tab, address, theme)) ? use(tab) : undefined) });
  const beforeStep = steps.map((_, i) => controlsAfter(start, steps.slice(0, i).flat()));
  const atEnd = controlsAfter(start, steps.flat());
  const readTexts = (place, pictures) => inPage(place, THEMES[0], (tab) => tab.evaluate(drawAndCollectNewTexts, pictures, FRAMES, FRAME_MS));

  const shoot = (place, theme) => {
    const [telling, i] = place.aside === undefined ? ["step", place.step] : ["aside", place.aside];
    const sentence = place.sentence === undefined ? "" : `.sentence-${place.sentence + 1}`;
    return inPage(placeOf(telling, i), theme, async (tab) => {
      const path = join(picturesFolder, `${telling}-${i + 1}${sentence}.${theme}.png`);
      await tab.evaluate(showStill, place, FRAMES, FRAME_MS);
      await tab.screenshot({ path });
      return path;
    });
  };

  return {
    scene: [inPage("scene", THEMES[0], (tab) => tab.evaluate(describeScene))],
    files: [
      ...THEMES.flatMap((theme) => [...steps.map((_, step) => shoot({ step }, theme)), ...asides.map((_, aside) => shoot({ aside }, theme))]),
      ...(everySentence ? [
        ...steps.flatMap((beats, step) => beats.map((_, sentence) => shoot({ step, sentence }, THEMES[0]))),
        ...asides.flatMap(({ beats }, aside) => beats.map((_, sentence) => shoot({ aside, sentence }, THEMES[0]))),
      ] : []),
    ],
    images: steps.map((beats, i) => inPage(placeOf("step", i), THEMES[0], (tab) => tab.evaluate(drawPicture, controlsAfter(beforeStep[i], beats), FRAMES, FRAME_MS))),
    textsAlongSteps: [readTexts("scene", steps.flatMap((beats, i) => controlsAlong(beforeStep[i], beats)))],
    // Asides can be opened in any order, so each is compared with the last step only.
    textsAlongAsides: asides.map(({ beats }, i) => readTexts(placeOf("aside", i), [atEnd, ...controlsAlong(atEnd, beats)])),
  };
}

async function runJobs(browser, jobs) {
  const { results, errors } = await shareAmongTabs(browser, Object.values(jobs).flat());
  const named = Object.entries(jobs).map(([name, { length }]) => [name, results.splice(0, length)]);
  return { ...Object.fromEntries(named), errors };
}

/** Joins the texts of all sentences of a step, or of an aside. */
function textsByPlace({ steps }, [alongSteps = []], alongAsides) {
  const perStep = steps.map((beats, step) => {
    const from = steps.slice(0, step).flat().length;
    return { step, texts: alongSteps.slice(from, from + beats.length).flat() };
  });
  return [...perStep, ...alongAsides.map((texts = [], aside) => ({ aside, texts: texts.slice(1).flat() }))];
}

/** Joins the pictures of a theme on one sheet, so that they can be compared at a glance. */
async function joinPictures(browser, files, { theme, picturesFolder, pageFolder }) {
  const path = join(picturesFolder, `overview.${theme}.png`);
  const page = join(pageFolder, `overview.${theme}.html`);
  const pictures = files.map((file) => `<img src="${pathToFileURL(file).href}">`).join("");
  await writeFile(page, `<style>body{margin:0;background:#888;display:grid;grid-template-columns:1fr 1fr;gap:8px}img{width:100%}</style>${pictures}`);
  const tab = await browser.newPage();
  await tab.setViewport({ width: 1600, height: 500 });
  await tab.goto(pathToFileURL(page).href);
  await tab.screenshot({ path, fullPage: true });
  return path;
}

/**
 * Puts pictures into the folder, in place of everything that was in it: every step and aside in dark and light, an
 * overview of both, and on request every sentence as it is being spoken. Returns what Chrome saw: those files as
 * `pictures`, the picture each step ends with as `images`, the texts in the pictures by step and aside, what the scene
 * says about itself, and the errors with their places.
 */
export async function lookInChrome(lessonFile, { picturesFolder, everySentence = false }) {
  const { lesson } = await loadLesson(lessonFile);
  const pageFolder = await mkdtemp(join(tmpdir(), "unfoldly-look-"));
  let browser;
  try {
    await rm(picturesFolder, { recursive: true, force: true });
    await mkdir(picturesFolder, { recursive: true });
    const page = await buildLesson(lessonFile, { outFolder: pageFolder, voice: withoutVoice }).catch((error) => error);
    if (page instanceof Error) return { errors: [{ place: "scene", message: page.message.replace(/\s+/g, " ") }], images: [], pictures: [], textsInPictures: [] };

    browser = await openChrome();
    const seen = await runJobs(browser, jobsFor(lesson, pathToFileURL(page).href, { picturesFolder, everySentence }));
    const files = seen.files.filter(Boolean);
    const overviews = [];
    for (const theme of THEMES) {
      const ofTheme = files.filter((file) => file.endsWith(`.${theme}.png`) && !file.includes(".sentence-"));
      if (ofTheme.length) overviews.push(await joinPictures(browser, ofTheme, { theme, picturesFolder, pageFolder }));
    }
    return {
      errors: errorsByPlace(seen.errors, lesson),
      scene: seen.scene[0],
      images: seen.images,
      pictures: [...files, ...overviews],
      textsInPictures: textsByPlace(lesson, seen.textsAlongSteps, seen.textsAlongAsides),
    };
  } finally {
    await browser?.close();
    await rm(pageFolder, { recursive: true, force: true });
  }
}
