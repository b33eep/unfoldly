import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { buildLesson } from "../src/build/build-lesson.js";
import { loadLanguage } from "../src/languages.js";
import { tourCopy } from "../test/fixtures/tour-copy.js";
import { browserPage, prepareLesson, rest } from "./browser-page.js";

let tour;
let offline;
before(async () => {
  tour = await prepareLesson("en", new URL("../test/fixtures/tour/en.mjs", import.meta.url));
  offline = pathToFileURL(tour.file).href;
});
after(() => tour?.remove());

const isDone = () => globalThis.unfoldly.state().done;

/** Writes down every sentence that is told, with its scene. */
const noteWhatIsTold = (page) => page.evaluate(() => {
  globalThis.told = [];
  setInterval(() => {
    const { scene, saying, at } = globalThis.unfoldly.state();
    if (at > 0 && globalThis.told.at(-1) !== `${scene}: ${saying}`) globalThis.told.push(`${scene}: ${saying}`);
  }, 20);
});
const whatWasTold = (page) => page.evaluate(() => globalThis.told);

const WHOLE = [
  "drops: It rains.", "drops: Drops fall on a hill.", "drops: Most of them stay there.",
  "ways: One drop runs away.", "ways: One goes down.",
  "stone: Here is a stone.", "stone: Water flows around it.", "clay: Clay holds it back.",
  "glass: Here it comes out.", "glass: The glass is full.",
];

const SHORT = WHOLE.filter((sentence) => !/^(stone|clay)/.test(sentence));

/** Measures how long the tour takes from its first sound to its end, in seconds. */
const measure = (page) => page.evaluate(() => {
  const timer = setInterval(() => {
    const { at, done } = globalThis.unfoldly.state();
    if (at > 0) globalThis.begun ??= performance.now();
    if (!done) return;
    globalThis.took = (performance.now() - globalThis.begun) / 1000;
    clearInterval(timer);
  }, 20);
});
const noteLastVoice = (page) => page.evaluate(() => {
  const { play } = HTMLMediaElement.prototype;
  HTMLMediaElement.prototype.play = function noted() { globalThis.lastVoice = this; return play.call(this); };
});
const inSeconds = (clock) => clock.split(":").reduce((minutes, seconds) => minutes * 60 + Number(seconds), 0);
const shownTimes = async (page) => (await page.$eval("#time", (time) => time.textContent)).split(" of ").map(inSeconds);
const textsOf = (page, selector) => page.$$eval(selector, (all) => all.filter((one) => one.checkVisibility({ visibilityProperty: true })).map((one) => one.textContent));
const sceneIs = (id) => `globalThis.unfoldly.state().scene === ${JSON.stringify(id)} && globalThis.unfoldly.state().at > 0`;
const clickOn = (page, text, selector = "#contents button, #text span") => page.$$eval(selector, (all, wanted) => all.find((one) => one.textContent.includes(wanted)).click(), text);

