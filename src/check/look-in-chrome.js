// Opens a lesson or a chapter of a tour in Chrome, takes pictures of it, and notes what is to be seen there.
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { IN_ITS_OWN_WINDOW, withChromeAndFolder } from "./chrome-session.js";
import * as in3D from "./in-3d-page.js";
import * as inFlat from "./in-flat-page.js";
import { describeScene, findTextsWithoutRoom, holdTimeAndChance } from "./in-page.js";
import { LOOKS } from "./looks.js";
import { joinOnSheets, sheetsOfTellings, takenIn } from "./sheets.js";
import { controlsAfter, tellingsOf } from "./tellings.js";
import { trialsOf } from "./trials.js";

const TABS = 4;
// Long enough for everything in a scene to arrive where it belongs.
const FRAMES = 60;
const FRAME_MS = 50;

// Letters of a text in the picture have at least so many pixels, or nobody can read it on a phone.
const LEAST_LETTERS = 11;

// The engine complains about it as well, without saying in which sentence. The rules of the check name that.
const UNKNOWN_FOCUS = "Unknown focus part id";

// Several pages load at once, and without a graphics card each takes long. A slow machine is no fault of the lesson.
const LOADING_MS = 180_000;

const nameOf = ({ kind, index }) => `${kind} ${index + 1}`;
const placeOf = (telling) => `${nameOf(telling)}, picture`;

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

