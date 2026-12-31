import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkLesson } from "../src/check/check-lesson.js";
import { browserPage, prepareLesson } from "./browser-page.js";
import { prepareGrowingLesson } from "./growing-lesson.js";

const PHONE = { viewport: { width: 390, height: 780, hasTouch: true, isMobile: true } };

let flat;
before(async () => { flat = await prepareLesson("en", new URL("../test/fixtures/flat-lesson/en.mjs", import.meta.url)); });
after(() => flat?.remove());

const isDone = () => globalThis.unfoldly.state().done;
/** The texts a reader can see in the picture. */
const textsInPicture = (page) => page.$$eval("#picture :is(text, th, td)", (texts) => texts.filter((text) => text.checkVisibility({ opacityProperty: true })).map((text) => text.textContent));
/** How bright a part is, together with everything it stands in. */
const brightness = (page, part) => page.$eval(`#picture [data-part="${part}"]`, (element) => {
  let opacity = 1;
  for (let around = element; around; around = around.parentElement) opacity *= Number(getComputedStyle(around).opacity);
  return opacity;
});

describe("a lesson with a flat scene", { concurrency: 4, timeout: 60000 }, () => {
  test("its picture changes with the sentences and points out what they speak of", () => browserPage(pathToFileURL(flat.file).href, async ({ page, until, shoot }) => {
    await until(() => globalThis.unfoldly.state().at > 0.9);
    assert.deepEqual(await textsInPicture(page), ["When", "Height"]);
    assert.deepEqual([await brightness(page, "water"), await brightness(page, "table") < 0.6], [1, true]);

    await until(() => globalThis.unfoldly.state().sim.view === 1 && globalThis.unfoldly.state().at > 0.9);
    assert.deepEqual(await textsInPicture(page), ["Canal", "When", "Height", "Before", "1 m"]);
    assert.deepEqual([await brightness(page, "water") < 0.6, await brightness(page, "table")], [true, 1]);

    const read = JSON.stringify(await page.accessibility.snapshot({ interestingOnly: false }));
    assert.match(read, /Before/);
    assert.doesNotMatch(read, /After/, "what comes later is not read aloud either");

    await until(isDone);
    await page.click("#next");
    await until(isDone);
    assert.deepEqual(await textsInPicture(page), ["Canal", "When", "Height", "Before", "1 m", "After", "3 m"]);
    assert.equal(await page.$eval("#picture .water", (water) => water.getAttribute("height")), "300", "what markup cannot say follows from the controls too");
    await shoot("flat");
  }));

  for (const theme of ["dark", "light"]) {
    test(`on a phone all of it is there without scrolling, and can be read: ${theme}`, () => browserPage(pathToFileURL(flat.file).href, async ({ page, until, shoot }) => {
      await page.tap("#progress button:last-child");
      await until(isDone);
      const { place, texts } = await page.evaluate(() => {
        const boxOf = (element) => { const { left, right, top, bottom, height } = element.getBoundingClientRect(); return { left, right, top, bottom, height }; };
        const picture = document.getElementById("picture");
        return { place: boxOf(picture), texts: [...picture.querySelectorAll("text, th, td")].map((text) => ({ text: text.textContent, letters: Number.parseFloat(getComputedStyle(text).fontSize) * (text.getBoundingClientRect().height / (text.getBBox?.().height ?? text.offsetHeight)), ...boxOf(text) })) };
      });
      assert.equal(texts.length, 7);
      for (const { text, letters, left, right, top, bottom } of texts) {
        assert.ok(left >= place.left && right <= place.right && top >= place.top && bottom <= place.bottom, `"${text}" is on the page`);
        assert.ok(letters >= 11, `"${text}" is ${letters} pixels high`);
      }
      await shoot(`flat-phone-${theme}`);
    }, { ...PHONE, theme }));
  }

  test("an answer of the session changes the picture and points at a part of it", async () => {
    const session = await flat.openSession();
    await browserPage(session.address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.type("#question", "How high can it get?");
      await page.keyboard.press("Enter");
      assert.match(await session.command("wait"), /How high can it get/);
      await session.command("send", "--say", "It can get even higher.", "--show", '{"view":2,"level":4}', "--focus", "water");
      await until(() => globalThis.unfoldly.state().saying === "It can get even higher." && globalThis.unfoldly.state().at > 0.6);
      assert.equal((await state()).sim.level, 4);
      assert.ok(await brightness(page, "first") > 0.3, "a part inside another one steps back only once");
      assert.equal(await page.$eval("#picture .water", (water) => water.getAttribute("height")), "200");
      assert.ok(await brightness(page, "table") < 0.6);
    });
  });

  test("a flat chapter arrives on a page that had only scenes in 3D, and leads back to one", async () => {
    const growing = await prepareGrowingLesson();
    const { address, ended, command } = await growing.openSession();
    await browserPage(address, async ({ page, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await growing.addFlatChapter();
      assert.match(await command(...growing.growCommand), /The open page has the new chapters now/);
      await page.waitForSelector("#suggestions a");
      await page.evaluate(() => {
        globalThis.brightest = 0;
        const watch = () => {
          const later = document.querySelector("#picture tr:last-child");
          if (later) globalThis.brightest = Math.max(globalThis.brightest, Number(getComputedStyle(later).opacity));
          requestAnimationFrame(watch);
        };
        watch();
      });
      await page.click("#suggestions a");
      await until(() => globalThis.unfoldly.state().lesson === "flat" && globalThis.unfoldly.state().sim.view === 1);
      const [drawing, table] = await page.$$eval("#picture :is(svg, table)", (blocks) => blocks.map((block) => block.getBoundingClientRect().toJSON()));
      assert.ok(table.left >= drawing.right, "it has brought its looks along: the table stands beside the drawing");
      assert.equal(await page.evaluate(() => globalThis.brightest), 0, "what comes later has not flashed up");

      await page.goBack();
      await until(() => globalThis.unfoldly.state().lesson === "deep");
      const picture = await page.$eval("#picture", ({ localName, width }) => ({ localName, width }));
      assert.deepEqual([picture.localName, picture.width > 600], ["canvas", true]);
    });
    await ended;
    await growing.remove();
  });
});

