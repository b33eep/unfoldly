import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkLesson } from "../src/check/check-lesson.js";
import { brokenCopy } from "../test/fixtures/broken-copy.js";

const CLI = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const lessonFile = (language) => fileURLToPath(new URL(`../lessons/ontology/${language}.mjs`, import.meta.url));

let folder;
before(async () => { folder = await mkdtemp(join(tmpdir(), "unfoldly-check-")); });
after(() => rm(folder, { recursive: true, force: true }));

async function problemsOf(change) {
  const { problems } = await checkLesson(await brokenCopy(change, { folder }), { outFolder: await mkdtemp(join(folder, "out-")) });
  return problems.map(({ place, message }) => `${place}: ${message}`);
}

/** Runs the command and returns how it ended and what it printed. */
const check = (...args) => new Promise((resolve) => {
  execFile(process.execPath, [CLI, "check", ...args], (error, printed) => resolve({ failed: Boolean(error), printed }));
});

// A page whose picture is missing has only a few letters on it and stays far below this size.
const SMALLEST_PICTURE = 60000;
const showsScene = (file) => file.subarray(1, 4).toString() === "PNG" && file.length > SMALLEST_PICTURE;

describe("the check looks at the pictures", { concurrency: 3, timeout: 60000 }, () => {
  test("two steps with the same picture are named, also when only the control differs", async () => {
    assert.deepEqual(await problemsOf((lesson) => {
      lesson.steps[2][0].show = { view: 1 };
      lesson.steps[5][1].show = { view: 7 };
      lesson.steps.push([{ text: "This is the end.", show: { view: 5 } }]);
    }), [
      "step 3: The picture is the same as in step 2.",
      "step 7: The picture is the same as in step 6.",
    ]);
  });

  test("parts and controls that are listed but not in the scene are named", async () => {
    assert.deepEqual(await problemsOf((lesson) => {
      lesson.parts.valve = "The valve";
      lesson.controls.pressure = "1 to 3";
      lesson.steps[1][0].focus = ["valve"];
      lesson.steps[1][0].show = { view: 1, pressure: 2 };
    }), [
      'parts: The scene does not draw "valve".',
      'controls: The scene has no control "pressure".',
    ]);
  });

  test("a scene that breaks is a problem of the lesson, not a crash of the check", async () => {
    assert.deepEqual(await problemsOf((lesson) => { delete lesson.words.conclusion; }), [
      "scene: Cannot read properties of undefined (reading 'map')",
    ]);
    assert.deepEqual(await problemsOf((lesson) => { delete lesson.words.waiting; }), [
      "step 6, picture: Cannot read properties of undefined (reading 'replace')",
    ], "with the step it breaks in");
  });

  test("a scene that does not build is a problem of the lesson, and the command ends", async () => {
    const lesson = await brokenCopy((copy) => { copy.scene = "./scene.mjs"; copy.sources = []; }, { folder });
    await writeFile(join(dirname(lesson), "scene.mjs"), "export const frame = {;");
    const { failed, printed } = await check(lesson, "--out", folder);
    assert.equal(failed, true);
    assert.match(printed, /sources: There are none/);
    assert.match(printed, /scene: .*scene\.mjs:1/);
  });

  test("a scene that breaks only in the light theme leaves the other pictures and problems", async () => {
    const lesson = await brokenCopy((copy) => { copy.scene = "./scene.mjs"; copy.sources = []; }, { folder });
    await writeFile(join(dirname(lesson), "scene.mjs"), `import * as ontology from ${JSON.stringify(fileURLToPath(new URL("../lessons/ontology/scene.mjs", import.meta.url)))};
      export const { frame, controls } = ontology;
      export function mount(canvas, context) {
        if (context.theme === "light") throw new Error("No light here.");
        return ontology.mount(canvas, context);
      }`);
    const { problems, pictures } = await checkLesson(lesson, { outFolder: await mkdtemp(join(folder, "out-")) });
    assert.deepEqual(problems.map(({ place }) => place), ["sources", "scene"]);
    assert.match(problems[1].message, /No light here/);
    assert.deepEqual(pictures.map((file) => basename(file)), [1, 2, 3, 4, 5, 6].map((step) => `step-${step}.dark.png`).concat("aside-1.dark.png", "aside-2.dark.png", "overview.dark.png"));
  });

  test("a number that counts up is read once it stands still, and a bare text can be thrown", async () => {
    const scene = (update) => `import * as ontology from ${JSON.stringify(fileURLToPath(new URL("../lessons/ontology/scene.mjs", import.meta.url)))};
      export const { frame, controls } = ontology;
      export function mount(canvas, context) {
        const scene = ontology.mount(canvas, context);
        let speed = 0;
        ${update}
      }`;
    const lesson = async (update) => {
      const file = await brokenCopy((copy) => { copy.scene = "./scene.mjs"; }, { folder });
      await writeFile(join(dirname(file), "scene.mjs"), scene(update));
      return (await checkLesson(file, { outFolder: await mkdtemp(join(folder, "out-")) })).problems.map(({ place, message }) => `${place}: ${message.split(".")[0]}`);
    };
    assert.deepEqual(await lesson(`return { ...scene, update(dt, sim) {
      speed += (2180 - speed) * (1 - Math.exp(-dt * 5));
      context.words.questions[0] = Math.round(speed) + " km/h";
      scene.update(dt, sim);
    } };`), ['step 1, picture: "2180" has no source']);
    assert.deepEqual(await lesson('return { ...scene, update(dt, sim) { if (sim.view === 5) throw "No data"; scene.update(dt, sim); } };'), ["step 6, picture: No data"]);
  });

  test("codes the scene draws by itself have to be explained", async () => {
    assert.deepEqual(await problemsOf((lesson) => {
      delete lesson.abbreviations["K-4711"];
      lesson.words.waiting = "GPU: {customers}";
      lesson.invented = lesson.invented.filter((words) => words !== "130");
    }), [
      'step 1, picture: "K-4711" is not explained. Say what it means when it first appears, and put those words under abbreviations.',
      'step 6, picture: "GPU" is not explained. Say what it means when it first appears, and put those words under abbreviations.',
      'step 1, picture: "130" has no source. Say it in a sentence that has one, name one for the whole picture under pictureSource, or put the words under invented if they are made up, under names if they are a name.',
    ]);
  });

  for (const language of ["de", "en"]) {
    test(`the ontology lesson passes, with a picture of every step in dark and light: ${language}`, async () => {
      const started = Date.now();
      const out = await mkdtemp(join(folder, "out-"));
      const { failed, printed } = await check(lessonFile(language), "--out", out);
      assert.ok(Date.now() - started < 60000, "in under a minute");

      assert.equal(failed, false, printed);
      const pictures = join(out, `ontology.${language}.pictures`);
      assert.match(printed, /no problems/);
      assert.ok(printed.includes(pictures), "it says where the pictures are");
      assert.match(printed, /"(statt Pumpe 7|instead of pump 7)" explains EQ-07/, "it shows the explanations for the author to judge");
      const files = await readdir(pictures);
      const places = ["aside-1", "aside-2", "overview", ...[1, 2, 3, 4, 5, 6].map((step) => `step-${step}`)];
      assert.deepEqual(files.sort(), places.flatMap((place) => [`${place}.dark.png`, `${place}.light.png`]));
      for (const file of files) assert.ok(showsScene(await readFile(join(pictures, file))), `${file} shows the scene`);
    });
  }

  test("the example of the instructions passes, drawn with the scene helper", async () => {
    const example = fileURLToPath(new URL("../skills/unfoldly/example/en.mjs", import.meta.url));
    const { problems, pictures } = await checkLesson(example, { outFolder: await mkdtemp(join(folder, "out-")) });
    assert.deepEqual(problems, []);
    assert.equal(pictures.length, 16);
  });

  test("on request there is a picture of every sentence, as the reader sees it while it is spoken", async () => {
    const example = fileURLToPath(new URL("../skills/unfoldly/example/en.mjs", import.meta.url));
    const out = await mkdtemp(join(folder, "out-"));
    const { failed, printed } = await check(example, "--sentences", "--out", out);
    assert.equal(failed, false, printed);
    const pictures = join(out, "lever.en.pictures");
    const files = (await readdir(pictures)).filter((file) => file.includes("sentence"));
    assert.deepEqual(files.sort(), [[1, 2], [2, 2], [3, 2], [4, 2], [5, 2]].flatMap(([step, count]) => Array.from({ length: count }, (_, i) => `step-${step}.sentence-${i + 1}.dark.png`))
      .concat([1, 2].flatMap((aside) => [`aside-${aside}.sentence-1.dark.png`, `aside-${aside}.sentence-2.dark.png`])).sort());
    const [first, second] = await Promise.all([1, 2].map((i) => readFile(join(pictures, `step-2.sentence-${i}.dark.png`))));
    assert.notDeepEqual(first, second, "another sentence is bright");
  });

  test("a broken copy fails on each point", async () => {
    const { failed, printed } = await check(await brokenCopy((lesson) => {
      lesson.steps[1][0].focus = ["valve"];
      lesson.steps[2][0].show = { view: 1, zoom: 3 };
      lesson.steps[3][0].text = Array.from({ length: 26 }, () => "Word").join(" ");
      lesson.steps[3][1].text = "The GPU is 40 times faster.";
      lesson.sources = [];
    }, { folder }), "--out", await mkdtemp(join(folder, "out-")));

    assert.equal(failed, true);
    for (const problem of [
      /step 2, sentence 1: .*"valve"/, /step 3, sentence 1: .*"zoom"/, /step 3: .*same as in step 2/, /step 4, sentence 1: .*26 words/,
      /step 4, sentence 2: "GPU"/, /sources: There are none/, /step 4, sentence 2: "40" has no source/,
    ]) assert.match(printed, problem);
    assert.match(printed, /7 problems/);
  });
});