/** Returns what to look at the page with, which depends on its scene, or nothing if it was not built or did not get as far as showing it. Then it is known why. */
async function openPage(tab, address, { theme, viewport }) {
  if (!address) return undefined;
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

/**
 * Names each error once: at the first step it happens in, or at the scene when it happens in all of them. The scenes of a chapter have nothing to do with each
 * other, so there it is named at each, unless none is without it: then it is mostly a file they share.
 */
function errorsByPlace(errors, tellings) {
  const main = tellings.filter(({ kind }) => kind !== "aside").map(placeOf);
  const isChapter = tellings[0].kind === "scene";
  const places = tellings.map(placeOf);
  const named = [...new Set(errors.map(({ message }) => message))].flatMap((message) => {
    const broken = places.filter((place) => errors.some((error) => error.message === message && error.place === place));
    const isEverywhere = main.every((place) => broken.includes(place));
    if (isChapter) return (isEverywhere && main.length > 1 ? ["every scene"] : broken).map((place) => ({ place, message }));
    return [{ place: isEverywhere || !broken.length ? "scene" : broken[0], message }];
  });
  // Several tabs look at once, so the errors come in any order. What is not in one place comes first.
  return named.toSorted((one, other) => places.indexOf(one.place) - places.indexOf(other.place));
}

/** The controls after each sentence, and then as the reader can set them. */
function controlsAlong(telling) {
  const { beats, before } = telling;
  return [...beats.map((_, i) => controlsAfter(before, beats.slice(0, i + 1))), ...trialsOf(telling).flatMap(({ moments }) => moments.map(({ controls }) => controls))];
}

/** Everything there is to do in Chrome, by what comes out of it. The tellings of a lesson share a page, and each scene of a chapter has its own. */
function jobsFor(tellings, addresses, picturesFolder) {
  const isChapter = tellings[0].kind === "scene";
  const pageOf = ({ index }) => (isChapter ? index : 0);
  const onPage = (telling, look, use, place = placeOf(telling)) => ({
    place,
    run: async (tab, noteError) => {
      const eyes = await openPage(tab, addresses[pageOf(telling)], look);
      return eyes ? use(tab, eyes, noteError) : undefined;
    },
  });
  const isIn3D = []; // By page. Known once a scene has described itself, which the first jobs do.
  const steps = tellings.filter(({ kind }) => kind !== "aside"), asides = tellings.filter(({ kind }) => kind === "aside");
  const draw = (telling, controls) => onPage(telling, LOOKS[0], async (tab, eyes) => (
    (await tab.evaluate(eyes.drawPicture, controls, FRAMES, FRAME_MS)) ?? (await tab.$("#picture")).screenshot({ encoding: "base64" })
  ));
  const readTexts = (telling, pictures, place) => onPage(telling, LOOKS[0], (tab, eyes) => tab.evaluate(eyes.drawAndCollectNewTexts, pictures, FRAMES, FRAME_MS), place);

  /** Draws what the reader can make of the picture. Each on a page of its own, so that what moves by itself has moved equally far. */
  const drawTrial = (telling, { sentence, control, moments }) => {
    const pictures = moments.filter(({ isShown }) => isShown).map(({ controls }) => draw(telling, controls));
    return {
      place: placeOf(telling),
      run: async (tab) => {
        const images = [];
        for (const picture of pictures) images.push(await picture.run(tab));
        return { place: `${nameOf(telling)}, sentence ${sentence + 1}`, page: pageOf(telling), control, images };
      },
    };
  };

  /** What to show of a telling: each sentence, and after it what the reader can set there. */
  function momentsAlong(telling) {
    const trials = trialsOf(telling);
    return telling.beats.flatMap((_, sentence) => [
      { sentence, suffix: "", isShown: true },
      ...trials.filter((trial) => trial.sentence === sentence).flatMap(({ moments }) => moments.map(({ change, isShown }, i) => ({ sentence, change, suffix: `.try-${i + 1}`, isShown }))),
    ]);
  }

  /**
   * In each look the end, and every sentence unless the look says otherwise, with what the reader can set there. A sentence that is cut off leaves a picture in any look. One page shows them one after the other: opening it takes the longest.
   * After a scene has broken its page stands still, so the next picture needs a new one.
   */
  const shootTelling = (telling, look) => onPage(telling, look, async (tab, eyes, noteError) => {
    const { kind, index } = telling;
    const name = `${kind}-${index + 1}`;
    const spoken = look.isOnlyAtEnd ? [] : momentsAlong(telling).map(({ sentence, change, suffix, isShown }) => (
      { sentence, change, file: `${name}.sentence-${sentence + 1}${suffix}.${look.name}.png`, isWanted: isShown && look === LOOKS[0] }
    ));
    const files = [], cutOff = [], tooSmall = [], overlaps = [], tooLong = [], cutTitles = [];
    let isBroken = false;
    for (const { sentence, change, file, isWanted } of [...spoken, { file: `${name}.${look.name}.png`, isWanted: Boolean(look.columns) }]) {
      try {
        if (isBroken) await openPage(tab, addresses[pageOf(telling)], look);
        isBroken = false;
        const place = isChapter ? { sentence, change } : { [kind]: index, sentence, change };
        const { edges, small, overlapping } = await tab.evaluate(eyes.showStillAndFindFaults, place, FRAMES, FRAME_MS, LEAST_LETTERS);
        const seen = { telling: nameOf(telling), sentence, change, size: look.size };
        if (isChapter && !change) {
          const { isTooLong, isTitleCut } = await tab.evaluate(findTextsWithoutRoom);
          if (isTooLong) tooLong.push(seen);
          if (isTitleCut) cutTitles.push(seen);
        }
        overlaps.push(...overlapping.map((texts) => ({ ...seen, texts })));
        tooSmall.push(...small.map((text) => ({ place: nameOf(telling), look: LOOKS.indexOf(look), size: look.size, least: LEAST_LETTERS, ...text })));
        if (!look.isOnlyForLetters) cutOff.push(...edges.map((edge) => ({ ...seen, isFlat: eyes === inFlat, edge })));
        if (!isWanted && (look.isOnlyForLetters || !edges.length)) continue;
        await tab.screenshot({ path: join(picturesFolder, file) });
        files.push(join(picturesFolder, file));
      } catch (error) {
        isBroken = true;
        noteError(error);
      }
    }
    return { files, cutOff, tooSmall, overlaps, tooLong, cutTitles };
  });

  const describe = (telling, place) => onPage(telling, LOOKS[0], async (tab) => {
    const scene = await tab.evaluate(describeScene);
    isIn3D[pageOf(telling)] = !scene.isFlat;
    return scene;
  }, place);
  /** In 3D the letters cannot be measured, and opening a page takes the longest. */
  const unlessIn3D = (telling, job) => ({ ...job, run: async (...tools) => (isIn3D[pageOf(telling)] ? undefined : job.run(...tools)) });

  return {
    scenes: isChapter ? steps.map((telling) => describe(telling)) : [describe(steps[0], "scene")],
    shots: LOOKS.flatMap((look) => tellings.map((telling) => (look.isOnlyForLetters ? unlessIn3D(telling, shootTelling(telling, look)) : shootTelling(telling, look)))),
    images: steps.map((telling) => draw(telling, controlsAfter(telling.before, telling.beats))),
    trials: tellings.flatMap((telling) => trialsOf(telling).map((trial) => drawTrial(telling, trial))),
    // The steps are one picture that grows, so only what is new in each counts.
    textsAlongSteps: isChapter ? steps.map((telling) => readTexts(telling, controlsAlong(telling))) : [readTexts(steps[0], steps.flatMap(controlsAlong), "scene")],
    // Asides can be opened in any order, so each is compared with the last step only.
    textsAlongAsides: asides.map((aside) => readTexts(aside, [aside.before, ...controlsAlong(aside)])),
  };
}

async function runJobs(browser, jobs) {
  const { results, errors } = await shareAmongTabs(browser, Object.values(jobs).flat());
  const named = Object.entries(jobs).map(([name, { length }]) => [name, results.splice(0, length)]);
  return { ...Object.fromEntries(named), errors };
}

/** Joins the texts of all sentences of a step, a scene or an aside. */
function textsByPlace(tellings, alongSteps, alongAsides) {
  let taken = 0;
  const perStep = tellings.filter(({ kind }) => kind !== "aside").map((telling) => {
    const { kind, index } = telling;
    if (kind === "scene") return { scene: index, texts: (alongSteps[index] ?? []).flat() };
    const { length } = controlsAlong(telling);
    return { step: index, texts: (alongSteps[0] ?? []).slice(taken, (taken += length)).flat() };
  });
  return [...perStep, ...alongAsides.map((texts = [], aside) => ({ aside, texts: texts.slice(1).flat() }))];
}

/** The jobs go through everything once for each look. */
const inOrderOfTelling = (shots, { length }) => Array.from({ length }, (_, telling) => LOOKS.map((_look, i) => shots[i * length + telling])).flat();

/** Builds each page in a folder of its own, for they can have the same name. Returns their addresses, and why there is none, each in their order. */
async function buildPages(pages, pageFolder) {
  const built = await Promise.allSettled(pages.map((build, i) => build({ outFolder: join(pageFolder, String(i)), voice: withoutVoice })));
  return {
    addresses: built.map(({ value }) => value && pathToFileURL(value).href),
    reasons: built.map(({ reason }) => reason?.message.replace(/\s+/g, " ")),
  };
}

/**
 * Opens a lesson, or a chapter of a tour in its place. `pages` build what is looked at: one page for a lesson, and one for each scene of a chapter.
 * Puts pictures into the folder, in place of everything that was in it: every step, aside or scene in dark, light and on a phone, every
 * sentence as it is being spoken, and an overview of each kind. Returns what Chrome saw: those files as
 * `pictures`, among them as `ends` those each step, aside or scene ends with, what each step or scene ends with as `images` to compare, those the reader can make at each of the `trials`, where a picture is `cutOff` at an edge of the page, which text in it
 * is `tooSmall` and which `overlaps` another, where a sentence is `tooLong` for the lines there are and the title of a chapter is one of the `cutTitles`, each with the size of the page, the texts in the pictures by step, scene and aside, what the `scenes` say about themselves, and the errors with their places.
 */
export function lookInChrome(lesson, { pages, picturesFolder }) {
  const tellings = tellingsOf(lesson);
  return withChromeAndFolder(async (pageFolder, open) => {
    await rm(picturesFolder, { recursive: true, force: true });
    await mkdir(picturesFolder, { recursive: true });
    const { addresses, reasons } = await buildPages(pages, pageFolder);
    const notBuilt = reasons.flatMap((message, i) => (message ? [{ place: lesson.scenes ? placeOf(tellings[i]) : "scene", message }] : []));
    if (!addresses.some(Boolean)) return { errors: errorsByPlace(notBuilt, tellings), images: [], pictures: [], textsInPictures: [] };

    const browser = await open();
    const seen = await runJobs(browser, jobsFor(tellings, addresses, picturesFolder));
    const taken = seen.shots.filter(Boolean).flatMap((shot) => shot.files);
    const isOfSentence = (file) => file.includes(".sentence-");
    const sentenceFiles = taken.filter(isOfSentence), files = taken.filter((file) => !isOfSentence(file));
    const sheets = await joinOnSheets(browser, sheetsOfTellings({ files, sentenceFiles }), { picturesFolder, pageFolder });
    const faults = (name) => inOrderOfTelling(seen.shots, tellings).flatMap((shot) => shot?.[name] ?? []);
    return {
      errors: errorsByPlace([...notBuilt, ...seen.errors], tellings),
      scenes: seen.scenes,
      images: seen.images,
      trials: seen.trials.filter(Boolean).map((trial) => ({ ...trial, isInScene: Boolean(seen.scenes[trial.page]?.controls?.includes?.(trial.control)) })),
      cutOff: faults("cutOff"),
      tooSmall: faults("tooSmall"),
      overlaps: faults("overlaps"),
      tooLong: faults("tooLong"),
      cutTitles: faults("cutTitles"),
      pictures: [...files, ...sentenceFiles, ...sheets],
      ends: takenIn(LOOKS[0], files),
      textsInPictures: textsByPlace(tellings, seen.textsAlongSteps, seen.textsAlongAsides),
    };
  });
}
