// A tour whose chapters arrive, and are corrected, while the reader listens.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { tourCopy } from "../test/fixtures/tour-copy.js";
import { browserPage, prepareLesson, rest } from "./browser-page.js";

let folder;
before(async () => { folder = await mkdtemp(join(tmpdir(), "unfoldly-growing-tour-")); });
after(() => rm(folder, { recursive: true, force: true }));

/** Changes a tour so that these chapters are still being made. */
const without = (...ids) => (tour) => { for (const chapter of tour.chapters) if (ids.includes(chapter.id)) Object.assign(chapter, { isBeingMade: true, minutes: 3 }); };

/** Opens a tour as a session does, and runs the steps on its page. `bring(change, options)` writes it anew, as `change` has it, and brings that onto the page. */
async function withGrowingTour(change, run, options) {
  const source = await tourCopy(change, { folder });
  const prepared = await prepareLesson("en", source);
  const { address, ended, command } = await prepared.openSession();
  const bring = async (next = () => {}, { scenes } = {}) => {
    await tourCopy(next, { home: dirname(source), scenes });
    return command("grow", source, "--out", dirname(prepared.file));
  };
  try {
    await browserPage(address, (tools) => run({ ...tools, bring, command, file: prepared.file }), options);
    await ended;
  } finally {
    await prepared.remove();
  }
}

const textsOf = (page, selector) => page.$$eval(selector, (all) => all.filter((one) => one.checkVisibility({ visibilityProperty: true })).map((one) => one.textContent));
const clickOn = (page, text, selector = "#contents button, #text span") => page.$$eval(selector, (all, wanted) => all.find((one) => one.textContent.includes(wanted)).click(), text);
const says = (text) => `globalThis.unfoldly.state().saying === ${JSON.stringify(text)} && globalThis.unfoldly.state().at > 0`;
const sceneIs = (id) => `globalThis.unfoldly.state().scene === ${JSON.stringify(id)} && globalThis.unfoldly.state().at > 0`;
const awaits = () => globalThis.unfoldly.state().awaits;
const timeOf = (page) => page.$eval("#time", (time) => time.textContent);
const chaptersOf = (page) => textsOf(page, "#chapters > li > button");
const WAITING = "This chapter is still being made. It goes on by itself as soon as it is there.";

/** Writes down every sentence that is told. */
const noteWhatIsTold = (page) => page.evaluate(() => {
  globalThis.told = [];
  setInterval(() => {
    const { saying, at } = globalThis.unfoldly.state();
    if (at > 0 && globalThis.told.at(-1) !== saying) globalThis.told.push(saying);
  }, 20);
});
const whatWasTold = (page) => page.evaluate(() => globalThis.told);

