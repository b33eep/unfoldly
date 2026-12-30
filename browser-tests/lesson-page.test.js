import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { browserPage, prepareLesson, rest } from "./browser-page.js";
import { prepareGrowingLesson } from "./growing-lesson.js";

const SPOKEN_QUESTION = "Was passiert, wenn alle Pumpen ausfallen?";

const PHONE = { viewport: { width: 390, height: 780, hasTouch: true, isMobile: true } };

let lesson;
let english;
let deep;
let trial;
let offline;
let silence;
before(async () => {
  [lesson, english, deep, trial] = await Promise.all([
    prepareLesson("de"), prepareLesson("en"), prepareLesson("en", new URL("../test/fixtures/deep-lesson/en.mjs", import.meta.url)),
    prepareLesson("en", new URL("../test/fixtures/trial-lesson/en.mjs", import.meta.url)),
  ]);
  offline = pathToFileURL(lesson.file).href;
  silence = await lesson.silence();
});
after(() => Promise.all([lesson?.remove(), english?.remove(), deep?.remove(), trial?.remove()]));

const isTalking = () => globalThis.unfoldly.state().at > 0;
const isListening = () => globalThis.unfoldly.state().listening;
const isDone = () => globalThis.unfoldly.state().done;
const isLastSentence = () => globalThis.unfoldly.state().saying === document.querySelector("#text span:last-of-type").textContent;