describe("the page of a tour", { concurrency: 4, timeout: 90000 }, () => {
  test("after the start it goes through all scenes and chapters by itself, to the end, as long as it says", () => browserPage(offline, async ({ page, until, shoot, label }) => {
    await until(sceneIs("ways"));
    await shoot("tour");
    await until(sceneIs("stone"));
    await rest(800);
    await shoot("tour-in-3d");
    await until(() => globalThis.took);
    assert.deepEqual(await whatWasTold(page), WHOLE);
    const [gone, all] = await shownTimes(page), took = await page.evaluate(() => globalThis.took);
    assert.equal(gone, all);
    assert.ok(Math.abs(took - all) < 2.5, `it says ${all} seconds and took ${took}`);

    assert.equal(await label("pause"), "From the start");
    await page.click("#pause");
    await until(sceneIs("drops"));
  }, { beforeStart: async (page) => { await noteWhatIsTold(page); await measure(page); } }));

  test("the short way leaves out what is not marked for it, and its time holds at another speed too", () => browserPage(offline, async ({ page, until, shoot }) => {
    await page.click("#speed");
    await page.click("#speed");
    assert.equal(await page.$eval("#speed", (speed) => speed.textContent), "1.5×");
    assert.deepEqual(await textsOf(page, "#contents .left-out > button"), ["2Down into the ground"], "it stays in the list");
    await shoot("tour-short");
    await until(() => globalThis.took);
    assert.deepEqual(await whatWasTold(page), SHORT);
    const [gone, all] = await shownTimes(page), took = await page.evaluate(() => globalThis.took);
    assert.equal(gone, all);
    assert.ok(Math.abs(took - all) < 2.5, `it says ${all} seconds and took ${took}`);
  }, { startButton: "#start-short", beforeStart: async (page) => { await noteWhatIsTold(page); await measure(page); } }));

  test("a chapter the short way leaves out is told as an extra, and then the short way goes on where it was left", () => browserPage(offline, async ({ page, until }) => {
    await until(() => globalThis.unfoldly.state().saying === "Drops fall on a hill." && globalThis.unfoldly.state().at > 0.3);
    const before = await shownTimes(page);
    await clickOn(page, "Down into the ground");
    await until(sceneIs("stone"));
    const extra = await page.$eval("#extra", (line) => line.textContent);
    assert.match(extra, /^Extra 0:0[01] of 0:\d\d$/, "it says how long the extra takes");
    const during = await shownTimes(page);
    assert.ok(during[1] === before[1] && before[0] - during[0] <= 1, "and how far the short way is, which waits");
    await until(() => globalThis.told.at(-1).startsWith("glass"));
    assert.equal(await page.$eval("#extra", (line) => line.hidden), true);
    assert.deepEqual(await whatWasTold(page), [...SHORT.slice(0, 2), ...WHOLE.slice(5, 8), ...SHORT.slice(1, 6)]);

    await until(isDone);
    await clickOn(page, "Down into the ground");
    await until(sceneIs("clay"));
    await until(isDone);
    assert.equal((await whatWasTold(page)).at(-1), "clay: Clay holds it back.", "after the end of the short way nothing goes on");
  }, { startButton: "#start-short", beforeStart: noteWhatIsTold }));

  test("a click on a chapter, a scene or a sentence starts the voice there, also after a pause, and the list shows it", () => browserPage(offline, async ({ page, state, until }) => {
    const marked = () => textsOf(page, "#contents [aria-current]");
    await until(sceneIs("drops"));
    assert.deepEqual(await marked(), ["1Rain falls", "A cloud over a hill"]);
    assert.deepEqual(await textsOf(page, "#contents li li"), ["A cloud over a hill", "Three ways for a drop"], "only the open chapter shows its scenes");

    await page.click("#pause");
    await clickOn(page, "Most of them stay");
    await until(() => globalThis.unfoldly.state().saying === "Most of them stay there." && globalThis.unfoldly.state().at > 0);
    assert.deepEqual([(await state()).paused, (await state()).sim.view], [false, 1], "with the picture of the sentences before");
    assert.ok(await page.$eval('#picture [data-part="hill"]', (hill) => hill.classList.contains("lit")), "and what they point at");

    await page.click("#pause");
    await clickOn(page, "Out at the spring");
    await until(sceneIs("glass"));
    assert.deepEqual(await marked(), ["3Out at the spring", "A glass of water"]);

    await clickOn(page, "Down into the ground");
    await until(sceneIs("stone"));
    await page.click("#pause");
    await clickOn(page, "Where it stops");
    await until(sceneIs("clay"));
    assert.deepEqual([(await state()).paused, await marked()], [false, ["2Down into the ground", "Where it stops"]]);
  }));

  for (const [where, last] of [["two sentences", "Drops fall on a hill."], ["two scenes", "Most of them stay there."]]) {
    test(`a jump out of the rest between ${where} is not overtaken by what was next`, () => browserPage(offline, async ({ page, until }) => {
      await clickOn(page, last);
      await until(`globalThis.unfoldly.state().saying === ${JSON.stringify(last)} && globalThis.lastVoice.ended`);
      await clickOn(page, "Down into the ground");
      await until(() => globalThis.told.at(-1).includes("Water flows"));
      await rest(500);
      const told = await whatWasTold(page);
      assert.deepEqual(told.slice(told.indexOf(`drops: ${last}`)), [`drops: ${last}`, "stone: Here is a stone.", "stone: Water flows around it."]);
    }, { beforeStart: async (page) => { await noteWhatIsTold(page); await noteLastVoice(page); } }));
  }

  test("a pause and play, or another voice, within the rest between two scenes do not say the last sentence again", () => browserPage(offline, async ({ page, state, until }) => {
    await clickOn(page, "Most of them stay");
    await until(() => globalThis.unfoldly.state().saying.startsWith("Most") && globalThis.lastVoice.ended);
    await page.evaluate(() => { for (const id of ["pause", "pause", "voice"]) document.getElementById(id).click(); globalThis.isSilent = globalThis.lastVoice.ended; });
    assert.equal(await page.evaluate(() => globalThis.isSilent), true);
    await until(sceneIs("ways"), 3000);
    assert.equal((await state()).voice, "michael");
  }, { beforeStart: noteLastVoice }));

  test("jumping quickly several times leaves one voice, at the last place", () => browserPage(offline, async ({ page, state, until }) => {
    await until(sceneIs("drops"));
    await page.evaluate(() => {
      const click = (text) => [...document.querySelectorAll("#contents button, #text span")].find((one) => one.textContent.includes(text)).click();
      for (const text of ["Out at", "Down into", "Water flows", "Rain falls", "Three ways", "Down into", "Rain falls", "Drops fall"]) click(text);
    });
    await rest(600);
    const { scene, saying, at } = await state();
    assert.deepEqual([scene, saying, at > 0], ["drops", "Drops fall on a hill.", true]);
    assert.equal(await page.evaluate(() => [...globalThis.voices].filter((audio) => !audio.paused).length), 1);
  }, { beforeStart: (page) => page.evaluate(() => {
    globalThis.voices = new Set();
    const { play } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function noted() { globalThis.voices.add(this); return play.call(this); };
  }) }));

  test("a pause between two scenes holds the tour, and play goes on with the next one", () => browserPage(offline, async ({ page, state, until, label }) => {
    await clickOn(page, "Most of them stay");
    await until(() => globalThis.unfoldly.state().saying.startsWith("Most") && globalThis.lastVoice.ended);
    await page.click("#pause");
    await rest(1500);
    assert.deepEqual([(await state()).scene, (await state()).paused, await label("pause")], ["drops", true, "Play"]);
    await page.click("#pause");
    await until(sceneIs("ways"), 3000);
  }, { beforeStart: noteLastVoice }));

  test("everything can be reached and used with the keyboard", () => browserPage(offline, async ({ page, state, until }) => {
    await until(sceneIs("drops"));
    await page.keyboard.press("Space");
    assert.ok((await state()).paused);
    const reached = [];
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("Tab");
      reached.push(await page.evaluate(() => document.activeElement.id || document.activeElement.textContent));
    }
    for (const wanted of ["1Rain falls", "Three ways for a drop", "3Out at the spring", "more", "It rains.", "Most of them stay there.", "back", "pause", "next", "speed", "sound", "voice"]) {
      assert.ok(reached.includes(wanted), `"${wanted}" can be reached: ${reached.join(", ")}`);
    }

    await page.$$eval("#text span", ([, second]) => second.focus());
    await page.keyboard.press("Enter");
    await until(() => globalThis.unfoldly.state().saying === "Drops fall on a hill." && globalThis.unfoldly.state().at > 0);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Drops fall on a hill.", "the focus stays");
    await page.keyboard.press("ArrowRight");
    await until(sceneIs("ways"));
    await page.keyboard.press("ArrowLeft");
    await until(sceneIs("drops"));
  }));

  for (const theme of ["dark", "light"]) {
    test(`on a phone everything fits, and the list opens and closes without choosing anything: ${theme}`, () => browserPage(offline, async ({ page, state, until, shoot }) => {
      await until(sceneIs("drops"));
      await rest(700);
      await shoot(`tour-phone-${theme}`);
      const outside = await page.evaluate(() => ["open-contents", "title", "more", "stage", "words", "progress", "back", "pause", "next", "time", "speed", "sound", "voice"].filter((id) => {
        const { left, top, right, bottom, width, height } = document.getElementById(id).getBoundingClientRect();
        return !width || !height || left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
      }));
      assert.deepEqual(outside, []);
      assert.deepEqual(await textsOf(page, "#contents button"), []);

      const isListOpen = async () => (await textsOf(page, "#chapters > li > button")).length === 3;
      const isListClosed = () => !document.querySelector("#chapters button").checkVisibility({ visibilityProperty: true });
      const { scene } = await state();
      await page.tap("#open-contents");
      await rest(400);
      assert.ok(await isListOpen());
      await shoot(`tour-phone-list-${theme}`);
      await page.tap("#close-contents");
      await until(isListClosed);
      await page.tap("#open-contents");
      await rest(400);
      await page.touchscreen.tap(380, 300);
      await until(isListClosed);
      await page.focus("#open-contents");
      await page.keyboard.press("Enter");
      await rest(400);
      assert.equal(await page.evaluate(() => document.activeElement.textContent), "A cloud over a hill", "the keyboard goes on in the list, where the reader is");
      await page.keyboard.press("Escape");
      await until(isListClosed);
      assert.equal((await state()).scene, scene);

      await page.tap("#open-contents");
      await rest(400);
      await clickOn(page, "Out at the spring");
      await until(isListClosed);
      await until(sceneIs("glass"));
    }, { viewport: { width: 375, height: 620, hasTouch: true, isMobile: true }, theme }));
  }

  test("on a low and narrow page the list shows the open scene, and a long title leaves room for the word that it is an extra", () => browserPage(offline, async ({ page, until }) => {
    await page.$eval("#chapters", (list) => { list.style.paddingTop = "200px"; });
    await clickOn(page, "Down into the ground");
    await until(sceneIs("stone"));
    await page.$eval("#where", (where) => { where.textContent = "A chapter with a very long title. ".repeat(3); });
    assert.deepEqual(await page.$eval("#extra", (extra) => [extra.scrollWidth <= extra.clientWidth, extra.getBoundingClientRect().right < innerWidth]), [true, true]);
    await clickOn(page, "Where it stops");
    await page.tap("#open-contents");
    await rest(400);
    const { top, bottom } = await page.$eval("#contents li li [aria-current]", (entry) => entry.getBoundingClientRect().toJSON());
    assert.ok(top >= 0 && bottom <= 340, `the open scene is at ${top} to ${bottom}`);
  }, { startButton: "#start-short", viewport: { width: 375, height: 340, hasTouch: true, isMobile: true } }));

  test("the open list stays where the reader has scrolled to while the tour goes on", () => browserPage(offline, async ({ page, until }) => {
    await page.$eval("#chapters", (list) => { list.style.paddingBottom = "900px"; });
    await clickOn(page, "Most of them stay");
    await page.tap("#open-contents");
    await rest(400);
    await page.$eval("#contents", (list) => { list.scrollTop = 300; });
    await until(sceneIs("ways"));
    assert.deepEqual(await page.$eval("#contents", (list) => [list.scrollTop, list.querySelector("li li [aria-current]").textContent]), [300, "Three ways for a drop"]);
  }, { viewport: { width: 375, height: 620, hasTouch: true, isMobile: true } }));

  for (const [device, viewport] of [["wide", { width: 1280, height: 800 }], ["phone", { width: 375, height: 620, hasTouch: true, isMobile: true }]]) {
    test(`a tour opened from its file says how one can ask: ${device}`, () => browserPage(offline, async ({ page, shoot }) => {
      assert.deepEqual(await textsOf(page, "#no-session"), ["You can ask questions when you open this page from Claude."]);
      const { bottom } = await page.$eval("footer", (footer) => footer.getBoundingClientRect().toJSON());
      assert.ok(bottom <= viewport.height, "everything still fits");
      await shoot(`tour-no-session-${device}`);
    }, { viewport }));
  }

  test("a tour on a website says so too, for no session is behind it", async () => {
    const html = await readFile(tour.file);
    const website = createServer(({ url }, response) => (url === "/" ? response.setHeader("Content-Type", "text/html").end(html) : response.writeHead(404).end()));
    await new Promise((resolve) => website.listen(0, "127.0.0.1", resolve));
    try {
      await browserPage(`http://127.0.0.1:${website.address().port}/`, async ({ page }) => {
        await page.waitForSelector("#no-session:not([hidden])", { timeout: 5000 });
        assert.ok(await page.$eval("#ask", (form) => form.hidden));
      }, { expectedErrors: ["Failed to load resource: the server responded with a status of 404 (Not Found)"] });
    } finally {
      website.closeAllConnections();
      website.close();
    }
  });

  test("the sources say where the sentence and the picture of this moment are from, and go along with the voice", async () => {
    const file = await tourCopy((_, { ground: { scenes: [stone, clay], sources } }) => {
      sources.push({ title: "Costs of the well", file: "costs.csv" });
      Object.assign(stone, { pictureSource: "A book about stones" });
      stone.sentences[0].source = "Costs of the well";
      clay.sentences[0].source = "Costs of the well";
      clay.sentences.push({ text: "It holds all year." });
    });
    after(() => rm(dirname(file), { recursive: true, force: true }));
    await browserPage(await silentTour(() => 1, file), async ({ page, until }) => {
      const now = () => textsOf(page, "#panel .source-now");
      const from = (sources) => [`What is told and shown now is from: ${sources}`];
      await clickOn(page, "Between the stones");
      await page.click("#more");
      assert.deepEqual(await now(), from("Costs of the well (costs.csv), A book about stones"));
      await until(() => document.querySelector("#text .now")?.textContent === "Water flows around it.");
      assert.deepEqual(await now(), from("A book about stones"), "the picture is still the same");
      await until(() => document.querySelector("#text .now")?.textContent === "Clay holds it back.");
      assert.deepEqual(await now(), from("Costs of the well (costs.csv)"));
      await until(() => document.querySelector("#text .now")?.textContent === "It holds all year.");
      assert.deepEqual(await now(), [], "nothing is claimed for a sentence without a source");
    });
  });

  test("the sources of all chapters are in one list, each under its title", () => browserPage(offline, async ({ page, shoot }) => {
    await page.click("#more");
    assert.deepEqual(await textsOf(page, "#panel :is(h2, a, p)"), ["Rain falls", "A book about rain", "Down into the ground", "A book about stones", "The stone is drawn much too large.", (await loadLanguage("en")).credits]);
    await shoot("tour-sources");
  }));

  for (const [device, viewport] of [["wide", { width: 1280, height: 800 }], ["phone", { width: 375, height: 620, hasTouch: true, isMobile: true }]]) {
    test(`a tour from material of one's own says so at its start and names the files without a link: ${device}`, async () => {
      const file = await tourCopy((copy, { ground }) => {
        copy.isFromOwnMaterial = true;
        ground.sources = [{ title: "Costs of the well", file: "/Users/robin/client/costs.csv", note: "Row 3" }, { title: "plan.docx, page 2", file: "plan.docx" }, { file: "untitled.txt" }];
      });
      after(() => rm(dirname(file), { recursive: true, force: true }));
      await browserPage(await silentTour(() => 1, file), async ({ page, shoot }) => {
        await page.click("#more");
        assert.deepEqual(await textsOf(page, "#panel li"), ["A book about rain", "Costs of the well (costs.csv)Row 3", "plan.docx, page 2", "untitled.txt"]);
        assert.deepEqual(await textsOf(page, "#panel a"), ["A book about rain"]);
        await shoot(`own-material-sources-${device}`);
      }, { viewport, beforeStart: async (page) => {
        const [notice] = await textsOf(page, "#intro .own-material");
        assert.match(notice, /made from somebody’s own material/);
        await page.screenshot({ path: `shots/own-material-start-${device}.png` });
        const { top, bottom } = await page.$eval("#start", (start) => start.getBoundingClientRect().toJSON());
        assert.ok(top >= 0 && bottom <= viewport.height, "the way in is still in view");
      } });
    });
  }
});

