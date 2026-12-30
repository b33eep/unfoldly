// Opens a lesson in Chrome, takes pictures of it, and notes what is to be seen there.
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildLesson } from "../build/build-lesson.js";
import { openChrome } from "../chrome.js";
import { loadLesson } from "../lesson.js";
import * as in3D from "./in-3d-page.js";
import * as inFlat from "./in-flat-page.js";
import { describeScene, holdTimeAndChance } from "./in-page.js";
import { controlsAfter, tellingsOf } from "./tellings.js";
import { momentsOfTrial, trialOf } from "./trials.js";

const WIDE = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
// With the bars of the browser, or a phone from some years ago.
const SMALL_PHONE = { width: 375, height: 620 };
/**
 * The ways a reader may see the page. The first one is used for everything that needs only one, and for a picture of each sentence.
 * Those without `columns` have no pictures of their own. What is dark is cut off unseen in the dark, so a phone is looked at in both
 * themes. What is flat gets smaller where there is less room, so its letters are measured on a small phone as well. In a wide window there is mostly room beside the picture, so its light look is content with the end of each step.
 */
const LOOKS = [
  { name: "dark", theme: "dark", viewport: WIDE, size: "in a wide window", columns: 2 },
  { name: "light", theme: "light", viewport: WIDE, size: "in a wide window", columns: 2, isOnlyAtEnd: true },
  { name: "phone", theme: "dark", viewport: PHONE, size: "on a phone", columns: 4 },
  { name: "phone-light", theme: "light", viewport: PHONE, size: "on a phone" },
  { name: "small-phone", theme: "dark", viewport: SMALL_PHONE, size: "on a small phone", isOnlyForLetters: true },
];
const COLUMNS_OF_SENTENCES = 3;
const SHEET_WIDTH = 1600;
// Whoever looks at a taller one sees it so much smaller that small labels cannot be read.
const TALLEST_SHEET = 2100;
const TABS = 4;
// Long enough for everything in a scene to arrive where it belongs.
const FRAMES = 60;
const FRAME_MS = 50;

// Letters of a text in the picture have at least so many pixels, or nobody can read it on a phone.
const LEAST_LETTERS = 11;

// The engine complains about it as well, without saying in which sentence. The rules of the check name that.
const UNKNOWN_FOCUS = "Unknown focus part id";

// Without a graphics card Chrome never finishes a picture of a tab that lies behind another one.
const IN_ITS_OWN_WINDOW = { type: "window" };
// Several pages load at once, and without a graphics card each takes long. A slow machine is no fault of the lesson.
const LOADING_MS = 180_000;

const placeOf = (telling, i) => `${telling} ${i + 1}, picture`;

const withoutVoice = async (beats) => beats;

async function openTab(browser, noteError) {
  const tab = await browser.newPage(IN_ITS_OWN_WINDOW);
  tab.on("pageerror", noteError);
  tab.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes(UNKNOWN_FOCUS)) noteError(message.text());
  });
  await tab.evaluateOnNewDocument(holdTimeAndChance);
  await tab.evaluateOnNewDocument(in3D.watchTextsInPicture);
  return tab;
}

