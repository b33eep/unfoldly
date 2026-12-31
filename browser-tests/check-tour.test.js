import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkLesson } from "../src/check/check-lesson.js";
import { tourCopy } from "../test/fixtures/tour-copy.js";

const CLI = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const TOUR = fileURLToPath(new URL("../test/fixtures/tour/en.mjs", import.meta.url));

let folder;
before(async () => { folder = await mkdtemp(join(tmpdir(), "unfoldly-check-tour-")); });
after(() => rm(folder, { recursive: true, force: true }));
const emptyFolder = () => mkdtemp(join(folder, "out-"));

/** Runs the command and returns how it ended and what it printed. */
const check = (...args) => new Promise((resolve) => {
  execFile(process.execPath, [CLI, "check", ...args], (error, printed, complaint) => resolve({ failed: Boolean(error), printed, complaint }));
});

/** The problems of the first chapter of a copy, whose scenes can come from `scenes`. */
async function problemsOfCloud(change, scenes) {
  const { problems } = await checkLesson(await tourCopy(change, { folder, scenes }), { outFolder: await emptyFolder(), onlyChapter: "cloud" });
  return problems.map(({ place, message }) => `${place.replace("chapter 1 (cloud), ", "")}: ${message}`);
}

const PNG_WIDTH_OFFSET = 16, PNG_HEIGHT_OFFSET = 20; // Where both stand in the file.