describe("a tour that is still being made", { concurrency: 3, timeout: 120000 }, () => {
  test("it opens with its first chapter, the others stand in the list, and one that arrives can be opened while the voice goes on", () => {
    let ways;
    return withGrowingTour(without("ground", "spring"), async ({ page, state, until, bring, shoot }) => {
      assert.deepEqual(ways, ["about 6 minutes, every chapter, one after the other", "about 3 minutes"]);
      assert.deepEqual(await chaptersOf(page), ["1Rain falls", "2Down into the groundStill being made", "3Out at the springStill being made"]);
      assert.match(await timeOf(page), /^0:0\d of about 6:\d\d$/);
      await shoot("tour-unfinished");

      await clickOn(page, "Drops fall");
      await until(says("Drops fall on a hill."));
      await page.evaluate(() => {
        globalThis.pauses = 0;
        const { pause } = HTMLMediaElement.prototype;
        HTMLMediaElement.prototype.pause = function noted() { globalThis.pauses++; return pause.call(this); };
      });
      assert.match(await bring(without("spring")), /The open page has the new chapters now/);
      assert.deepEqual(await chaptersOf(page), ["1Rain falls", "2Down into the ground", "3Out at the springStill being made"]);
      assert.match(await timeOf(page), /of about 3:\d\d$/);
      assert.deepEqual([(await state()).chapter, await textsOf(page, "#contents li li")], ["cloud", ["A cloud over a hill", "Three ways for a drop"]], "the list is open where the reader is");
      const told = await whatWasTold(page);
      const scenes = new Set(told.map((sentence) => (sentence.startsWith("One") ? "ways" : "drops")));
      assert.equal(await page.evaluate(() => globalThis.pauses), scenes.size - 1, "nothing stopped the voice but the next scene");
      assert.equal(new Set(told).size, told.length, `no sentence began again: ${told.join(" ")}`);

      await clickOn(page, "Down into the ground");
      await until(sceneIs("stone"));
    }, { beforeStart: async (page) => {
      ways = await textsOf(page, "#ways span");
      await noteWhatIsTold(page);
    } });
  });

  test("the tour says that it waits for a chapter, and goes on by itself once that has arrived", () => withGrowingTour(without("ground", "spring"), async ({ page, state, until, label, bring, shoot }) => {
    await clickOn(page, "Three ways");
    await until(says(WAITING));
    assert.deepEqual([await page.$eval("#title", (title) => title.textContent), await page.$eval("#where", (where) => where.textContent)], ["Down into the ground", "2. Still being made"]);
    await until(awaits);
    await rest(500);
    assert.ok(await page.$eval("#pause", (pause) => pause.disabled), "there is nothing to play");
    await shoot("tour-waiting");
    await bring(without("spring"));
    await until(sceneIs("stone"), 5000);
    assert.equal(await label("pause"), "Pause");

    await until(says(WAITING));
    await bring();
    await until(sceneIs("glass"), 9000);
    await until(() => globalThis.unfoldly.state().done);
    assert.equal((await state()).scene, "glass");
    assert.match(await timeOf(page), /^(\d:\d\d) of \1$/, "the length is certain now");
  }));

  test("a chapter that arrives does not talk into a question", () => withGrowingTour(without("ground", "spring"), async ({ page, state, until, label, bring, command }) => {
    await clickOn(page, "Down into the ground");
    await until(awaits);
    await page.type("#question", "How");
    await bring(without("spring"));
    await rest(500);
    assert.deepEqual([(await state()).saying, await label("pause"), await page.$eval("#pause", (pause) => pause.disabled)], [WAITING, "Go on", false]);

    const asked = command("wait");
    await page.type("#question", " deep is it?");
    await page.keyboard.press("Enter");
    const { question, chapter, scene, title } = JSON.parse(await asked);
    assert.deepEqual([question, chapter, scene, title], ["How deep is it?", "ground", "stone", "Between the stones"]);
    await command("send", "--say", "Not very deep.");
    await until(says("Not very deep."));
    await until(() => document.getElementById("pause").textContent === "Go on");
    await page.click("#pause");
    await until(sceneIs("stone"));

    await clickOn(page, "Out at the spring");
    await until(awaits);
    await page.type("#question", "H");
    await bring();
    await rest(300);
    assert.ok((await state()).awaits);
    await page.focus("#question");
    await page.keyboard.press("Backspace");
    await until(sceneIs("glass"), 3000);
  }));

  test("next leads into the chapter that has arrived, from its beginning", () => withGrowingTour(without("ground"), async ({ page, state, until, bring }) => {
    await clickOn(page, "Down into the ground");
    await until(awaits);
    await page.type("#question", "H");
    await bring();
    await rest(300);
    await page.click("#next");
    await until(() => globalThis.unfoldly.state().at > 0);
    assert.equal((await state()).saying, "Here is a stone.");
  }));

  test("letters the reader has left in the question field do not hold back a chapter once they have gone on", () => withGrowingTour(without("ground"), async ({ page, until, bring }) => {
    await clickOn(page, "Three ways");
    await until(sceneIs("ways"));
    await page.type("#question", "Wh");
    await page.click("#pause");
    await until(awaits);
    await bring();
    await until(sceneIs("stone"), 5000);
  }));

  test("a chapter that arrives while the microphone is open waits until it is closed", async () => {
    const prepared = await prepareLesson("en", await tourCopy(() => {}, { folder }));
    await withGrowingTour(without("ground"), async ({ page, state, until, bring }) => {
      await clickOn(page, "Down into the ground");
      await until(awaits);
      await page.click("#mic");
      await until(() => globalThis.unfoldly.state().listening);
      await bring();
      assert.deepEqual([(await state()).listening, (await state()).awaits], [true, true]);
      await until(sceneIs("stone"), 15000);
      assert.equal(await page.evaluate(() => globalThis.wasTalkedInto), undefined);
    }, { microphone: await prepared.silence(), beforeStart: (page) => page.evaluate(() => {
      const { play } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.play = function noted() {
        if (globalThis.unfoldly.state().listening) globalThis.wasTalkedInto = true;
        return play.call(this);
      };
    }) });
    await prepared.remove();
  });

  test("a question while the tour waits belongs to that chapter, and then it waits on", () => withGrowingTour(without("ground"), async ({ page, until, command, bring }) => {
    await clickOn(page, "Down into the ground");
    await until(awaits);
    const asked = command("wait");
    await page.type("#question", "How long?");
    await page.keyboard.press("Enter");
    assert.deepEqual(JSON.parse(await asked), { question: "How long?", chapter: "ground", title: "Down into the ground", show: {} });
    await command("send", "--say", "Two more minutes.");
    await until(says("Two more minutes."));
    await until(() => document.getElementById("pause").textContent === "Go on");
    await page.click("#pause");
    await until(awaits);
    await bring();
    await until(sceneIs("stone"), 5000);
  }));

  test("a corrected chapter takes the place of the old one, but not while it is told", () => withGrowingTour(() => {}, async ({ page, state, until, bring }) => {
    await until(says("It rains."));
    await bring((_, { cloud, ground }) => {
      cloud.scenes[0].sentences[1].text = "Drops fall on a mountain.";
      cloud.scenes[1].title = "Two ways for a drop";
      ground.scenes[0].sentences[0].text = "Here is a rock.";
    });
    assert.equal((await state()).chapter, "cloud");
    assert.deepEqual(await textsOf(page, "#text span"), ["It rains.", "Drops fall on a hill.", "Most of them stay there."]);
    await until(sceneIs("ways"));
    assert.deepEqual([await page.$eval("#title", (title) => title.textContent), await textsOf(page, "#contents li li")], ["Three ways for a drop", ["A cloud over a hill", "Three ways for a drop"]], "the voice stays in the chapter as it began");
    await until(says("Here is a rock."));
    await clickOn(page, "Rain falls");
    await until(sceneIs("drops"));
    assert.deepEqual(await textsOf(page, "#text span"), ["It rains.", "Drops fall on a mountain.", "Most of them stay there."]);
    assert.deepEqual(await textsOf(page, "#contents li li"), ["A cloud over a hill", "Two ways for a drop"]);
  }));

  test("who chooses a place in the chapter that is told gets it corrected, in the list or in the text", () => withGrowingTour(() => {}, async ({ page, until, bring }) => {
    const correct = (word) => bring((_, { cloud }) => { for (const { sentences } of cloud.scenes) sentences[1].text = `${word} falls.`; });
    await until(says("It rains."));
    await correct("Water");
    await clickOn(page, "Three ways for a drop");
    await until(sceneIs("ways"));
    assert.deepEqual(await textsOf(page, "#text span"), ["One drop runs away.", "Water falls."]);
    await correct("Snow");
    await clickOn(page, "Water falls.");
    await until(says("Snow falls."));

    await bring((_, { cloud }) => { cloud.scenes[1].sentences = [{ text: "All of it runs away." }]; });
    await page.$$eval("#text span", ([, second]) => second.focus());
    await page.keyboard.press("Enter");
    await until(says("All of it runs away."));
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "All of it runs away.", "the focus stays in the text");
  }));

  test("after the end nothing is told, so the last chapter is corrected too, and one more does not count as heard", () => withGrowingTour(() => {}, async ({ page, state, until, bring, command }) => {
    await clickOn(page, "Out at the spring");
    await until(() => globalThis.unfoldly.state().done);
    const correct = (tour, chapters) => {
      Object.assign(chapters.spring.scenes[0], { id: "jug", title: "A jug of water", sentences: [{ text: "The jug is full.", show: { level: 3 } }] });
      tour.chapters.push({ id: "sea", title: "On to the sea", file: "./sea.mjs" });
      chapters.sea = { scenes: [{ ...chapters.spring.scenes[0], id: "waves", title: "Waves", sentences: [{ text: "Here is the sea." }] }] };
    };
    await bring(correct);
    await rest(300);
    assert.deepEqual([(await state()).scene, (await state()).done, await textsOf(page, "#text span"), await page.$eval("#title", (title) => title.textContent)], ["jug", true, ["The jug is full."], "A jug of water"], "nobody has asked for more");
    const [gone, all] = (await timeOf(page)).split(" of ");
    assert.notEqual(gone, all);

    const asked = command("wait");
    await page.type("#question", "Why?");
    await page.keyboard.press("Enter");
    const { scene, sentence } = JSON.parse(await asked);
    assert.deepEqual([scene, sentence], ["jug", "The jug is full."]);
    await command("send", "--say", "Because.");
    await until(says("Because."));
    await clickOn(page, "A jug of water");
    await until(says("The jug is full."));
    await until(says("Here is the sea."));
  }));

  test("a question from a scene that the corrected chapter no longer has still reaches the session", () => withGrowingTour(() => {}, async ({ page, until, bring, command }) => {
    await until(says("It rains."));
    await page.click("#pause");
    await bring((_, { cloud }) => { Object.assign(cloud.scenes[0], { id: "rain", parts: { cloud: "The cloud" } }); });
    const asked = command("wait");
    await page.type("#question", "Why?");
    await page.keyboard.press("Enter");
    const { chapter, scene, sentence, parts } = JSON.parse(await asked);
    assert.deepEqual([chapter, scene, sentence, Object.keys(parts)], ["cloud", "drops", "It rains.", ["cloud", "hill"]], "with what is on the page");
    await command("send", "--say", "Because it is heavy.", "--show", '{"view":1}');
    await until(says("Because it is heavy."));
    assert.equal(await page.evaluate(() => globalThis.unfoldly.state().sim.view), 1);
  }));

  test("after an extra the short way goes on where it was left, also when that chapter was corrected meanwhile", () => withGrowingTour(without("ground"), async ({ page, until, bring }) => {
    await clickOn(page, "Drops fall");
    await until(says("Drops fall on a hill."));
    await clickOn(page, "Down into the ground");
    await until(awaits);
    await bring((_, { cloud }) => { cloud.scenes[0].sentences[2].text = "Many of them stay there."; });
    await until(sceneIs("clay"));
    await until(() => globalThis.told.at(-1) === "Many of them stay there.");
    const told = await whatWasTold(page);
    assert.deepEqual(told.slice(-3), ["Clay holds it back.", "Drops fall on a hill.", "Many of them stay there."]);
  }, { startButton: "#start-short", beforeStart: noteWhatIsTold }));

  test("a chapter nobody had planned appears in the list, marked until it is opened", () => withGrowingTour(() => {}, async ({ page, until, bring, shoot }) => {
    const withSea = (extra) => (tour, chapters) => {
      tour.chapters.push({ id: "sea", title: "On to the sea", file: "./sea.mjs", ...extra });
      chapters.sea = { scenes: [{ ...chapters.spring.scenes[0], id: "waves", title: "Waves", sentences: [{ text: "Here is the sea." }] }] };
    };
    await until(says("It rains."));
    await bring(withSea({ isBeingMade: true, minutes: 1 }));
    assert.deepEqual((await chaptersOf(page)).at(-1), "4On to the seaStill being made");
    await clickOn(page, "On to the sea");
    await until(says(WAITING));
    await clickOn(page, "Rain falls");
    await bring(withSea());
    assert.deepEqual((await chaptersOf(page)).at(-1), "4On to the seaNew");
    await shoot("tour-new-chapter");
    await clickOn(page, "On to the sea");
    await until(says("Here is the sea."));
    assert.deepEqual((await chaptersOf(page)).at(-1), "4On to the sea");
  }));

  test("chapters that break leave the page as it was", () => withGrowingTour(without("ground"), async ({ page, bring }) => {
    const broken = (_, { ground }) => { ground.scenes[0].scene = "./scenes.mjs#broken"; };
    await assert.rejects(bring(broken, { scenes: 'export const broken = {}; throw new Error("No data.");' }), /A scene of the new chapters breaks when the page loads it/);
    assert.deepEqual((await chaptersOf(page))[1], "2Down into the groundStill being made");
  }, { expectedErrors: ["No data."] }));

  test("when the page is closed meanwhile, its file has all chapters in the end, and a file that is not finished says so", async () => {
    const source = await tourCopy(without("ground", "spring"), { folder });
    const prepared = await prepareLesson("en", source);
    await browserPage(pathToFileURL(prepared.file).href, async ({ page, state, until }) => {
      await clickOn(page, "Down into the ground");
      await until(awaits);
      assert.match(await page.$eval("#text", (text) => text.textContent), /^This chapter is not there yet\. Open the page again later/);
      await clickOn(page, "Rain falls");
      await until(sceneIs("drops"));
      assert.equal((await state()).awaits, false);
    });

    const { address, ended, command } = await prepared.openSession();
    await browserPage(address, async ({ until }) => until(sceneIs("drops")));
    await ended;
    await tourCopy(() => {}, { home: dirname(source) });
    assert.match(await command("grow", source, "--out", dirname(prepared.file)), /This page is not open. Its file has the new chapters/);
    await browserPage(pathToFileURL(prepared.file).href, async ({ page }) => {
      assert.deepEqual(await chaptersOf(page), ["1Rain falls", "2Down into the ground", "3Out at the spring"]);
      assert.doesNotMatch(await timeOf(page), /about/);
    });
    await prepared.remove();
  });
});