/** Returns what to look at the lesson with, which depends on its scene, or nothing if the page did not get as far as showing it. Then it has reported why. */
async function openLesson(tab, address, { theme, viewport } = LOOKS[0]) {
  await tab.setViewport(viewport);
  await tab.emulateMediaFeatures([{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: "reduce" }]);
  await tab.goto(address, { timeout: LOADING_MS });
  const isFlat = await tab.evaluate(() => globalThis.unfoldly?.isFlat);
  if (isFlat === undefined) return undefined;
  return isFlat ? inFlat : in3D;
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
      results[i] = await job.run(tab, noteError).catch(noteError);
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

/** The controls after each sentence, and then as the reader can set them. */
function controlsAlong({ beats, before }) {
  return [...beats.map((_, i) => controlsAfter(before, beats.slice(0, i + 1))), ...momentsOfTrial({ beats, before }).map(({ controls }) => controls)];
}

/** Everything there is to do in Chrome, by what comes out of it. */
function jobsFor(lesson, address, picturesFolder) {
  const onPage = (place, look, use) => ({
    place,
    run: async (tab, noteError) => {
      const eyes = await openLesson(tab, address, look);
      return eyes ? use(tab, eyes, noteError) : undefined;
    },
  });
  const tellings = tellingsOf(lesson);
  let is3D = false; // Known once the scene has described itself, which is the first job.
  const steps = tellings.filter(({ kind }) => kind === "step"), asides = tellings.filter(({ kind }) => kind === "aside");
  const draw = (place, controls) => onPage(place, LOOKS[0], async (tab, eyes) => (
    (await tab.evaluate(eyes.drawPicture, controls, FRAMES, FRAME_MS)) ?? tab.screenshot({ encoding: "base64" })
  ));
  const readTexts = (place, pictures) => onPage(place, LOOKS[0], (tab, eyes) => tab.evaluate(eyes.drawAndCollectNewTexts, pictures, FRAMES, FRAME_MS));

  /** Draws what the reader can make of the picture. Each on a page of its own, so that what moves by itself has moved equally far. */
  const drawTrial = (telling) => {
    const { kind, index, beats } = telling;
    const pictures = momentsOfTrial(telling).filter(({ isShown }) => isShown).map(({ controls }) => draw(placeOf(kind, index), controls));
    return {
      place: placeOf(kind, index),
      run: async (tab) => {
        const images = [];
        for (const picture of pictures) images.push(await picture.run(tab));
        return { place: `${kind} ${index + 1}, sentence ${beats.length}`, control: trialOf(beats).control, images };
      },
    };
  };

  /**
   * In each look the end, and every sentence unless the look says otherwise, with what the reader can set there. A sentence that is cut off leaves a picture in any look. One page shows them one after the other: opening it takes the longest.
   * After a scene has broken its page stands still, so the next picture needs a new one.
   */
  const shootTelling = (telling, look) => onPage(placeOf(telling.kind, telling.index), look, async (tab, eyes, noteError) => {
    const { kind, index, beats } = telling;
    const name = `${kind}-${index + 1}`;
    const inSentence = (sentence, suffix = "", { change, isShown = true } = {}) => (
      { sentence, change, file: `${name}.sentence-${sentence + 1}${suffix}.${look.name}.png`, isWanted: isShown && look === LOOKS[0] }
    );
    const spoken = look.isOnlyAtEnd ? [] : [...beats.map((_, sentence) => inSentence(sentence)), ...momentsOfTrial(telling).map((moment, i) => inSentence(beats.length - 1, `.try-${i + 1}`, moment))];
    const files = [], cutOff = [], tooSmall = [];
    let isBroken = false;
    for (const { sentence, change, file, isWanted } of [...spoken, { file: `${name}.${look.name}.png`, isWanted: Boolean(look.columns) }]) {
      try {
        if (isBroken) await openLesson(tab, address, look);
        isBroken = false;
        const { edges, small } = await tab.evaluate(eyes.showStillAndFindFaults, { [kind]: index, sentence, change }, FRAMES, FRAME_MS, LEAST_LETTERS);
        if (!look.isOnlyForLetters) cutOff.push(...edges.map((edge) => ({ telling: `${kind} ${index + 1}`, sentence, change, size: look.size, edge })));
        tooSmall.push(...small.map((text) => ({ place: `${kind} ${index + 1}`, look: LOOKS.indexOf(look), size: look.size, least: LEAST_LETTERS, ...text })));
        if (!isWanted && (look.isOnlyForLetters || !edges.length)) continue;
        await tab.screenshot({ path: join(picturesFolder, file) });
        files.push(join(picturesFolder, file));
      } catch (error) {
        isBroken = true;
        noteError(error);
      }
    }
    return { files, cutOff, tooSmall };
  });

  const describe = async (tab) => {
    const scene = await tab.evaluate(describeScene);
    is3D = !scene.isFlat;
    return scene;
  };
  /** In 3D the letters cannot be measured, and opening a page takes the longest. */
  const unlessIn3D = (job) => ({ ...job, run: async (...tools) => (is3D ? undefined : job.run(...tools)) });

  return {
    scene: [onPage("scene", LOOKS[0], describe)],
    shots: LOOKS.flatMap((look) => tellings.map((telling) => (look.isOnlyForLetters ? unlessIn3D(shootTelling(telling, look)) : shootTelling(telling, look)))),
    images: steps.map(({ index, beats, before }) => draw(placeOf("step", index), controlsAfter(before, beats))),
    trials: tellings.filter(({ beats }) => trialOf(beats)).map(drawTrial),
    textsAlongSteps: [readTexts("scene", steps.flatMap(controlsAlong))],
    // Asides can be opened in any order, so each is compared with the last step only.
    textsAlongAsides: asides.map((aside) => readTexts(placeOf("aside", aside.index), [aside.before, ...controlsAlong(aside)])),
  };
}

async function runJobs(browser, jobs) {
  const { results, errors } = await shareAmongTabs(browser, Object.values(jobs).flat());
  const named = Object.entries(jobs).map(([name, { length }]) => [name, results.splice(0, length)]);
  return { ...Object.fromEntries(named), errors };
}

/** Joins the texts of all sentences of a step, or of an aside. */
function textsByPlace(lesson, [alongSteps = []], alongAsides) {
  let taken = 0;
  const perStep = tellingsOf(lesson).filter(({ kind }) => kind === "step").map((telling) => {
    const { length } = controlsAlong(telling);
    return { step: telling.index, texts: alongSteps.slice(taken, (taken += length)).flat() };
  });
  return [...perStep, ...alongAsides.map((texts = [], aside) => ({ aside, texts: texts.slice(1).flat() }))];
}

/** The jobs go through the whole lesson once for each look. */
function inOrderOfLesson(shots, { steps, asides }) {
  const tellings = steps.length + asides.length;
  return Array.from({ length: tellings }, (_, telling) => LOOKS.map((_look, i) => shots[i * tellings + telling])).flat();
}

/** Spreads the pictures of one look over as many sheets as it takes for none to get too tall. */
function sheetsOf(name, files, { columns, viewport }) {
  const rowHeight = (SHEET_WIDTH / columns) * (viewport.height / viewport.width);
  const most = columns * Math.max(1, Math.floor(TALLEST_SHEET / rowHeight));
  const count = Math.ceil(files.length / most);
  return Array.from({ length: count }, (_, i) => ({ sheet: i ? `${name}-${i + 1}` : name, columns, shown: files.slice(i * most, (i + 1) * most) }));
}

/** Joins pictures on one sheet, so that they can be compared at a glance. */
async function joinPictures(browser, files, { sheet, columns, picturesFolder, pageFolder }) {
  const path = join(picturesFolder, `${sheet}.png`);
  const page = join(pageFolder, `${sheet}.html`);
  const pictures = files.map((file) => `<img src="${pathToFileURL(file).href}">`).join("");
  await writeFile(page, `<style>body{margin:0;background:#888;display:grid;grid-template-columns:repeat(${columns},1fr);gap:8px}img{width:100%}</style>${pictures}`);
  const tab = await browser.newPage(IN_ITS_OWN_WINDOW);
  await tab.setViewport({ width: SHEET_WIDTH, height: 500 });
  await tab.goto(pathToFileURL(page).href);
  await tab.screenshot({ path, fullPage: true });
  return path;
}

/**
 * Puts pictures into the folder, in place of everything that was in it: every step and aside in dark, light and on a phone, every
 * sentence as it is being spoken, and an overview of each kind. Returns what Chrome saw: those files as
 * `pictures`, the picture each step ends with as `images`, those the reader can make at each of the `trials`, where a picture is `cutOff` at an edge of the page and which text in it is `tooSmall`, each with the size of the page, the texts in the pictures by step and aside, what the scene
 * says about itself, and the errors with their places.
 */
export async function lookInChrome(lessonFile, { picturesFolder }) {
  const { lesson } = await loadLesson(lessonFile);
  const pageFolder = await mkdtemp(join(tmpdir(), "unfoldly-look-"));
  let browser;
  try {
    await rm(picturesFolder, { recursive: true, force: true });
    await mkdir(picturesFolder, { recursive: true });
    // The questions of the chapters take room from the picture. A chapter whose scene breaks must not hide this lesson.
    const page = await buildLesson(lessonFile, { outFolder: pageFolder, voice: withoutVoice, onlyListsChapters: true }).catch((error) => error);
    if (page instanceof Error) return { errors: [{ place: "scene", message: page.message.replace(/\s+/g, " ") }], images: [], pictures: [], textsInPictures: [] };

    browser = await openChrome();
    const seen = await runJobs(browser, jobsFor(lesson, pathToFileURL(page).href, picturesFolder));
    const shots = seen.shots.filter(Boolean);
    const taken = shots.flatMap((shot) => shot.files);
    const isOfSentence = (file) => file.includes(".sentence-");
    const sentenceFiles = taken.filter(isOfSentence), files = taken.filter((file) => !isOfSentence(file));
    const takenIn = ({ name }, among) => among.filter((file) => file.endsWith(`.${name}.png`));
    const sheets = [
      ...LOOKS.filter(({ columns }) => columns).flatMap((look) => sheetsOf(`overview.${look.name}`, takenIn(look, files), look)),
      ...sheetsOf(`sentences.${LOOKS[0].name}`, takenIn(LOOKS[0], sentenceFiles), { ...LOOKS[0], columns: COLUMNS_OF_SENTENCES }),
    ];
    const overviews = await Promise.all(sheets.map(({ shown, ...sheet }) => joinPictures(browser, shown, { ...sheet, picturesFolder, pageFolder })));
    return {
      errors: errorsByPlace(seen.errors, lesson),
      scene: seen.scene[0],
      images: seen.images,
      trials: seen.trials.filter(Boolean),
      cutOff: inOrderOfLesson(seen.shots, lesson).flatMap((shot) => shot?.cutOff ?? []),
      tooSmall: inOrderOfLesson(seen.shots, lesson).flatMap((shot) => shot?.tooSmall ?? []),
      pictures: [...files, ...sentenceFiles, ...overviews],
      textsInPictures: textsByPlace(lesson, seen.textsAlongSteps, seen.textsAlongAsides),
    };
  } finally {
    await browser?.close();
    await rm(pageFolder, { recursive: true, force: true });
  }
}