/** Builds a tour whose sentences have no sound and last as long as `secondsOf(voice id)` says, and returns its address. */
async function silentTour(secondsOf, tourFile = new URL("../test/fixtures/tour/en.mjs", import.meta.url)) {
  const folder = await mkdtemp(join(tmpdir(), "unfoldly-tour-"));
  after(() => rm(folder, { recursive: true, force: true }));
  const voice = async (beats, { voices }) => beats.map((beat) => ({ ...beat, seconds: Object.fromEntries(voices.map(({ id }) => [id, secondsOf(id)])) }));
  return pathToFileURL(await buildLesson(tourFile, { outFolder: folder, voice })).href;
}

test("the bar stays right when the other voice takes longer", { timeout: 60000 }, async () => {
  await browserPage(await silentTour((voice) => (voice === "eve" ? 1 : 100)), async ({ page }) => {
    const parts = () => page.$$eval("#progress div", (all) => all.map((part) => Math.round(Number.parseFloat(part.style.getPropertyValue("--past")))));
    await clickOn(page, "Out at the spring");
    await page.click("#voice");
    await rest(100);
    assert.deepEqual(await parts(), [100, 100, 0]);
  });
});

test("a scene that breaks costs the tour one picture and nothing else", { timeout: 60000 }, async () => {
  const complete = new URL("../test/fixtures/tour/en.mjs", import.meta.url).href;
  const folder = await mkdtemp(join(tmpdir(), "unfoldly-tour-"));
  after(() => rm(folder, { recursive: true, force: true }));
  await writeFile(join(folder, "scenes.mjs"), `export const mounts = { frame: {}, controls: [], mount() { throw new Error("No picture."); } };
export const draws = { frame: { isFlat: true }, controls: [], mount: () => ({ setCamera() {}, resize() {}, setFocus() {}, setTheme() {}, update() { throw new Error("No frame."); } }) };`);
  await writeFile(join(folder, "broken.mjs"), 'export default { scenes: ["mounts", "draws"].map((id) => ({ id, title: id, scene: `./scenes.mjs#${id}`, sentences: [{ text: "Told all the same." }] })) };');
  await writeFile(join(folder, "en.mjs"), `import tour from ${JSON.stringify(complete)};
const [first, , last] = tour.chapters.map((chapter) => ({ ...chapter, file: new URL(chapter.file, ${JSON.stringify(complete)}).href }));
export default { ...tour, chapters: [first, { id: "broken", title: "Broken", file: "./broken.mjs" }, last] };`);
  await browserPage(await silentTour(() => 1, join(folder, "en.mjs")), async ({ page, state, until }) => {
    await clickOn(page, "Three ways");
    await until(() => globalThis.unfoldly.state().scene === "mounts");
    assert.equal((await state()).saying, "Told all the same.");
    await until(() => globalThis.unfoldly.state().scene === "draws");
    await until(() => globalThis.unfoldly.state().sim.level === 3);
    await rest(600);
    assert.deepEqual(await textsOf(page, "#picture .huge"), ["Full"]);
    assert.equal((await shownTimes(page))[0] > 0, true, "the time runs on");
  }, { expectedErrors: ["No picture.", "No frame."] });
});

describe("the start of a tour", { concurrency: 4, timeout: 60000 }, () => {
  /** The two ways as the start offers them, with sentences of half a minute each. */
  async function waysOf(tourFile) {
    let ways;
    await browserPage(await silentTour(() => 30, tourFile), async () => {}, { beforeStart: async (page) => { ways = await textsOf(page, "#ways span"); } });
    return ways;
  }

  test("says how long both ways take", async () => {
    assert.deepEqual(await waysOf(), ["5 minutes, every chapter, one after the other", "4 minutes"]);
  });

  test("offers one way when no chapter can be left out", async () => {
    const complete = new URL("../test/fixtures/tour/en.mjs", import.meta.url).href;
    const folder = await mkdtemp(join(tmpdir(), "unfoldly-tour-"));
    after(() => rm(folder, { recursive: true, force: true }));
    const tourFile = join(folder, "en.mjs");
    await writeFile(tourFile, `import tour from ${JSON.stringify(complete)};
export default { ...tour, chapters: tour.chapters.map((chapter) => ({ ...chapter, inShortWay: false, file: new URL(chapter.file, ${JSON.stringify(complete)}).href })) };`);
    assert.deepEqual(await waysOf(tourFile), ["5 minutes, every chapter, one after the other"]);
  });
});
