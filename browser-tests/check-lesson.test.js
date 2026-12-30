import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkLesson } from "../src/check/check-lesson.js";
import { brokenCopy } from "../test/fixtures/broken-copy.js";
import { problemsOfScene } from "./small-scene.js";

const CLI = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const lessonFile = (language) => fileURLToPath(new URL(`../test/lessons/ontology/${language}.mjs`, import.meta.url));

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
const PNG_WIDTH_OFFSET = 16, PNG_HEIGHT_OFFSET = 20; // Where both stand in the file.
const showsScene = (file) => file.subarray(1, 4).toString() === "PNG" && file.length > SMALLEST_PICTURE;

// The limit is for all of them together, and only there to end a run that hangs.
describe("the check looks at the pictures", { concurrency: 3, timeout: 180000 }, () => {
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

  test("a scene that breaks while it is loaded is one problem", async () => {
    const lesson = await brokenCopy((copy) => { copy.scene = "./scene.mjs"; }, { folder });
    await writeFile(join(dirname(lesson), "scene.mjs"), 'export const frame = {}, controls = [], mount = () => {}; throw new Error("No data.");');
    const { problems } = await checkLesson(lesson, { outFolder: await mkdtemp(join(folder, "out-")) });
    assert.deepEqual(problems, [{ place: "scene", message: "No data." }]);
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
    await writeFile(join(dirname(lesson), "scene.mjs"), `import * as ontology from ${JSON.stringify(fileURLToPath(new URL("../test/lessons/ontology/scene.mjs", import.meta.url)))};
      export const { frame, controls } = ontology;
      export function mount(canvas, context) {
        if (context.theme === "light") throw new Error("No light here.");
        return ontology.mount(canvas, context);
      }`);
    const { problems, pictures } = await checkLesson(lesson, { outFolder: await mkdtemp(join(folder, "out-")) });
    assert.deepEqual(problems.map(({ place }) => place), ["sources", "scene"]);
    assert.match(problems[1].message, /No light here/);
    const withoutSentences = pictures.map((file) => basename(file)).filter((file) => !file.includes("sentence"));
    assert.deepEqual(withoutSentences, [
      ...["dark", "phone"].flatMap((look) => [...[1, 2, 3, 4, 5, 6].map((step) => `step-${step}`), "aside-1", "aside-2"].map((place) => `${place}.${look}.png`)),
      "overview.dark.png", "overview.phone.png",
    ]);
  });

  test("a number that counts up is read once it stands still, and a bare text can be thrown", async () => {
    const scene = (update) => `import * as ontology from ${JSON.stringify(fileURLToPath(new URL("../test/lessons/ontology/scene.mjs", import.meta.url)))};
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
    test(`the ontology lesson passes, with a picture of every step in dark, light and on a phone: ${language}`, async () => {
      const started = Date.now();
      const out = await mkdtemp(join(folder, "out-"));
      const { failed, printed } = await check(lessonFile(language), "--out", out);
      assert.ok(Date.now() - started < 60000, "in under a minute");

      assert.equal(failed, false, printed);
      const pictures = join(out, `ontology.${language}.pictures`);
      assert.match(printed, /no problems/);
      assert.ok(printed.includes(pictures), "it says where the pictures are");
      assert.match(printed, /"(statt Pumpe 7|instead of pump 7)" explains EQ-07/, "it shows the explanations for the author to judge");
      const files = (await readdir(pictures)).filter((file) => !file.includes("sentence"));
      const places = ["aside-1", "aside-2", "overview", ...[1, 2, 3, 4, 5, 6].map((step) => `step-${step}`)];
      assert.deepEqual(files.sort(), places.flatMap((place) => [`${place}.dark.png`, `${place}.light.png`, `${place}.phone.png`]));
      for (const file of files.filter((name) => !name.includes(".phone."))) assert.ok(showsScene(await readFile(join(pictures, file))), `${file} shows the scene`);
      const phone = await readFile(join(pictures, "step-1.phone.png"));
      assert.ok(phone.readUInt32BE(PNG_WIDTH_OFFSET) < phone.readUInt32BE(PNG_HEIGHT_OFFSET), "the phone is held upright");
    });
  }

  test("a picture that does not fit into the page is named for each size", async () => {
    const withFrame = async (change) => {
      const lesson = await brokenCopy((copy) => { copy.scene = "./scene.mjs"; }, { folder });
      await writeFile(join(dirname(lesson), "scene.mjs"), `import * as ontology from ${JSON.stringify(fileURLToPath(new URL("../test/lessons/ontology/scene.mjs", import.meta.url)))};
        export const { controls, mount } = ontology;
        export const frame = { ...ontology.frame, ${change} };`);
      const { problems } = await checkLesson(lesson, { outFolder: await mkdtemp(join(folder, "out-")) });
      return problems.map(({ place, message }) => `${place}: ${message}`);
    };
    const [tooNarrow, tooLow] = await Promise.all([withFrame("width: 9"), withFrame("height: 6.2")]);
    const WHAT_TO_DO = "Make the frame of the scene larger, move things inwards, or let them fade out.";
    assert.deepEqual(tooNarrow, [`step 1, picture: It is cut off on a phone, at the left and right edges, also in step 2, step 3, step 4, step 5, step 6, aside 1, aside 2. ${WHAT_TO_DO}`]);
    // The first picture has nothing at the top yet.
    assert.deepEqual(tooLow, [
      `step 1, picture: It is cut off in a wide window, at the bottom edge. ${WHAT_TO_DO}`,
      `step 2, picture: It is cut off in a wide window, at the top and bottom edges, also in step 3, step 4, step 5, step 6, aside 1, aside 2. ${WHAT_TO_DO}`,
    ]);
  });

  // On a phone this frame fills the page from side to side, and in a wide window there is room beside it.
  const PHONE_WIDE = { visibleHeight: 8, width: 14, height: 8 };
  const showIn = (views) => [[{ text: "This is a thing." }], views.map((view) => ({ text: "Here is more.", show: { view } }))];
  const cutOnAPhone = (place, edges) => `${place}: It is cut off on a phone, at the ${edges}. Make the frame of the scene larger, move things inwards, or let them fade out.`;

  test("what ends hard at the edge is cut off, also when it is dark and there for one sentence, and what fades out is not", async () => {
    assert.deepEqual(await problemsOfScene(`({ parts }) => {
      const plate = (color) => new THREE.Mesh(new THREE.BoxGeometry(17, 1, 1), new THREE.MeshBasicMaterial({ color }));
      const inDark = plate(0xd8d6d2), inLight = plate(0x101418);
      const fading = new THREE.Mesh(new THREE.PlaneGeometry(15, 1, 2, 1), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true }));
      const colours = Array.from({ length: 6 }, (_, i) => [1, 0.6, 0.4, i % 3 === 1 ? 1 : 0]).flat();
      fading.geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 4));
      const inFrame = new THREE.Mesh(new THREE.BoxGeometry(14, 1, 1), new THREE.MeshStandardMaterial());
      inFrame.position.y = -2;
      parts.thing.add(inFrame, inDark, inLight, fading);
      return ({ view }) => { inDark.visible = view === 1; inLight.visible = view === 2; fading.visible = view === 3; };
    }`, { frame: PHONE_WIDE, steps: showIn([1, 2, 3]) }), [cutOnAPhone("step 2, sentence 1", "left and right edges, also in step 2, sentence 2")]);
  });

  test("a name that lies beside the page is named, though nothing touches the edge", async () => {
    assert.deepEqual(await problemsOfScene(`({ parts, label }) => {
      const name = label("thing", "Name", { at: [8.2, 0, 0] });
      parts.thing.add(cube());
      return ({ view }) => name.show(view === 1);
    }`, { frame: PHONE_WIDE }), [cutOnAPhone("step 2, picture", "right edge")]);
  });

  const letTry = (text, trial) => [[{ text: "This is a thing." }], [{ text: "Here is more.", show: { view: 1 } }, { text, try: { control: "size", from: 1, to: 3, ...trial } }], [{ text: "That is it.", show: { view: 2 } }]];

  test("what the reader can try has to change the picture", async () => {
    const scene = (whatFollows) => `({ parts }) => {
      const thing = cube();
      parts.thing.add(thing);
      return ({ view, size }) => { thing.position.x = view; ${whatFollows} };
    }`;
    assert.deepEqual(await problemsOfScene(scene(""), { steps: letTry("How large is it?") }), ['step 2, sentence 2: Whatever the reader sets "size" to, the picture stays the same.']);
    assert.deepEqual(await problemsOfScene(scene("thing.rotation.x = size * 2 * Math.PI;"), { steps: letTry("How large is it?") }), [], "it may look the same at both ends and in the middle");
  });

  test("the picture is looked at from one end of the control to the other, also for what is written there and where it is cut off", async () => {
    assert.deepEqual(await problemsOfScene(`({ parts, label }) => {
      const thing = cube();
      parts.thing.add(thing);
      const name = label("thing", "GPU", { at: [0, 2, 0] });
      return ({ view, size }) => { thing.position.x = view; thing.scale.x = size > 1.9 && size < 2.15 ? 20 : 1; name.show(size === 3); };
    }`, { frame: PHONE_WIDE, steps: letTry("How large is it?") }), [
      'step 2, picture: "GPU" is not explained. Say what it means when it first appears, and put those words under abbreviations.',
      cutOnAPhone("step 2, sentence 2 with size at 1.94 and 2.06", "left and right edges"),
    ]);
  });

  test("a lesson with something to try passes, and there are pictures of what the reader can make of it", async () => {
    const out = await mkdtemp(join(folder, "out-"));
    const { failed, printed } = await check(fileURLToPath(new URL("../test/fixtures/trial-lesson/en.mjs", import.meta.url)), "--out", out);
    assert.equal(failed, false, printed);
    const files = (await readdir(join(out, "trial.en.pictures"))).filter((file) => file.startsWith("step-1.sentence-2"));
    assert.deepEqual(files.sort(), ["step-1.sentence-2.dark.png", ...[1, 3, 5, 7].map((i) => `step-1.sentence-2.try-${i}.dark.png`)]);
  });

  test("a scene that breaks in one sentence leaves the pictures of the others", async () => {
    const lesson = await brokenCopy((copy) => { copy.scene = "./scene.mjs"; copy.steps[1][0].show = { view: 99 }; copy.steps[1][1].show = { view: 1 }; }, { folder });
    await writeFile(join(dirname(lesson), "scene.mjs"), `import * as ontology from ${JSON.stringify(fileURLToPath(new URL("../test/lessons/ontology/scene.mjs", import.meta.url)))};
      export const { frame, controls } = ontology;
      export function mount(canvas, context) {
        const scene = ontology.mount(canvas, context);
        return { ...scene, update(dt, sim) { if (sim.view === 99) throw new Error("Not this one."); scene.update(dt, sim); } };
      }`);
    const { problems, pictures } = await checkLesson(lesson, { outFolder: await mkdtemp(join(folder, "out-")) });
    assert.deepEqual(problems.filter(({ message }) => /Not this one/.test(message)).map(({ place }) => place), ["step 2, picture"]);
    const names = pictures.map((file) => basename(file));
    assert.ok(!names.includes("step-2.sentence-1.dark.png"));
    for (const name of ["step-2.sentence-2.dark.png", "step-2.dark.png", "step-2.light.png"]) assert.ok(names.includes(name), `${name} is there`);
  });

  test("the flat example of the instructions passes", async () => {
    const example = fileURLToPath(new URL("../skills/unfoldly/example/flat/en.mjs", import.meta.url));
    const { failed, printed } = await check(example, "--out", await mkdtemp(join(folder, "out-")));
    assert.equal(failed, false, printed);
  });

  test("the example of the instructions passes, with a picture of every sentence as it is spoken, and all of them on one sheet", async () => {
    const example = fileURLToPath(new URL("../skills/unfoldly/example/en.mjs", import.meta.url));
    const out = await mkdtemp(join(folder, "out-"));
    const { failed, printed } = await check(example, "--out", out);
    assert.equal(failed, false, printed);
    assert.match(printed, /sentences\.dark\.png/, "it says where to look");
    assert.match(printed, /overview\.phone\.png/);
    const pictures = join(out, "lever.en.pictures");
    const files = (await readdir(pictures)).filter((file) => file.includes("sentence"));
    const everySentence = ["step-1", "step-2", "step-3", "step-4", "step-5", "aside-1", "aside-2"].flatMap((telling) => [1, 2].map((i) => `${telling}.sentence-${i}.dark.png`));
    assert.deepEqual(files.sort(), [...everySentence, "sentences.dark.png"].sort());
    const [first, second] = await Promise.all([1, 2].map((i) => readFile(join(pictures, `step-2.sentence-${i}.dark.png`))));
    assert.notDeepEqual(first, second, "another sentence is bright");
    assert.ok(showsScene(await readFile(join(pictures, "sentences.dark.png"))), "the sheet shows them");
  });

  test("a lesson with chapters passes, and the pictures of each one are in a folder of its own", async () => {
    const out = await mkdtemp(join(folder, "out-"));
    const { failed, printed } = await check(fileURLToPath(new URL("../test/fixtures/deep-lesson/en.mjs", import.meta.url)), "--out", out);
    assert.equal(failed, false, printed);
    for (const name of ["deep", "ontology", "block"]) {
      assert.ok(printed.includes(join(out, `${name}.en.pictures`)), `it says where the pictures of ${name} are`);
      assert.ok((await readdir(join(out, `${name}.en.pictures`))).includes("step-2.dark.png"), `${name} has pictures`);
    }
  });

  test("a chapter whose scene does not build leaves the pictures of the overview", async () => {
    const chapter = await brokenCopy((lesson) => { lesson.id = "broken"; lesson.scene = "./scene.mjs"; }, { folder });
    await writeFile(join(dirname(chapter), "scene.mjs"), "export const frame = {;");
    const overview = await brokenCopy(`(lesson) => { lesson.deeper = [{ question: "How does this part work?", step: 1, lesson: ${JSON.stringify(pathToFileURL(chapter).href)} }]; }`, { folder });
    const { problems, pictures } = await checkLesson(overview, { outFolder: await mkdtemp(join(folder, "out-")) });
    assert.deepEqual(problems.map(({ place }) => place), ["chapter 1 (broken), scene"]);
    assert.ok(pictures.some((file) => file.endsWith(join("ontology.en.pictures", "overview.phone.png"))));
  });

  test("the pictures of a long lesson are spread over several sheets, none of them taller than one can look at", async () => {
    const long = await brokenCopy((lesson) => { lesson.steps.push(...lesson.steps.slice(0, 3), ...lesson.steps.slice(0, 3)); }, { folder });
    const out = await mkdtemp(join(folder, "out-"));
    const { pictures } = await checkLesson(long, { outFolder: out });
    const sheets = pictures.filter((file) => /^(overview|sentences)/.test(basename(file)));
    assert.deepEqual(sheets.map((file) => basename(file)), [
      "overview.dark.png", "overview.dark-2.png", "overview.light.png", "overview.light-2.png", "overview.phone.png", "overview.phone-2.png",
      "sentences.dark.png", "sentences.dark-2.png", "sentences.dark-3.png",
    ]);
    for (const sheet of sheets) {
      const file = await readFile(sheet);
      assert.ok(file.readUInt32BE(PNG_HEIGHT_OFFSET) <= 1.35 * file.readUInt32BE(PNG_WIDTH_OFFSET), `${basename(sheet)} is not too tall`);
    }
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
