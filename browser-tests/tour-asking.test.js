// Asking and trying things out in a tour.
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { dirname } from "node:path";
import { after, before, describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { tourCopy } from "../test/fixtures/tour-copy.js";
import { browserPage, prepareLesson, rest } from "./browser-page.js";

let tour;
let offline;
before(async () => {
  tour = await prepareLesson("en", new URL("../test/fixtures/trying-tour/en.mjs", import.meta.url));
  offline = pathToFileURL(tour.file).href;
});
after(() => tour?.remove());

const isWaiting = () => globalThis.unfoldly.state().waits;
const says = (text) => `globalThis.unfoldly.state().saying === ${JSON.stringify(text)} && globalThis.unfoldly.state().at > 0`;
const isShown = (page, id) => page.$eval(`#${id}`, (element) => element.checkVisibility({ visibilityProperty: true }));
const noteLastVoice = (page) => page.evaluate(() => {
  const { play } = HTMLMediaElement.prototype;
  HTMLMediaElement.prototype.play = function noted() { globalThis.lastVoice = this; return play.call(this); };
});
const clickOn = (page, text) => page.$$eval("#contents button, #text span", (all, wanted) => all.find((one) => one.textContent.includes(wanted)).click(), text);
const setSlider = (page, value) => page.$eval("#trial", (slider, wanted) => { slider.value = wanted; slider.dispatchEvent(new Event("input")); }, value);
const marked = (page) => page.$$eval("#picture .card.on", (cards) => cards.map((card) => card.textContent));
const pipe = (page) => page.$eval("#picture .water", (water) => Number(water.getAttribute("height")) / 25);

describe("trying something out in a tour", { concurrency: 4, timeout: 60000 }, () => {
  test("after an invitation the voice waits, also when nobody touches anything, until the reader goes on", () => browserPage(offline, async ({ page, state, until, label, shoot }) => {
    await until(says("This is a pipe."));
    assert.equal(await isShown(page, "trial"), false, "not before it is asked");
    const room = await page.$eval("#stage", (stage) => stage.clientHeight);
    await until(isWaiting);
    await rest(2500);
    assert.deepEqual([(await state()).saying, (await state()).scene], ["How wide does it have to be?", "width"]);
    assert.deepEqual([await isShown(page, "trial"), await label("pause"), await page.$eval("#pause", (button) => button.textContent)], [true, "Go on", "Go on"]);
    assert.equal(await page.$eval("#stage", (stage) => stage.clientHeight), room, "the picture keeps its size");
    await shoot("tour-trying");

    await page.focus("#trial");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await rest(100);
    assert.deepEqual([await pipe(page), (await state()).scene], [4, "width"], "an arrow key moves the slider and not the tour");

    await page.click("#pause");
    await until(says("Three is wide enough for all of this water."));
    await rest(100);
    assert.deepEqual([await pipe(page), await page.$eval("#trial", (slider) => slider.value)], [3, "3"], "the picture is that of the tour again");
  }));

  test("buttons offer a choice, and going on puts the picture of the tour back", () => browserPage(offline, async ({ page, state, until, shoot }) => {
    await clickOn(page, "Two ways out");
    await until(isWaiting);
    const pressed = () => page.$$eval("#choices button", (all) => all.map((button) => [button.textContent, button.getAttribute("aria-pressed")]));
    assert.deepEqual([await isShown(page, "trial"), await pressed()], [false, [["Left", "false"], ["Right", "false"]]]);
    await page.click("#choices button");
    await rest(100);
    assert.deepEqual([await pressed(), await marked(page), (await state()).waits], [[["Left", "true"], ["Right", "false"]], ["Left"], true]);
    await shoot("tour-choices");
    await page.click("#pause");
    await until(says("It goes right."));
    await rest(100);
    assert.deepEqual([await marked(page), await pressed()], [["Right"], [["Left", "false"], ["Right", "true"]]]);
  }));

  test("a touch at another moment stops the voice in the middle of its sentence, and it goes on there", () => browserPage(offline, async ({ page, state, until }) => {
    await clickOn(page, "Three is wide enough");
    await until(() => globalThis.unfoldly.state().at > 0.5);
    await setSlider(page, 1);
    await rest(100);
    const held = await state();
    assert.deepEqual([held.waits, await pipe(page)], [true, 1]);
    await rest(800);
    assert.equal((await state()).at, held.at);
    await page.click("#pause");
    await rest(300);
    const { at, saying } = await state();
    assert.deepEqual([at > held.at, saying, await pipe(page)], [true, held.saying, 3]);
  }));

  test("a touch in the rest after a sentence keeps the picture of the reader", () => browserPage(offline, async ({ page, state, until }) => {
    await clickOn(page, "Three is wide enough");
    await until(() => globalThis.unfoldly.state().saying.startsWith("Three") && globalThis.lastVoice.ended);
    await setSlider(page, 2);
    await rest(1500);
    assert.deepEqual([(await state()).scene, (await state()).waits, await pipe(page)], ["width", true, 2]);
    await page.click("#pause");
    await until(() => globalThis.unfoldly.state().scene === "valve");
  }, { beforeStart: noteLastVoice }));

  test("who leaves for an extra while trying comes back to it as it was", () => browserPage(offline, async ({ page, state, until }) => {
    await until(isWaiting);
    await setSlider(page, 2);
    await clickOn(page, "A leak");
    await until(() => globalThis.unfoldly.state().scene === "drop");
    await until(() => globalThis.unfoldly.state().scene === "width");
    await rest(300);
    assert.deepEqual([(await state()).waits, (await state()).saying, await pipe(page), await page.$eval("#trial", (slider) => slider.value)], [true, "How wide does it have to be?", 2, "2"]);
  }, { startButton: "#start-short" }));

  test("who has touched something in the middle of a sentence comes back from an extra to that too, and goes on from there", () => browserPage(offline, async ({ page, state, until }) => {
    await clickOn(page, "Three is wide enough");
    await until(() => globalThis.unfoldly.state().at > 0.5);
    await setSlider(page, 1);
    const { at } = await state();
    await clickOn(page, "A leak");
    await until(() => globalThis.unfoldly.state().scene === "drop");
    await until(() => globalThis.unfoldly.state().scene === "width");
    await rest(300);
    assert.deepEqual([(await state()).waits, await pipe(page)], [true, 1]);
    await page.click("#pause");
    await until(says("Three is wide enough for all of this water."));
    await rest(100);
    assert.deepEqual([(await state()).at >= at, await pipe(page)], [true, 3]);
  }, { startButton: "#start-short" }));

  test("back in the rest after a sentence, a pause and play do not say it again", () => browserPage(offline, async ({ page, until }) => {
    await clickOn(page, "Three is wide enough");
    await until(() => globalThis.unfoldly.state().saying.startsWith("Three") && globalThis.lastVoice.ended);
    await clickOn(page, "A leak");
    await until(says("A drop is lost."));
    await page.click("#next");
    assert.equal(await page.evaluate(() => {
      for (const id of ["pause", "pause", "voice"]) document.getElementById(id).click();
      return globalThis.unfoldly.state().scene === "width" && globalThis.lastVoice.paused;
    }), true);
    await until(() => globalThis.unfoldly.state().scene === "valve", 4000);
  }, { startButton: "#start-short", beforeStart: noteLastVoice }));
});

describe("asking in a tour", { concurrency: 4, timeout: 60000 }, () => {
  /** Opens the tour in a session and asks on its page. `ask(question)` returns what the session gets, `answer(...options)` sends what it says. */
  const inSession = async (run, options) => {
    const { address, ended, command } = await tour.openSession();
    await browserPage(address, async (tools) => {
      const { page } = tools;
      await page.waitForSelector("#ask:not([hidden])");
      await run({
        ...tools,
        ask: async (question) => {
          const waiting = command("wait");
          await page.type("#question", question);
          await page.keyboard.press("Enter");
          return JSON.parse(await waiting);
        },
        answer: (...said) => command("send", ...said),
      });
    }, options);
    await ended;
  };
  const isAnswered = () => { const { inAside, saying } = globalThis.unfoldly.state(); return inAside && saying && document.getElementById("pause").textContent === "Go on"; };

  test("a question stops the tour, its answer can change the picture, and then the tour goes on where it stopped", () => inSession(async ({ page, state, until, ask, answer, shoot }) => {
    await until(says("This is a pipe."));
    await page.type("#question", "W");
    await rest(100);
    const stopped = await state();
    assert.equal(stopped.paused, true, "it waits while the reader writes");
    const time = await page.$eval("#time", (element) => element.textContent);
    const asked = await ask("hy so thin?");
    assert.deepEqual(asked, {
      question: "Why so thin?", chapter: "pipe", scene: "width", title: "How wide it has to be", sentence: "This is a pipe.", show: { width: 1, named: 1 },
      parts: { water: "The water" }, controls: { width: "how wide the pipe is, 1 to 4", named: "1 shows its name" },
    });
    await answer("--say", "It can be wider.", "--show", '{"width":4}', "--focus", "water");
    await until(says("It can be wider."));
    await rest(100);
    assert.equal(await pipe(page), 4);
    await until(isAnswered);
    await rest(2000);
    assert.equal((await state()).saying, "It can be wider.", "nothing goes on by itself");
    await shoot("tour-answer");
    assert.equal(await page.$eval("#time", (element) => element.textContent), time, "the time of the tour waits too");

    await page.click("#pause");
    await until(says("This is a pipe."));
    assert.ok((await state()).at >= stopped.at, "it goes on in the middle of the sentence, not before");
    await rest(100);
    assert.deepEqual([await pipe(page), (await state()).inAside], [1, false]);
    await until(says("How wide does it have to be?"));
  }));

  test("with another voice after a question the sentence begins again", () => inSession(async ({ page, state, until, ask, answer }) => {
    await clickOn(page, "Three is wide enough");
    await until(() => globalThis.unfoldly.state().at > 0.8);
    await ask("Sure?");
    await answer("--say", "Yes.");
    await until(isAnswered);
    await page.click("#voice");
    await page.click("#pause");
    await until(says("Three is wide enough for all of this water."));
    const { at, voice } = await state();
    assert.deepEqual([at < 0.7, voice], [true, "michael"]);
  }));

  test("a question while trying carries what the reader has set, and leads back to trying", () => inSession(async ({ page, state, until, ask, answer }) => {
    await until(isWaiting);
    await setSlider(page, 4);
    const time = await page.$eval("#time", (element) => element.textContent);
    assert.deepEqual((await ask("Too wide?")).show, { width: 4, named: 1 });
    await answer("--say", "Yes.");
    await until(isAnswered);
    assert.equal(await pipe(page), 4, "an answer without a picture leaves theirs");
    assert.equal(await isShown(page, "trial"), false);
    await page.click("#pause");
    await until(isWaiting);
    await rest(100);
    assert.deepEqual([await pipe(page), await isShown(page, "trial"), (await state()).saying], [4, true, "How wide does it have to be?"]);
    assert.equal(await page.$eval("#time", (element) => element.textContent), time);
    await page.click("#pause");
    await until(says("Three is wide enough for all of this water."));
  }));

  test("an answer that comes in another scene leaves the picture there alone", () => inSession(async ({ page, state, until, ask, answer }) => {
    await until(says("This is a pipe."));
    await ask("Why?");
    await clickOn(page, "Two ways out");
    await until(isWaiting);
    await answer("--say", "Because.", "--show", '{"way":1}');
    await until(says("Because."));
    await rest(100);
    assert.deepEqual([(await state()).scene, await marked(page)], ["valve", []]);
    await until(isAnswered);
    await page.click("#pause");
    await until(isWaiting);
    assert.equal((await state()).saying, "Which way does it go?");
  }));

  test("a question after the end does not begin the tour again", () => inSession(async ({ page, state, until, ask, answer, label }) => {
    await clickOn(page, "The end");
    await until(() => globalThis.unfoldly.state().done);
    assert.equal((await ask("All?")).sentence, "That is all.");
    await answer("--say", "Yes.");
    await until(isAnswered);
    await page.click("#pause");
    await until(() => globalThis.unfoldly.state().done);
    assert.deepEqual([await label("pause"), (await state()).scene], ["From the start", "over"]);
    await clickOn(page, "That is all.");
    await until(says("That is all."));
  }));

  const openMicrophone = async ({ page, until }) => {
    await clickOn(page, "Three is wide enough");
    await until(() => globalThis.unfoldly.state().at > 0.3);
    await page.click("#mic");
    await until(() => globalThis.unfoldly.state().listening);
  };

  test("the tour waits while the microphone is open, and goes on when nothing was said", async () => {
    await inSession(async ({ page, state, until }) => {
      await openMicrophone({ page, until });
      const { paused, at } = await state();
      assert.equal(paused, true);
      await until(`!globalThis.unfoldly.state().listening && !globalThis.unfoldly.state().paused && globalThis.unfoldly.state().at > ${at}`);
    }, { microphone: await tour.silence() });
  });

  test("who tries something while the microphone is open keeps it when no question comes", async () => {
    await inSession(async ({ page, state, until }) => {
      await openMicrophone({ page, until });
      await setSlider(page, 1);
      await page.keyboard.press("Escape");
      await until(() => !globalThis.unfoldly.state().listening);
      await rest(300);
      assert.deepEqual([(await state()).waits, await pipe(page)], [true, 1]);
    }, { microphone: await tour.silence() });
  });

  test("on a small phone there is room for asking and for trying", () => inSession(async ({ page, until, shoot }) => {
    for (const [scene, control] of [["How wide", "trial"], ["Two ways", "choices"]]) {
      await clickOn(page, scene);
      await until(isWaiting);
      await rest(500);
      await shoot(`tour-phone-${control}`);
      const outside = await page.evaluate((ids) => ids.filter((id) => {
        const { left, top, right, bottom, width, height } = document.getElementById(id).getBoundingClientRect();
        return !width || !height || left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
      }), ["stage", "words", control, "question", "mic", "pause", "speed", "sound", "voice", "time"]);
      assert.deepEqual(outside, []);
      const rows = await page.$$eval("footer > button", (all) => new Set(all.filter((button) => button.checkVisibility()).map((button) => button.getBoundingClientRect().bottom)).size);
      assert.equal(rows, 1, "all buttons stand in one row");
      assert.ok(await page.$eval("#stage", (stage) => stage.clientHeight) > 150, "the picture keeps its room");
    }
  }, { viewport: { width: 320, height: 620, hasTouch: true, isMobile: true } }));
});

test("while a question is asked and answered, the sources do not name one for it, and then that of the tour again", { timeout: 60000 }, async () => {
  const file = await tourCopy((_, { ground: { scenes: [stone] } }) => {
    stone.pictureSource = "A book about stones";
    stone.sentences[1].source = "A book about stones";
  });
  const asked = await prepareLesson("en", file);
  after(async () => { await asked.remove(); await rm(dirname(file), { recursive: true, force: true }); });
  const { address, ended, command } = await asked.openSession();
  await browserPage(address, async ({ page, until }) => {
    const now = () => page.$eval("#panel .source-now", (line) => (line.checkVisibility() ? line.textContent : null));
    const ofTour = "What is told and shown now is from: A book about stones";
    await clickOn(page, "Between the stones");
    await page.click("#more");
    assert.equal(await now(), ofTour);
    const question = command("wait");
    await page.type("#question", "Why is it round?");
    await page.keyboard.press("Enter");
    await question;
    assert.equal(await now(), null, "the question is not from there");
    await command("send", "--say", "Water has made it round.");
    await until(says("Water has made it round."));
    assert.equal(await now(), null, "nor is the answer");
    await until(() => document.getElementById("pause").textContent === "Go on");
    await page.click("#pause");
    await until(says("Water flows around it."));
    assert.equal(await now(), ofTour);
  });
  await ended;
});