describe("the check looks at a tour", { concurrency: 2, timeout: 180000 }, () => {
  test("a good tour passes, with pictures of every scene in a folder for each chapter, flat or in 3D", async () => {
    const out = await emptyFolder();
    const { failed, printed, complaint } = await check(TOUR, "--out", out);
    assert.equal(failed, false, printed + complaint);
    const pictures = join(out, "spring-water.en.pictures");
    const inFolder = async (chapter) => (await readdir(join(pictures, chapter))).sort();
    const looks = (name) => ["dark", "light", "phone"].map((look) => `${name}.${look}.png`);
    const sentences = (scene, count) => Array.from({ length: count }, (_, i) => `scene-${scene}.sentence-${i + 1}.dark.png`);
    assert.deepEqual(await inFolder("cloud"), [...looks("overview"), ...looks("scene-1"), ...sentences(1, 3), ...looks("scene-2"), ...sentences(2, 2), "sentences.dark.png"].sort());
    assert.deepEqual(await inFolder("ground"), [...looks("overview"), ...looks("scene-1"), ...sentences(1, 2), ...looks("scene-2"), ...sentences(2, 1), "sentences.dark.png"].sort());
    for (const chapter of ["cloud", "ground", "spring"]) assert.ok(printed.includes(`${join(pictures, chapter)}: overview.dark.png`), `it says where the pictures of ${chapter} are`);
    assert.ok(printed.includes(`${pictures}: overview.dark.png`), "and where all chapters stand beside each other");
    const [far, near] = await Promise.all([1, 2].map((i) => readFile(join(pictures, "ground", `scene-1.sentence-${i}.dark.png`))));
    assert.notDeepEqual(far, near);
  });

  test("the tour of the instructions passes", async () => {
    const example = fileURLToPath(new URL("../skills/unfoldly/example/tour/en.mjs", import.meta.url));
    const { failed, printed, complaint } = await check(example, "--out", await emptyFolder());
    assert.equal(failed, false, printed + complaint);
  });

  test("the scene that is broken is named, and the others are looked at", async () => {
    const tour = await tourCopy((_, { cloud }) => {
      const [drops] = cloud.scenes;
      const scene = (id, extra) => ({ ...drops, id, scene: `./scenes.mjs#${id}`, start: { view: 0 }, parts: {}, sentences: [{ text: `This is ${id}.`, show: { view: 1 } }], ...extra });
      cloud.scenes = [scene("mounts"), scene("missing"), drops, scene("condition"), scene("lists", { parts: { sea: "The sea" }, controls: { view: "1", wind: "2" } })];
    }, {
      folder,
      scenes: `export const mounts = { frame: { isFlat: true }, controls: ["view"], mount() { throw new Error("No picture."); } };
        export const condition = defineFlatScene({ controls: ["view"], picture: () => '<p data-when="wind > 1">Wind</p>' });
        export const lists = defineFlatScene({ controls: ["view"], picture: () => '<p data-part="hill">Hill</p>' });`,
    });
    const out = await emptyFolder();
    const { problems, pictures } = await checkLesson(tour, { outFolder: out, onlyChapter: "cloud" });
    const found = problems.map(({ place, message }) => `${place}: ${message}`);
    assert.equal(found.length, 5, found.join("\n"));
    assert.match(found[1], /^chapter 1 \(cloud\), scene 2, picture: .*No matching export .* "missing"/);
    assert.deepEqual(found.toSpliced(1, 1), [
      "chapter 1 (cloud), scene 1, picture: No picture.",
      'chapter 1 (cloud), scene 4, picture: "wind > 1" names "wind", which is not one of the controls.',
      'chapter 1 (cloud), scene 5, parts: The scene does not draw "sea".',
      'chapter 1 (cloud), scene 5, controls: The scene has no control "wind".',
    ]);
    const names = pictures.map((file) => relative(join(out, "spring-water.en.pictures", "cloud"), file));
    for (const name of ["scene-3.dark.png", "scene-5.phone.png"]) assert.ok(names.includes(name), `${name} is there`);
  });

  test("a file that breaks all scenes of a chapter is named once", async () => {
    const problems = await problemsOfCloud((_, { cloud }) => { cloud.scenes = ["one", "two"].map((id) => ({ ...cloud.scenes[1], id, scene: `./scenes.mjs#${id}` })); }, "export const one = {}, two = {}; throw new Error('No data.');");
    assert.deepEqual(problems, ["every scene: No data."]);
  });

  /** Gives the first scene of the chapter another picture, whose second sentence sets `view` to 1. */
  const withPicture = (markup) => [
    (_, { cloud }) => { cloud.scenes = [{ ...cloud.scenes[0], parts: {}, scene: "./scenes.mjs#own", sentences: [{ text: "This is it." }, { text: "Here is more.", show: { view: 1 } }] }]; },
    `export const own = defineFlatScene({ controls: ["view"], picture: () => ${JSON.stringify(markup)} });`,
  ];
  const drawing = (inside) => `<svg viewBox="0 0 600 400">${inside}</svg>`;

  test("two texts that lie on each other are named, from the sentence on at which they do", async () => {
    assert.deepEqual(await problemsOfCloud(...withPicture(drawing('<text x="300" y="200">River</text><text x="320" y="212" data-when="view >= 1">Lake</text>'))), [
      'scene 1, sentence 2: "River" and "Lake" lie on each other in a wide window. Move them apart, or let one go before the other comes.',
    ]);
  });

  test("the same word written twice is named where it runs into itself, and not where it is drawn over itself", async () => {
    const twice = (x) => withPicture(drawing(`<text x="300" y="200">River</text><text x="${x}" y="200">River</text>`));
    assert.deepEqual(await problemsOfCloud(...twice(330)), ['scene 1, sentence 1: "River" and "River" lie on each other in a wide window. Move them apart, or let one go before the other comes.']);
    assert.deepEqual(await problemsOfCloud(...twice(300)), []);
  });

  test("a slanted text covers only what its letters cover", async () => {
    const withSlope = (x, y, turn = -40) => withPicture(drawing(`<text transform="translate(300 220) rotate(${turn})">Along the slope</text><text x="${x}" y="${y}">Hut</text>`));
    const named = 'scene 1, sentence 1: "Along the slope" and "Hut" lie on each other in a wide window. Move them apart, or let one go before the other comes.';
    assert.deepEqual(await problemsOfCloud(...withSlope(260, 160)), [], "above it, inside its corners");
    assert.deepEqual(await problemsOfCloud(...withSlope(340, 190)), [named]);
    assert.deepEqual(await problemsOfCloud(...withSlope(300, 150, -90)), [named], "at one end of an upright one");
    assert.deepEqual(await problemsOfCloud(...withSlope(350, 220, -90)), []);
    const twoLines = '<text transform="translate(300 220) rotate(-40)">Along<tspan x="0" dy="24">the slope</tspan></text>';
    assert.deepEqual(await problemsOfCloud(...withPicture(drawing(twoLines))), [], "its own second line");
  });

  test("a sentence with more lines than can be seen at once is named, and a long chapter title is a question", async () => {
    const long = Array.from({ length: 3 }, () => "Water runs down the hill, finds a crack between two stones and goes on under the ground.").join(" ");
    const change = (tour, { cloud }) => { tour.chapters[0].title = "How the rain gets from a cloud to the ground"; cloud.scenes[0].sentences[1].text = long; };
    const { problems, questions } = await checkLesson(await tourCopy(change, { folder }), { outFolder: await emptyFolder(), onlyChapter: "cloud" });
    assert.deepEqual(problems, [{ place: "chapter 1 (cloud), scene 1, sentence 2", message: "It has more lines than can be seen at once on a phone. Make two sentences of it, each with its part of the picture." }]);
    const about = questions.filter(({ message }) => message.includes("on a phone"));
    assert.deepEqual(about, [{ place: "chapter 1 (cloud), title", message: "Above the picture only its beginning can be read on a phone. Would a shorter one do?" }]);
  });

  test("a chapter is looked at although the tour has no title yet", async () => {
    const { problems, pictures } = await checkLesson(await tourCopy((tour) => { delete tour.title; }, { folder }), { outFolder: await emptyFolder(), onlyChapter: "spring" });
    assert.deepEqual(problems, [{ place: "tour", message: "It has no title." }]);
    assert.ok(pictures.length);
  });

  test("texts close to each other, in turns, in one line or in a box do not lie on each other", async () => {
    assert.deepEqual(await problemsOfCloud(...withPicture(`<div class="beside">${drawing(
      '<text x="300" y="200">River</text><text x="300" y="224">Lake</text><text x="100" y="80" data-when="view == 0">Before</text><text x="100" y="80" data-when="view == 1">After</text>'
      + '<text x="300" y="300">Two <tspan class="quiet">words</tspan></text>',
    )}<div><div class="card"><b>Name</b><p>A sentence with a <b>word</b> in it that is long enough for a second line.</p></div><table><tr><th>One</th><th>Two</th></tr><tr><td>3 m</td><td>4 m</td></tr></table></div></div>`))
      .then((problems) => problems.filter((problem) => problem.includes("lie on"))), []);
  });

  test("a button that changes nothing is named, and there is a picture of what each of them does", async () => {
    const choices = [{ value: 0, label: "Dry" }, { value: 1, label: "Wet" }];
    const withButtons = (control) => (_, { cloud: { scenes: [drops] } }) => { drops.controls.wind = "nothing yet"; Object.assign(drops.sentences[1], { text: "What does it look like?", try: { control, choices } }); };
    const scenes = `import { drops } from ${JSON.stringify(fileURLToPath(new URL("../test/fixtures/tour/cloud/scenes.mjs", import.meta.url)))};
      export const windy = { ...drops, controls: [...drops.controls, "wind"] };`;
    const inWind = (control) => (tour, chapters) => { withButtons(control)(tour, chapters); chapters.cloud.scenes[0].scene = "./scenes.mjs#windy"; };
    assert.deepEqual(await problemsOfCloud(inWind("wind"), scenes), ['scene 1, sentence 2: Whatever the reader sets "wind" to, the picture stays the same.']);

    const { problems, pictures } = await checkLesson(await tourCopy(inWind("view"), { folder, scenes }), { outFolder: await emptyFolder(), onlyChapter: "cloud" });
    assert.deepEqual(problems, []);
    assert.deepEqual(pictures.map((file) => file.match(/scene-1\.sentence-2.*$/)?.[0]).filter(Boolean), ["scene-1.sentence-2.dark.png", "scene-1.sentence-2.try-1.dark.png", "scene-1.sentence-2.try-2.dark.png"]);
  });

  test("a tour with 40 scenes leaves no sheet that is too tall to look at, for a chapter or for all of them", async () => {
    const tour = await tourCopy((plan, chapters) => {
      const [, ways] = chapters.cloud.scenes;
      plan.chapters = Array.from({ length: 10 }, (_, i) => ({ id: `part-${i}`, title: `Part ${i}`, file: `./part-${i}.mjs`, inShortWay: true }));
      for (const [i, { id }] of plan.chapters.entries()) {
        chapters[id] = { ...chapters.cloud, scenes: Array.from({ length: 4 }, (_, k) => ({ ...ways, id: `ways-${k}`, words: { away: `Way ${i} ${k}` }, sentences: Array.from({ length: 5 }, () => ways.sentences[1]) })) };
      }
    }, { folder });
    const out = await emptyFolder();
    const { pictures } = await checkLesson(tour, { outFolder: out });
    const sheets = pictures.map((file) => relative(join(out, "spring-water.en.pictures"), file)).filter((file) => /(^|[\\/])(overview|sentences)\./.test(file));
    assert.deepEqual(sheets.filter((file) => file.startsWith("overview")), ["overview.dark.png", ...[2, 3, 4, 5].map((i) => `overview.dark-${i}.png`)]);
    assert.deepEqual(sheets.filter((file) => file.startsWith("part-3")).map((file) => file.slice("part-3/".length)), ["overview.dark.png", "overview.light.png", "overview.phone.png", "sentences.dark.png", "sentences.dark-2.png"]);
    for (const sheet of sheets) {
      const file = await readFile(join(out, "spring-water.en.pictures", sheet));
      assert.ok(file.readUInt32BE(PNG_HEIGHT_OFFSET) <= 1.35 * file.readUInt32BE(PNG_WIDTH_OFFSET), `${sheet} is not too tall`);
    }
  });

  test("the command checks one chapter alone, and says so when there is none", async () => {
    const out = await emptyFolder();
    const { failed, printed } = await check(TOUR, "--chapter", "spring", "--out", out);
    assert.equal(failed, false, printed);
    assert.deepEqual(await readdir(join(out, "spring-water.en.pictures")), ["spring"]);
    assert.match((await check(TOUR, "--chapter", "sea", "--out", out)).complaint, /no chapter "sea"\. It has: cloud, ground, spring\./);
    const lesson = fileURLToPath(new URL("../test/fixtures/flat-lesson/en.mjs", import.meta.url));
    assert.match((await check(lesson, "--chapter", "spring", "--out", out)).complaint, /is no tour/);
  });
});