const FLAT_LESSON = fileURLToPath(new URL("../test/fixtures/flat-lesson/en.mjs", import.meta.url));

/** What the check says about the flat lesson with another picture, a function that returns markup, or with another change in the lesson. */
async function check({ picture, update = "() => {}", change = "() => {}" } = {}) {
  const folder = await mkdtemp(join(tmpdir(), "unfoldly-flat-"));
  after(() => rm(folder, { recursive: true, force: true }));
  const lesson = join(folder, "lesson.mjs");
  await writeFile(join(folder, "scene.mjs"), `import { defineFlatScene } from "unfoldly/flat";
    export const { mount, frame, controls } = defineFlatScene({ controls: ["view", "level"], picture: ${picture}, update: ${update} });`);
  await writeFile(lesson, `import original from ${JSON.stringify(pathToFileURL(FLAT_LESSON).href)};
    const lesson = { ...structuredClone(original), scene: ${JSON.stringify(picture ? "./scene.mjs" : pathToFileURL(join(FLAT_LESSON, "..", "scene.mjs")).href)} };
    ${picture ? "delete lesson.parts.first;" : ""}
    (${change})(lesson);
    export default lesson;`);
  const { problems, pictures } = await checkLesson(lesson, { outFolder: folder });
  return { problems: problems.map(({ place, message }) => `${place}: ${message}`), pictures: pictures.map((file) => basename(file)) };
}
const problemsOf = async (options) => (await check(options)).problems;

/** A drawing with the two parts of the lesson, and with `more` in it. Each of its views looks different. */
const drawingWith = (more, viewBox = "0 0 600 400") => `() => \`<svg viewBox="${viewBox}">
  <rect class="soft-blue" data-part="water" x="40" y="200" width="300" height="100"/><rect class="soft-gold" data-part="table" data-when="view >= 1" x="400" y="200" width="100" height="100"/>
  <circle class="fill-red" data-when="view == 2" cx="100" cy="100" r="30"/>${more}</svg>\``;