// The tests mostly wait for the voice, so several pages run side by side.
// They run with --test-force-exit: Chrome starts its updater, which keeps our pipe open long after the last test.
describe("the page of a lesson", { concurrency: 6, timeout: 90000 }, () => {
  test("a step is told sentence by sentence, and the picture changes with it", () => browserPage(offline, async ({ page, state, until, shoot }) => {
    await until(isTalking);
    const first = await state();
    assert.match(first.saying, /^Ein Betrieb fragt/);
    await until(isLastSentence);
    await until(isDone);
    await page.click("#next");
    await until(isTalking);
    const second = await state();
    assert.equal(second.step, 1);
    assert.equal(second.sim.view, 1);
    for (const [number, step] of [3, 4, 5, 6].entries()) {
      await page.click(`#progress button:nth-child(${step})`);
      await rest(1500);
      assert.equal((await state()).step, number + 2);
      await shoot(`step-${step}`);
    }
    assert.ok(await page.$eval("#ask", (form) => form.hidden), "without a session there is no field to ask in");
    assert.match(await page.$eval("#no-session", (line) => (line.checkVisibility() ? line.textContent : "")), /Claude/, "and the page says how one can");
  }));

  test("pause holds the voice, and play goes on at the same place", () => browserPage(offline, async ({ page, state, until, label }) => {
    await until(isTalking);
    await page.click("#pause");
    const held = await state();
    await rest(1000);
    const later = await state();
    assert.ok(held.paused);
    assert.deepEqual([later.at, later.saying], [held.at, held.saying]);
    assert.equal(await label("pause"), "Abspielen");

    await page.click("#pause");
    await rest(500);
    const going = await state();
    assert.equal(going.saying, held.saying);
    assert.ok(going.at > held.at);

    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("Space");
    assert.ok((await state()).paused, "the space bar pauses too");
    await page.click("#next");
    await rest(400);
    const next = await state();
    assert.deepEqual([next.paused, next.step], [false, 1], "next lifts the pause");
  }));

  test("repeat begins the step again, also after its end", () => browserPage(offline, async ({ page, state, until, label }) => {
    await page.click("#progress button:nth-child(3)");
    const { saying } = await state();
    await until(isLastSentence);
    await page.click("#again");
    await rest(300);
    assert.equal((await state()).saying, saying);

    await until(isDone);
    assert.equal(await label("pause"), "Abspielen");
    await page.click("#pause");
    await rest(300);
    const again = await state();
    assert.deepEqual([again.done, again.step, again.saying], [false, 2, saying]);
  }));

  test("with the voice off the text goes on at the same pace", () => browserPage(offline, async ({ page, state, until, label }) => {
    await until(isTalking);
    await page.click("#sound");
    const before = await state();
    await rest(600);
    const muted = await state();
    assert.ok(muted.muted);
    assert.ok(muted.at > before.at || muted.saying !== before.saying);
    assert.equal(await label("sound"), "Stimme einschalten");
    await page.click("#sound");
    assert.equal((await state()).muted, false);
  }));

  test("switching the voice begins the same sentence with the other one", () => browserPage(offline, async ({ page, state, until }) => {
    await until(() => globalThis.unfoldly.state().at > 1);
    const first = await state();
    await page.click("#voice");
    await rest(400);
    const second = await state();
    assert.deepEqual([first.voice, second.voice], ["eve", "michael"]);
    assert.equal(second.saying, first.saying);
    assert.ok(second.at < first.at);

    await page.click("#pause");
    await page.click("#voice");
    await page.click("#pause");
    await rest(400);
    const third = await state();
    assert.deepEqual([third.voice, third.paused, third.saying], ["eve", false, first.saying], "also when switched during a pause");
  }));

  test("a sentence hands a control of the picture to the reader, until they go on", () => browserPage(pathToFileURL(trial.file).href, async ({ page, state, until, shoot }) => {
    const isOffered = () => page.$eval("#trial", (slider) => slider.checkVisibility({ visibilityProperty: true }));
    await until(isTalking);
    assert.equal(await isOffered(), false, "not before its sentence");
    const heightBefore = await page.$eval("#stage", (stage) => stage.clientHeight);
    await until(isLastSentence);
    assert.equal(await isOffered(), true);
    assert.equal(await page.$eval("#stage", (stage) => stage.clientHeight), heightBefore, "the picture keeps its size");
    assert.deepEqual(await page.$eval("#trial", ({ value, min, max }) => [value, min, max]), ["1", "1", "4"], "it begins as the picture is");
    await until(isDone);

    await page.focus("#trial");
    await page.keyboard.press("ArrowRight");
    assert.deepEqual([(await state()).sim.size, (await state()).step], [1.5, 0], "an arrow key moves it and not the lesson");
    const { x, y, width, height } = await (await page.$("#trial")).boundingBox();
    await page.mouse.click(x + width - 2, y + height / 2);
    assert.deepEqual((await state()).sim, { size: 4, named: 1 });
    await rest(800);
    await shoot("trial");

    await page.evaluate(() => { location.hash = "#chapter-inner"; });
    await until(() => globalThis.unfoldly.state().lesson === "inner");
    await page.goBack();
    await until(() => globalThis.unfoldly.state().lesson === "trial");
    assert.deepEqual([(await state()).sim.size, await page.$eval("#trial", (slider) => slider.value)], [4, "4"], "after a chapter it is as the reader left it");

    await page.click("#next");
    assert.deepEqual([(await state()).sim, await isOffered()], [{ size: 2, named: 0 }, false], "the picture is the one of the lesson again");
  }));

  test("in a chapter on a phone a finger moves the control, and everything fits below the picture", () => browserPage(`${pathToFileURL(trial.file).href}#chapter-inner`, async ({ page, state, until, shoot }) => {
    await until(isDone);
    const { x, y, width, height } = await (await page.$("#trial")).boundingBox();
    assert.ok(height >= 44, "high enough for a finger");
    await page.touchscreen.touchStart(x + 12, y + height / 2);
    await page.touchscreen.touchMove(x + width / 2, y + height / 2);
    await page.touchscreen.touchEnd();
    assert.deepEqual([(await state()).lesson, (await state()).sim.size], ["inner", 2.5]);
    await rest(800);
    await shoot("narrow-trial");
    const outside = await page.$$eval("#picture, #text, #trial, #next", (all) => all.filter((part) => {
      const { left, top, right, bottom } = part.getBoundingClientRect();
      return left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
    }).map(({ id }) => id));
    assert.deepEqual(outside, []);
  }, PHONE));

  test("a question carries what the reader has set, and an answer changes the picture only if it says so", async () => {
    const { address, ended, command } = await trial.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await until(isDone);
      await page.$eval("#trial", (slider) => { slider.value = 3; slider.dispatchEvent(new Event("input")); });
      const waiting = command("wait");
      await page.type("#question", "Why here?");
      await page.keyboard.press("Enter");
      const asked = JSON.parse(await waiting);
      assert.deepEqual([asked.show, asked.sentence], [{ size: 3, named: 1 }, "This is a small block with a name. Make it larger: when does it touch its name?"]);

      await command("send", "--say", "It is as high as that.");
      await until(() => globalThis.unfoldly.state().saying === "It is as high as that.");
      assert.deepEqual((await state()).sim, { size: 3, named: 1 });
      await command("send", "--beats", '[{"text":"Without a name it never does.","show":{"named":0},"try":{"control":"size","from":1,"to":4}}]');
      await until(() => globalThis.unfoldly.state().saying === "Without a name it never does.");
      assert.deepEqual((await state()).sim, { size: 1, named: 0 }, "such an answer begins with the picture of the lesson");
      assert.ok(await page.$eval("#trial", (slider) => slider.hidden), "an answer hands over nothing");
      await page.evaluate(() => document.activeElement.blur());
      await page.keyboard.press("ArrowLeft");
      const { inAside, step, done, sim } = await state();
      assert.deepEqual([inAside, step, done, sim.size, await page.$eval("#trial", (slider) => [slider.hidden, slider.value])], [false, 0, true, 3, [false, "3"]], "back in the topic they go on trying where they were");
    });
    await ended;
  });

  test("a prepared question changes the picture for its own answer only", () => browserPage(offline, async ({ page, state, until, shoot }) => {
    await page.click("#progress button:nth-child(6)");
    await until(isDone);
    await page.click("#suggestions button:nth-child(1)");
    await rest(1500);
    assert.equal((await state()).sim.norule, 1);
    await shoot("aside-without-rule");
    await until(isDone);
    await page.click("#suggestions button:nth-child(1)");
    await rest(300);
    const { sim } = await state();
    assert.deepEqual([sim.norule, sim.wrong], [0, 1]);
    await page.click("#next");
    assert.deepEqual([(await state()).inAside, (await state()).sim.wrong], [false, 0]);
  }));

  test("a chapter is a lesson of its own, and leads back to the place it was opened from", () => browserPage(pathToFileURL(deep.file).href, async ({ page, state, until, shoot }) => {
    const nameOfNext = () => page.$eval("#next", (button) => button.textContent);
    const shownText = () => page.$eval("#text", (text) => text.textContent.trim());
    const partsInPicture = () => page.evaluate(() => globalThis.unfoldly.scene.getRegisteredIds());
    const linksInSources = () => page.$$eval("#panel a", (links) => links.map((link) => link.textContent));
    const chapters = () => page.$$eval("#suggestions a", (links) => links.map((link) => link.textContent));

    await page.click("#progress button:nth-child(2)");
    await until(isDone);
    assert.deepEqual(await chapters(), ["What does the block do?", "How does a program find an answer?"]);
    await page.click("#suggestions button");
    await until(isDone);
    const left = { ...(await state()), text: await shownText() };
    await shoot("chapters");

    await page.click("#more");
    const sourceNow = () => page.$eval("#panel .source-now", (line) => (line.checkVisibility() ? line.textContent : null));
    const sourceOfOverview = await sourceNow();
    await page.click("#suggestions a:nth-of-type(1)");
    await until(() => globalThis.unfoldly.state().lesson === "block" && globalThis.unfoldly.state().at > 0, 5000);
    const opened = await state();
    assert.deepEqual([opened.lesson, opened.step, opened.saying, opened.inAside], ["block", 0, "This is the block.", false]);
    assert.deepEqual([await partsInPicture(), await linksInSources(), await page.title()], [["block"], ["A book about blocks"], "What the block does"]);
    assert.equal(await page.$$eval("#progress button", (marks) => marks.length), 2);
    await page.click("#next");
    await until(isDone);
    assert.equal((await state()).sim.near, 1);
    await shoot("chapter-end");
    assert.equal(await nameOfNext(), "Back to the overview");
    assert.deepEqual(await chapters(), [], "a chapter leads nowhere but back");

    await page.click("#next");
    await until(() => globalThis.unfoldly.state().lesson === "deep");
    const { lesson: id, step, inAside, done, sim } = await state();
    assert.deepEqual({ id, step, inAside, done, sim, text: await shownText() }, { id: "deep", step: 1, inAside: true, done: true, sim: left.sim, text: left.text });
    assert.equal(await sourceNow(), sourceOfOverview, "the open sources are those of the overview again");
    assert.ok((await partsInPicture()).includes("stone"));
    assert.equal((await chapters()).length, 2, "it can be opened again");
    await shoot("back-from-a-chapter");
  }));

  test("on a phone the way back in the browser leads out of a chapter, in the middle of it too", () => browserPage(pathToFileURL(deep.file).href, async ({ page, state, until, shoot }) => {
    await page.click("#progress button:nth-child(2)");
    await until(isDone);
    await page.click("#suggestions a:nth-of-type(2)");
    await until(() => globalThis.unfoldly.state().lesson === "ontology" && globalThis.unfoldly.state().at > 0, 5000);
    await page.click("#next");
    await until(isTalking, 5000);
    await rest(1000);
    await shoot("narrow-chapter");
    assert.deepEqual([(await state()).lesson, (await state()).step], ["ontology", 1]);
    await page.goBack();
    await until(() => globalThis.unfoldly.state().lesson === "deep", 5000);
    const { step, inAside, done, at } = await state();
    assert.deepEqual([step, inAside, done], [1, false, true]);
    await rest(400);
    assert.equal((await state()).at, at, "nobody speaks");
  }, PHONE));

  test("on a phone the list of chapters fits below the picture", () => browserPage(pathToFileURL(deep.file).href, async ({ page, shoot }) => {
    await page.evaluate(() => globalThis.unfoldly.showStill({}));
    await rest(1000);
    await shoot("narrow-chapters");
    const outside = await page.$$eval("#picture, #text, #suggestions *, #next", (all) => all.filter((part) => {
      const { left, top, right, bottom, height } = part.getBoundingClientRect();
      return height < 16 || left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
    }).map(({ id, textContent }) => id || textContent));
    assert.deepEqual(outside, []);
  }, PHONE));

  test("the picture of a chapter has its size from the first moment, and so has the overview on the way back", () => browserPage(pathToFileURL(deep.file).href, async ({ page }) => {
    await page.evaluate(() => globalThis.unfoldly.showStill({}));
    for (const address of ["#chapter-ontology", ""]) {
      const [first, settled] = await page.evaluate((hash) => new Promise((resolve) => {
        const zoom = () => document.getElementById("picture").__studioStage.camera.zoom;
        addEventListener("hashchange", () => {
          const atFirst = zoom();
          setTimeout(() => resolve([atFirst, zoom()]), 1500);
        }, { once: true });
        location.hash = hash;
      }), address);
      assert.ok(Math.abs(first - settled) < 0.02, `${address || "overview"}: ${first}, later ${settled}`);
    }
  }, PHONE));

  test("a page opened with the address of a chapter begins there, and the overview is still to be told", () => browserPage(`${pathToFileURL(deep.file).href}#chapter-block`, async ({ page, state, until }) => {
    await until(isTalking);
    assert.deepEqual([(await state()).lesson, (await state()).step], ["block", 0]);
    await page.click("#progress button:nth-child(2)");
    await page.click("#next");
    await until(() => globalThis.unfoldly.state().lesson === "deep");
    await until(() => globalThis.unfoldly.state().saying === "How can you move a stone that is far too heavy to lift?");
    assert.equal((await state()).step, 0);
  }, { beforeStart: async (page) => assert.equal(await page.$eval("h1", (title) => title.textContent), "What the block does") }));

  test("an answer that comes in another lesson is told there and leaves its picture alone", async () => {
    const { address, ended, command } = await deep.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.type("#question", "And with two blocks?");
      await page.keyboard.press("Enter");
      await page.evaluate(() => { location.hash = "#chapter-block"; });
      await until(() => globalThis.unfoldly.state().saying === "This is the block.");
      await command("send", "--say", "Then nothing turns.", "--show", '{"view":1,"near":1}', "--focus", "stick");
      await until(() => globalThis.unfoldly.state().saying === "Then nothing turns.");
      assert.deepEqual((await state()).sim, { near: 0 });
    });
    await ended;
  });

  test("a chapter arrives on the open page without disturbing what is told, and can be asked about", async () => {
    const growing = await prepareGrowingLesson();
    const { address, ended, command } = await growing.openSession();
    await browserPage(address, async ({ page, state, until, shoot }) => {
      const questionsOffered = () => page.$$eval("#suggestions a", (links) => links.map((link) => link.textContent));
      await page.waitForSelector("#ask:not([hidden])");
      await until(isTalking);
      await page.evaluate(() => {
        globalThis.heard = [];
        setInterval(() => {
          const { step, saying, at, done } = globalThis.unfoldly.state();
          const sentence = [...document.querySelectorAll("#text span")].findIndex((span) => span.textContent === saying);
          globalThis.heard.push({ place: step * 1000 + sentence * 100 + at, done });
        }, 50);
      });
      await growing.addSecondChapter();
      assert.match(await command(...growing.growCommand), /The open page has the new chapters now/);
      await page.waitForSelector("#suggestions a");
      const before = (await page.evaluate(() => globalThis.heard)).at(-1);
      assert.equal(before.done, false, "it arrived in the middle of a step");
      await rest(1000);
      const heard = await page.evaluate(() => globalThis.heard);
      assert.ok(heard.every(({ place }, i) => i === 0 || place >= heard[i - 1].place), "nothing began again");
      assert.ok(heard.at(-1).place > before.place, "the voice went on");
      assert.deepEqual(await page.$$eval("#suggestions > *", (all) => all.map((part) => part.textContent)), ["New", "How does a program find an answer?"]);
      await shoot("chapter-arrives");

      await page.click("#progress button:nth-child(2)");
      assert.deepEqual(await questionsOffered(), [], "it is new only until the reader goes on");
      await until(isDone);
      assert.deepEqual(await questionsOffered(), ["What does the block do?", "How does a program find an answer?"]);
      await page.click("#suggestions a:nth-of-type(2)");
      await until(() => globalThis.unfoldly.state().lesson === "ontology" && globalThis.unfoldly.state().at > 0, 5000);
      assert.ok((await page.evaluate(() => globalThis.unfoldly.scene.getRegisteredIds())).includes("customers"));

      await rest(4500); // Longer than a page may be gone before its session ends.
      const waiting = command("wait");
      await page.type("#question", "Who is Keller?");
      await page.keyboard.press("Enter");
      const asked = JSON.parse(await waiting);
      assert.deepEqual([asked.lesson, asked.title, "customers" in asked.parts, "links" in asked.controls], ["ontology", "How an AI works with an ontology", true, true]);
      await command("send", "--say", "A customer.", "--show", '{"view":3}', "--focus", "customers");
      await until(() => globalThis.unfoldly.state().saying === "A customer.");
      assert.equal((await state()).sim.view, 3);
    });
    await ended;
    await growing.remove();
  });

  test("a chapter opened from another one leads back there, and that one to the overview", async () => {
    const growing = await prepareGrowingLesson();
    const { address, ended, command } = await growing.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      const nameOfNext = () => page.$eval("#next", (button) => button.textContent);
      const place = async () => { const { lesson: id, step, done } = await state(); return { id, step, done }; };
      await page.waitForSelector("#ask:not([hidden])");
      await page.click("#progress button:nth-child(2)");
      await page.evaluate(() => { location.hash = "#chapter-block"; });
      await until(() => globalThis.unfoldly.state().lesson === "block");
      await page.click("#next");
      await growing.addSecondChapter();
      await command(...growing.growCommand);
      await page.waitForSelector("#suggestions a");
      await page.click("#suggestions a");
      await until(() => globalThis.unfoldly.state().lesson === "ontology");
      await page.click("#progress button:last-child");
      assert.equal(await nameOfNext(), "Back to the chapter before");
      await page.click("#next");
      await until(() => globalThis.unfoldly.state().lesson === "block");
      assert.deepEqual([await place(), await nameOfNext()], [{ id: "block", step: 1, done: true }, "Back to the overview"]);
      await page.click("#next");
      await until(() => globalThis.unfoldly.state().lesson === "deep");
      assert.deepEqual(await place(), { id: "deep", step: 1, done: true });
    });
    await ended;
    await growing.remove();
  });

  test("who opens a chapter before their question is answered comes back to the step, not beside it", async () => {
    const { address, ended } = await deep.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await until(isTalking);
      await page.type("#question", "Why?");
      await page.keyboard.press("Enter");
      await page.evaluate(() => { location.hash = "#chapter-block"; });
      await until(() => globalThis.unfoldly.state().lesson === "block");
      await page.goBack();
      await until(() => globalThis.unfoldly.state().lesson === "deep");
      assert.equal((await state()).inAside, false);
      await page.click("#next");
      assert.equal((await state()).step, 1);
    });
    await ended;
  });

  test("a new chapter whose picture breaks leaves the open page as it was", async () => {
    const growing = await prepareGrowingLesson();
    const { address, ended, command } = await growing.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await growing.addBrokenChapter();
      await assert.rejects(command(...growing.growCommand), /A scene of the new chapters breaks when the page loads it/);
      await page.click("#progress button:nth-child(2)");
      await until(isDone);
      assert.deepEqual(await page.$$eval("#suggestions a", (links) => links.map((link) => link.textContent)), ["What does the block do?"]);
      await page.click("#suggestions a");
      await until(() => globalThis.unfoldly.state().lesson === "block" && globalThis.unfoldly.state().at > 0, 5000);
      assert.equal((await state()).saying, "This is the block.");
    }, { expectedErrors: ["No data."] });
    await ended;
    await growing.remove();
  });

  test("grow says so when the session is connected to another lesson by now", async () => {
    const growing = await prepareGrowingLesson();
    const { address, ended, command } = await english.openSession();
    await browserPage(address, async ({ page }) => {
      await page.waitForSelector("#ask:not([hidden])");
      assert.match(await command(...growing.growCommand), /The page that was opened last has another file/);
    });
    await ended;
    await growing.remove();
  });

  test("a new chapter stays marked until the reader opens it or goes on in the overview", async () => {
    const growing = await prepareGrowingLesson();
    const { address, ended, command } = await growing.openSession();
    await browserPage(address, async ({ page, until }) => {
      const marked = () => page.$$eval("#suggestions > *", (all) => all.map((part) => part.textContent).slice(-2));
      const isNew = ["New", "How does a program find an answer?"];
      await until(isTalking);
      assert.deepEqual(await marked(), isNew, "it came before the start");
      await page.evaluate(() => { location.hash = "#chapter-block"; });
      await until(() => globalThis.unfoldly.state().lesson === "block");
      assert.deepEqual(await marked(), isNew, "in another chapter");
      await page.goBack();
      await until(() => globalThis.unfoldly.state().lesson === "deep");
      assert.deepEqual(await marked(), isNew, "back in the overview");
      await page.click("#next");
      assert.deepEqual(await marked(), []);
    }, {
      beforeStart: async (page) => {
        await page.waitForSelector("#ask:not([hidden])", { visible: false });
        await growing.addSecondChapter();
        await command(...growing.growCommand);
      },
    });
    await ended;
    await growing.remove();
  });

  test("a link to a new chapter keeps the focus when the last step ends and more questions appear", async () => {
    const growing = await prepareGrowingLesson();
    const { address, ended, command } = await growing.openSession();
    await browserPage(address, async ({ page, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.click("#progress button:nth-child(2)");
      await growing.addSecondChapter();
      await command(...growing.growCommand);
      await page.waitForSelector("#suggestions a");
      await page.focus("#suggestions a");
      await until(isDone);
      assert.equal(await page.evaluate(() => document.activeElement.textContent), "How does a program find an answer?");
    });
    await ended;
    await growing.remove();
  });

  test("a chapter that is ready only after the page was closed is in its file all the same", async () => {
    const growing = await prepareGrowingLesson();
    const { address, ended, command } = await growing.openSession();
    await browserPage(address, ({ page }) => page.waitForSelector("#ask:not([hidden])"));
    await ended;
    await growing.addSecondChapter();
    assert.match(await command(...growing.growCommand), /not open. Its file has the new chapters/);
    await browserPage(`${pathToFileURL(growing.file).href}#chapter-ontology`, async ({ state }) => assert.equal((await state()).lesson, "ontology"));
    await growing.remove();
  });

  test("a typed question reaches the session, and its answer is told with the picture", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until, shoot }) => {
      await page.waitForSelector("#ask:not([hidden])");
      const waiting = command("wait");
      await page.type("#question", "Und wenn die Presse ausfällt?");
      await page.keyboard.press("Enter");
      const asked = JSON.parse(await waiting);
      assert.equal(asked.question, "Und wenn die Presse ausfällt?");
      assert.equal(asked.step, 1);
      assert.match(asked.sentence, /^Ein Betrieb fragt/);

      await command("send", "--say", "Dann wartet nur Weber. Auf Presse 2 läuft nämlich nur Auftrag 130.", "--show", '{"view":5,"press":1}', "--focus", "machines,orders,customers,path,answer");
      await until(() => globalThis.unfoldly.state().saying === "Dann wartet nur Weber." && globalThis.unfoldly.state().at > 0);
      const { sim, inAside } = await state();
      assert.deepEqual([sim.press, inAside], [1, true]);
      await rest(1200);
      await shoot("answer");
    });
    await ended;
  });

  test("a session that waits is told when the page is closed", async () => {
    const { address, ended, command } = await lesson.openSession();
    let waiting;
    await browserPage(address, async ({ page }) => {
      await page.waitForSelector("#ask:not([hidden])");
      waiting = command("wait");
      await rest(500);
    });
    assert.deepEqual(JSON.parse(await waiting), { closed: true });
    await ended;
  });

  test("a spoken question holds the lesson and reaches the session by itself", async () => {
    const microphone = await lesson.spokenQuestion(SPOKEN_QUESTION);
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until, shoot }) => {
      await page.waitForSelector("#ask:not([hidden])");
      const waiting = command("wait");
      await page.click("#mic");
      await until(() => globalThis.unfoldly.state().listening);
      assert.ok((await state()).paused);
      await shoot("listening");
      assert.match(JSON.parse(await waiting).question, /Pumpen/);

      await command("send", "--say", "Dann warten alle Kunden, deren Aufträge auf diesen Pumpen laufen.");
      await until(() => globalThis.unfoldly.state().inAside && globalThis.unfoldly.state().at > 0);
      await page.click("#mic");
      await until(() => globalThis.unfoldly.state().listening);
      await page.keyboard.press("Escape");
      await until(() => !globalThis.unfoldly.state().listening);
      await rest(300);
      assert.equal((await state()).paused, false, "after a cancelled recording the lesson goes on");
    }, { microphone });
    await ended;
  });

  test("what an answer changed in the picture is gone in the next prepared question", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.click("#progress button:nth-child(6)");
      await command("send", "--say", "Dann wartet nur Weber.", "--show", '{"view":5,"press":1,"norule":1}');
      await until(() => globalThis.unfoldly.state().sim.press === 1);
      await until(isDone);
      await page.click("#suggestions button:nth-child(2)");
      await rest(300);
      const { sim } = await state();
      assert.deepEqual([sim.press, sim.norule, sim.wrong], [0, 0, 1]);

      const waiting = command("wait");
      await page.type("#question", "Wieso?");
      await page.keyboard.press("Enter");
      assert.match(JSON.parse(await waiting).sentence, /^Auftrag 125 gehört Rossi/, "the session learns which text the reader asks about");
    });
    await ended;
  });

  test("an answer that comes before the start does not disturb the first step", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ state, until }) => {
      await until(() => globalThis.unfoldly.state().saying?.startsWith("Die Antwort steckt"), 15000);
      assert.equal((await state()).inAside, false);
    }, {
      beforeStart: async () => {
        // Asking the page anything would count as a click and allow the sound.
        await rest(1000);
        await command("send", "--say", "Dann wartet nur Weber.");
        await rest(300);
      },
    });
    await ended;
  });

  test("a question typed while listening stays, and the recording ends", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      const waiting = command("wait");
      await page.click("#mic");
      await until(isListening);
      await page.type("#question", "Und die Presse?");
      await page.keyboard.press("Enter");
      await until(() => !globalThis.unfoldly.state().listening, 3000);
      await rest(700);
      assert.equal(await page.$eval("#text", (text) => text.textContent.trim()), "Und die Presse?");
      assert.equal(JSON.parse(await waiting).question, "Und die Presse?");
    }, { microphone: silence });
    await ended;
  });

  test("an answer waits until the microphone is closed", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.click("#mic");
      await until(isListening);
      await command("send", "--say", "Dann wartet nur Weber.");
      await rest(300);
      assert.match(await page.$eval("#text", (text) => text.textContent), /^Ein Betrieb fragt/);
      await page.keyboard.press("Escape");
      await until(() => globalThis.unfoldly.state().saying === "Dann wartet nur Weber.", 5000);
    }, { microphone: silence });
    await ended;
  });

  test("going on in the lesson closes the microphone", async () => {
    const { address, ended } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.click("#mic");
      await until(isListening);
      await page.click("#next");
      await until(() => !globalThis.unfoldly.state().listening, 3000);
      await rest(300);
      const { step, paused, done } = await state();
      assert.deepEqual([step, paused, done], [1, false, false]);
    }, { microphone: silence });
    await ended;
  });

  test("escape calls off a question at any moment", async () => {
    const { address, ended } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.evaluate(() => {
        const wait = () => new Promise((resolve) => setTimeout(resolve, 800));
        const { mediaDevices } = navigator;
        const open = mediaDevices.getUserMedia.bind(mediaDevices);
        mediaDevices.getUserMedia = async (wanted) => { await wait(); return open(wanted); };
        const send = globalThis.fetch;
        globalThis.fetch = async (path, options) => { if (path === "speech") { globalThis.isTranscribing = true; await wait(); } return send(path, options); };
      });
      await page.click("#mic");
      await rest(200);
      await page.keyboard.press("Escape");
      await rest(1200);
      const afterOpening = await state();
      assert.deepEqual([afterOpening.listening, afterOpening.paused], [false, false], "while the microphone opens");

      await page.click("#mic");
      await until(() => globalThis.isTranscribing);
      await page.keyboard.press("Escape");
      await rest(1500);
      const afterTranscribing = await state();
      assert.deepEqual([afterTranscribing.inAside, afterTranscribing.paused], [false, false], "while speech becomes text");
    }, { microphone: await lesson.spokenQuestion(SPOKEN_QUESTION) });
    await ended;
  });

  test("a typed question is answered while the browser still asks for the microphone", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => new Promise(() => {}); });
      await page.click("#mic");
      await page.keyboard.press("Escape");
      await rest(300);
      assert.equal((await state()).paused, false, "escape lets the lesson go on");

      await page.click("#mic");
      await page.type("#question", "Und die Presse?");
      await page.keyboard.press("Enter");
      await command("send", "--say", "Dann wartet nur Weber.");
      await until(() => globalThis.unfoldly.state().saying === "Dann wartet nur Weber.", 3000);
      assert.equal(await page.$eval("#mic", (button) => button.disabled), false);
    });
    await ended;
  });

  test("a sentence that ends just when the reader pauses does not start the next one", () => browserPage(offline, async ({ page, state, until }) => {
    await until(isTalking);
    await page.evaluate(() => {
      const { pause } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.pause = function pauseAtTheEnd() { pause.call(this); setTimeout(() => this.dispatchEvent(new Event("ended"))); };
    });
    await page.click("#pause");
    await rest(800);
    const held = await state();
    assert.deepEqual([held.paused, held.at], [true, 0]);
    await page.click("#pause");
    await until(isTalking, 3000);
    assert.match((await state()).saying, /^Die Antwort steckt/);
  }));

  test("the English page speaks English, on its buttons and in its answers", async () => {
    const { address, ended, command } = await english.openSession();
    await browserPage(address, async ({ page, state, until, label, shoot }) => {
      await page.waitForSelector("#ask:not([hidden])");
      assert.equal(await page.$eval("html", (html) => html.lang), "en");
      assert.match((await state()).saying, /^A company asks/);
      const labels = await Promise.all(["pause", "again", "sound", "voice", "more"].map(label));
      assert.deepEqual(labels, ["Pause", "Repeat this step", "Turn the voice off", "Female voice. Switch to: Male voice", "Sources"]);
      for (const step of [1, 3, 5, 6]) {
        await page.click(`#progress button:nth-child(${step})`);
        await rest(1300);
        await shoot(`english-step-${step}`);
      }
      assert.equal(await page.$eval("#next", (button) => button.textContent), "From the start");

      await command("send", "--say", "Only Weber has to wait, e.g. until Monday. Press 2 only processes order 130.", "--show", '{"view":5,"press":1}');
      await until(() => globalThis.unfoldly.state().sim.press === 1);
      assert.equal(await page.$$eval("#text span", (sentences) => sentences.length), 2);
      await rest(1200);
      await shoot("english-answer");
      assert.equal(await page.$eval("#next", (button) => button.textContent), "Back to the topic");
    });
    await ended;
  });

  test("a wide picture shows its whole width on a tall and narrow phone", () => browserPage(offline, async ({ page, until, shoot }) => {
    // Step 3 fills the picture from side to side.
    await page.evaluate(() => document.querySelectorAll("#progress button")[2].click());
    await until(isTalking);
    await rest(1500);
    await shoot("narrow-and-tall");
    const drawnAtTheSides = await page.evaluate(() => {
      const { scene, state } = globalThis.unfoldly;
      const picture = document.getElementById("picture");
      const copy = Object.assign(document.createElement("canvas"), { width: picture.width, height: picture.height });
      const context = copy.getContext("2d");
      scene.update(0, state().sim);
      context.drawImage(picture, 0, 0);
      const colours = (x) => new Set(new Uint32Array(context.getImageData(x, 0, 1, copy.height).data.buffer));
      return [0, copy.width - 1].filter((x) => colours(x).size > 1);
    });
    assert.deepEqual(drawnAtTheSides, []);
  }, { viewport: { width: 320, height: 1000 } }));

  test("everything fits on a narrow screen", async () => {
    const { address, ended } = await lesson.openSession();
    await browserPage(address, async ({ page, until, shoot }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await until(isTalking);
      await rest(800);
      await shoot("narrow");
      const outside = await page.evaluate(() => {
        const visible = ["stage", "text", "question", "mic", "next", "again", "pause", "sound", "voice", "more"];
        return visible.filter((id) => {
          const { left, top, right, bottom, width, height } = document.getElementById(id).getBoundingClientRect();
          return !width || !height || left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
        });
      });
      assert.deepEqual(outside, []);
      const [corner, stage] = await page.$$eval("#corner, #stage", (all) => all.map((part) => part.getBoundingClientRect().toJSON()).sort((a, b) => a.top - b.top));
      assert.ok(stage.top >= corner.bottom, "the buttons do not lie on the picture");
      await page.click("#more");
      await rest(300);
      await shoot("narrow-sources");
    }, { viewport: { width: 390, height: 780 }, theme: "light" });
    await ended;
  });
});