describe("the check of a flat scene", { concurrency: 3, timeout: 90000 }, () => {
  test("passes a good one, with a picture of every step and sentence", async () => {
    const { problems, pictures } = await check();
    assert.deepEqual(problems, []);
    assert.deepEqual(pictures.filter((name) => name.startsWith("overview") || name.startsWith("sentences")), ["overview.dark.png", "overview.light.png", "overview.phone.png", "sentences.dark.png"]);
    assert.ok(pictures.includes("step-1.sentence-2.dark.png"));
  });

  test("names what is cut off at an edge, but not what is hidden there", async () => {
    assert.deepEqual(await problemsOf({ picture: drawingWith('<rect class="fill-red" x="560" y="20" width="80" height="40"/><rect data-when="view == 7" x="-90" y="20" width="80" height="40"/>') }), [
      "step 1, picture: It is cut off on a phone, at the right edge, also in step 2. Draw it further inside, make the viewBox larger, or leave something out.",
    ]);
  });

  test("names a text that is too small to read on a phone", async () => {
    assert.deepEqual(await problemsOf({ picture: drawingWith('<text x="800" y="100">Canal</text>', "0 0 1200 500") }), [
      'step 1, picture: "Canal" is too small to read on a phone: 7 pixels, and 11 are the least. Draw less side by side, make the viewBox lower, or say it with fewer words.',
    ]);
  });

  test("names two steps that look the same, and a text without a source", async () => {
    assert.deepEqual(await problemsOf({ change: "(lesson) => { lesson.steps[1][0].show = { view: 1 }; }" }), ["step 2: The picture is the same as in step 1."]);
    assert.deepEqual(await problemsOf({ picture: drawingWith('<text data-when="view == 2" x="300" y="60">900 ships</text><text data-when="view == 5" x="300" y="60">800 ships</text>') }), [
      'step 2, picture: "900" has no source. Say it in a sentence that has one, name one for the whole picture under pictureSource, or put the words under invented if they are made up, under names if they are a name.',
    ]);
  });

  test("names parts and controls the scene does not have, and a condition nobody can read", async () => {
    assert.deepEqual(await problemsOf({ change: '(lesson) => { lesson.parts.gate = "The gate"; lesson.controls.wind = "0 to 3"; }' }), [
      'parts: The scene does not draw "gate".', 'controls: The scene has no control "wind".',
    ]);
    assert.deepEqual(await problemsOf({ picture: drawingWith('<path data-when="veiw >= 2" d="M0 0"/>') }), ['scene: "veiw >= 2" names "veiw", which is not one of the controls.']);
    assert.deepEqual(await problemsOf({ picture: drawingWith('<path data-when="view is 2" d="M0 0"/>') }), ['scene: "view is 2" has to compare controls with numbers, such as "view >= 2 && level < 3".']);
  });

  /** Blocks in HTML with the two parts of the lesson. Each view looks different. */
  const blocksWith = (more) => `() => \`<p class="note" data-part="water">Water</p><p class="note" data-part="table" data-when="view >= 1">Heights</p><p class="note" data-when="view == 2">Later</p>${more}\``;
  const WITHOUT_SOURCE = (number) => `step 1, picture: "${number}" has no source. Say it in a sentence that has one, name one for the whole picture under pictureSource, or put the words under invented if they are made up, under names if they are a name.`;

  test("reads each text of a block by itself, and only once it is to be seen", async () => {
    assert.deepEqual(await problemsOf({ picture: blocksWith('<div class="flow"><div class="box"><b>Opened</b><small>1869</small></div></div>') }), [WITHOUT_SOURCE("1869")]);
    assert.deepEqual(await problemsOf({ picture: drawingWith('<text x="300" y="60">Opened<tspan x="300" dy="30">1869</tspan></text>') }), [WITHOUT_SOURCE("1869")]);
    assert.deepEqual(await problemsOf({ picture: blocksWith('<p>It is <b data-when="view == 2">900 m</b> deep.</p>') }), [WITHOUT_SOURCE("900").replace("step 1", "step 2")]);
  });

  test("reads a sign in the words of a lesson as a text, never as markup", async () => {
    assert.deepEqual(await problemsOf({ picture: '({ words }) => `<p data-part="water">${words.canal}</p><p data-part="table" data-when="view >= 1">Heights</p><p data-when="view == 2">Later</p>`', change: '(lesson) => { lesson.words.canal = "<form> 1869"; }' }), [WITHOUT_SOURCE("1869")]);
  });

  test("a mark on a coloured card is to be seen, and one that changes nothing is no other picture", async () => {
    const twoSteps = "(lesson) => { lesson.steps[1][0].show = { level: 5 }; }";
    assert.deepEqual(await problemsOf({ picture: blocksWith('<div class="card red" data-on="level == 5">Card</div>'), change: twoSteps }), []);
    assert.deepEqual(await problemsOf({ picture: blocksWith('<p data-on="level == 5">Text</p>'), change: twoSteps }), ["step 2: The picture is the same as in step 1."]);
  });

  test("the picture fits again when it writes more by itself", async () => {
    const update = '(root, { view }) => { root.querySelector(".more").textContent = view === 2 ? "A long text that needs several lines on a phone. ".repeat(3) : ""; }';
    assert.deepEqual(await problemsOf({ picture: blocksWith('<svg viewBox="0 0 600 400"><circle class="fill-red" cx="300" cy="200" r="150"/></svg><p class="card more"></p>'), update }), []);
  });

  test("names what does not fit in blocks: a word that is too long, a text that gets too small", async () => {
    const wide = await problemsOf({ picture: blocksWith(`<div class="duo"><div class="screen"><div>${"wide".repeat(30)}</div></div><span class="to">or</span><div class="card">Card</div></div>`) });
    assert.match(wide.join("\n"), /is too small to read on a phone: 6 pixels.*So are 5 more texts/);
    const long = await problemsOf({ picture: blocksWith(`<div class="card">${"Many words. ".repeat(120)}</div>`) });
    assert.deepEqual(long, ['step 1, picture: "Water" is too small to read on a small phone: 9 pixels, and 11 are the least. So are 3 more texts. Draw less side by side, make the viewBox lower, or say it with fewer words.']);
  });

  test("a drawing keeps its room beside a long text, and two drawings share it", async () => {
    const circle = '<svg viewBox="0 0 400 300"><circle class="fill-red" cx="200" cy="150" r="120"/><text class="big" x="200" y="160">Red</text></svg>';
    assert.deepEqual(await problemsOf({ picture: blocksWith(circle + circle) }), []);
    const beside = await problemsOf({ picture: blocksWith(`<div class="beside">${circle}<div>${"Many words. ".repeat(60)}</div></div>`) });
    assert.match(beside.join("\n"), /is too small to read on a small phone: .*So are 3 more texts/);
    assert.doesNotMatch(beside.join("\n"), /"Red"/, "the text gives way, not the drawing");
  });

  test("a block without a drawing is as large as its content needs, also on a phone", async () => {
    assert.deepEqual(await problemsOf({ picture: blocksWith('<div class="beside"><table><tr><td>Short</td></tr></table><div><p>Longer.</p><p>Longer.</p><p>Longer.</p></div></div>') }), []);
  });

  test("what is too small on every phone is named for the usual one", async () => {
    const found = await problemsOf({ picture: drawingWith('<text style="font-size: 19px" x="300" y="60">Nearly</text><text style="font-size: 9px" data-when="view == 2" x="300" y="90">Tiny</text>') });
    assert.deepEqual(found.map((line) => line.match(/"(\w+)" is too small to read (.*?):/).slice(1)), [["Tiny", "in a wide window"], ["Nearly", "on a small phone"]]);
  });
});
