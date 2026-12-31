import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { buildLesson } from "../src/build/build-lesson.js";
import { brokenCopy } from "./fixtures/broken-copy.js";
import { tourCopy } from "./fixtures/tour-copy.js";

const lessonFile = (path) => new URL(`./lessons/ontology/${path}`, import.meta.url);
const silentVoice = async (beats, { voices }) =>
  beats.map((beat) => ({ ...beat, audio: Object.fromEntries(voices.map(({ id }) => [id, `data:audio/wav;base64,${id}`])) }));

async function withEmptyHome(run) {
  const home = await mkdtemp(join(tmpdir(), "unfoldly-home-"));
  const { HOME, USERPROFILE } = process.env;
  Object.assign(process.env, { HOME: home, USERPROFILE: home });
  try {
    await run(home);
  } finally {
    for (const [name, value] of Object.entries({ HOME, USERPROFILE })) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    await rm(home, { recursive: true });
  }
}

const embeddedTour = (html) => JSON.parse(html.match(/<script id="tour" type="application\/json">(.*?)<\/script>/s)[1]);
const embeddedLesson = (html) => JSON.parse(html.match(/<script id="lesson" type="application\/json">(.*?)<\/script>/s)[1]);

for (const [code, title] of [["de", "Wie eine KI mit einer Ontologie arbeitet"], ["en", "How an AI works with an ontology"]]) {
  test(`the ontology lesson builds into one file with an empty home folder: ${code}`, () => withEmptyHome(async (home) => {
    const page = await buildLesson(lessonFile(`${code}.mjs`), { outFolder: home, voice: silentVoice });

    assert.equal(page, join(home, `ontology.${code}.html`));
    const html = await readFile(page, "utf8");
    const lesson = embeddedLesson(html);
    assert.equal(lesson.title, title);
    assert.equal(lesson.steps.length, 6);
    for (const { id } of lesson.voices) assert.ok(lesson.steps.flat().every((beat) => beat.audio[id].endsWith(id)), `every sentence speaks with ${id}`);
    assert.equal(html.match(/Permission is hereby granted/g).length, 2, "the licenses of Three.js and of the drawing engine are inside");
    assert.doesNotMatch(html, /<(?:script|link|img)[^>]+(?:src|href)="(?!data:)/, "nothing is loaded from elsewhere");
  }));
}

test("a lesson and its chapters build into one file, each with its own pictures, voices and sources", () => withEmptyHome(async (home) => {
  const page = await buildLesson(new URL("./fixtures/deep-lesson/en.mjs", import.meta.url), { outFolder: home, voice: silentVoice });

  assert.deepEqual(await readdir(home), ["deep.en.html"]);
  const html = await readFile(page, "utf8");
  const overview = embeddedLesson(html);
  assert.equal(overview.title, "Why a stick can lift a stone");
  assert.deepEqual(overview.chapters.map(({ id, question, title }) => [id, question, title]), [
    ["block", "What does the block do?", "What the block does"],
    ["ontology", "How does a program find an answer?", "How an AI works with an ontology"],
  ], "in the order of the steps they go deeper into");
  const [block, ontology] = overview.chapters;
  assert.deepEqual([overview, block, ontology].map(({ steps, asides }) => [steps.length, asides.length]), [[2, 1], [2, 1], [6, 2]]);
  assert.deepEqual([overview, block, ontology].map(({ scene }) => scene), [0, 1, 2]);
  for (const { steps, asides } of [overview, block, ontology]) {
    const sentences = [...steps.flat(), ...asides.flatMap(({ beats }) => beats)];
    for (const { id } of overview.voices) assert.ok(sentences.every(({ audio }) => audio[id].endsWith(id)), `every sentence speaks with ${id}`);
  }
  assert.deepEqual([block.steps[1][0].text, block.asides[0].beats[0].text, block.words.block], ["The stick turns on it.", "No.", "Turning point"]);
  assert.equal(block.sources[0].title, "A book about blocks");
  assert.doesNotMatch(html, /<(?:script|link|img)[^>]+(?:src|href)="(?!data:)/, "nothing is loaded from elsewhere");
}));

test("a lesson with a flat scene builds into one file that brings its looks along and leaves the 3D library out", () => withEmptyHome(async (home) => {
  const page = await buildLesson(new URL("./fixtures/flat-lesson/en.mjs", import.meta.url), { outFolder: home, voice: silentVoice });

  const html = await readFile(page, "utf8");
  const scenes = html.match(/<script id="scenes">(.*?)<\/script>/s)[1];
  assert.match(scenes, /\.beside \{/, "a new chapter with a flat scene can come to a page that had none");
  assert.doesNotMatch(scenes, /WebGLRenderer/);
  assert.doesNotMatch(html, /<(?:script|link|img)[^>]+(?:src|href)="(?!data:)/, "nothing is loaded from elsewhere");
}));

test("a tour builds into one file: its chapters in order, their scenes, and every sentence with its voices", () => withEmptyHome(async (home) => {
  const page = await buildLesson(new URL("./fixtures/tour/en.mjs", import.meta.url), { outFolder: home, voice: silentVoice });

  assert.equal(page, join(home, "spring-water.en.html"));
  assert.deepEqual(await readdir(home), ["spring-water.en.html"]);
  const html = await readFile(page, "utf8");
  const { title, voices, chapters } = embeddedTour(html);
  assert.equal(title, "Where a spring gets its water");
  assert.deepEqual(chapters.map(({ id, title: name, scenes }) => [id, name, scenes.map((scene) => scene.id)]), [
    ["cloud", "Rain falls", ["drops", "ways"]],
    ["ground", "Down into the ground", ["stone", "clay"]],
    ["spring", "Out at the spring", ["glass"]],
  ]);
  const sentences = chapters.flatMap(({ scenes }) => scenes.flatMap((scene) => scene.sentences));
  assert.deepEqual([sentences.length, sentences[4].text, sentences.at(-1).text], [10, "One goes down.", "The glass is full."]);
  for (const { id } of voices) assert.ok(sentences.every(({ audio }) => audio[id].endsWith(id)), `every sentence speaks with ${id}`);
  assert.equal(chapters[1].sources[0].title, "A book about stones");
  assert.doesNotMatch(html, /<(?:script|link|img)[^>]+(?:src|href)="(?!data:)/, "nothing is loaded from elsewhere");
}));

test("a tour whose chapters cannot be told is refused with the reasons, and nothing is written", () => withEmptyHome(async (home) => {
  const chapter = async (name, scenes) => { await writeFile(join(home, name), `export default ${JSON.stringify({ scenes })};`); return `./${name}`; };
  const scene = { id: "drops", title: "Drops", scene: "./scenes.mjs#drops", sentences: [{ text: "It rains." }] };
  const chapters = [
    { id: "good", title: "Good", file: await chapter("good.mjs", [scene]) },
    { id: "gone", title: "Gone", file: "./gone.mjs" },
    { id: "empty", title: "Empty", file: await chapter("empty.mjs", []) },
    { title: "Nameless", file: await chapter("nameless.mjs", [{ ...scene, title: undefined }, { ...scene, id: "more", scene: undefined, sentences: [{ text: "It rains." }, {}] }]) },
    { id: "nowhere" },
  ];
  const tour = join(home, "tour.mjs");
  await writeFile(tour, `export default ${JSON.stringify({ id: "tour", language: "en", title: "Rain", chapters })};`);
  await assert.rejects(buildLesson(tour, { outFolder: join(home, "out"), voice: silentVoice }), {
    message: "The tour cannot be told.\n"
      + '  chapter 2 (gone): There is no file "./gone.mjs".\n'
      + "  chapter 3 (empty): It has no scenes.\n"
      + "  chapter 4: It has no id.\n"
      + "  chapter 4, scene 1: It has no title.\n"
      + "  chapter 4, scene 2: It has no scene.\n"
      + "  chapter 4, scene 2: Sentence 2 has no text.\n"
      + "  chapter 5 (nowhere): It has no title.\n"
      + "  chapter 5 (nowhere): It names no file.",
  });
  assert.ok(!(await readdir(home)).includes("out"));
}));

test("a tour builds with the chapters that are ready, and the others stand in it with their title and planned length", () => withEmptyHome(async (home) => {
  const tourWith = (change) => tourCopy((tour, chapters) => {
    for (const chapter of tour.chapters.slice(1)) Object.assign(chapter, { isBeingMade: true, minutes: 2 });
    // An agent is still writing it.
    chapters.ground.scenes[0].sentences = [];
    change?.(tour, chapters);
  }, { folder: home });
  const { chapters, waiting } = embeddedTour(await readFile(await buildLesson(await tourWith(), { outFolder: home, voice: silentVoice }), "utf8"));
  assert.deepEqual(chapters.map(({ id, title, number, inShortWay, minutes, scenes }) => [id, title, number, Boolean(inShortWay), minutes, scenes.length]), [
    ["cloud", "Rain falls", 1, true, undefined, 2], ["ground", "Down into the ground", 2, false, 2, 0], ["spring", "Out at the spring", 3, true, 2, 0],
  ]);
  assert.match(waiting.text, /still being made/);
  assert.ok(waiting.audio, "the voice can say it");

  const refused = async (change, reasons) => assert.rejects(buildLesson(await tourWith(change), { outFolder: home, voice: silentVoice }), { message: `The tour cannot be told.\n${reasons.map((reason) => `  ${reason}`).join("\n")}` });
  await refused(({ chapters: [, ground, spring] }) => { delete ground.minutes; spring.minutes = "2"; }, ["chapter 2 (ground)", "chapter 3 (spring)"].map((place) => `${place}: It is still being made, so it needs its planned minutes, a number.`));
  await refused(({ chapters: [cloud, ground] }) => { ground.id = "cloud"; delete ground.title; Object.assign(cloud, { isBeingMade: true, minutes: 1 }); }, [
    "tour: None of its chapters is ready.", "chapter 2 (cloud): Its id is taken by chapter 1.", "chapter 2 (cloud): It has no title.",
  ]);
}));

test("a finished tour can say too that a chapter is being made, for one may be added later", () => withEmptyHome(async (home) => {
  const { waiting } = embeddedTour(await readFile(await buildLesson(await tourCopy(() => {}, { folder: home }), { outFolder: home, voice: silentVoice }), "utf8"));
  assert.ok(waiting.audio);
}));

test("a page says which version of a tour it is", () => withEmptyHome(async (home) => {
  const versionOf = async (change) => embeddedTour(await readFile(await buildLesson(await tourCopy(change, { folder: home }), { outFolder: home, voice: silentVoice }), "utf8")).version;
  const first = await versionOf();
  assert.ok(first);
  assert.notEqual(await versionOf((_, { spring }) => { spring.scenes[0].sentences[0].text = "Here it runs out."; }), first);
}));

const OWN_MATERIAL = /<p class="own-material">This page is made from somebody’s own material\..*?<\/p>/;

test("the start of a tour says that it is made from material of one's own, also while only chapters without such a source are ready", () => withEmptyHome(async (home) => {
  const pageOf = async (change) => readFile(await buildLesson(await tourCopy(change, { folder: home }), { outFolder: home, voice: silentVoice }), "utf8");
  const costs = { title: "Costs of the well", file: "costs.csv", note: "Row 3" };
  assert.doesNotMatch(await pageOf(), OWN_MATERIAL);
  assert.match(await pageOf((tour) => { tour.isFromOwnMaterial = true; Object.assign(tour.chapters[1], { isBeingMade: true, minutes: 2 }); }), OWN_MATERIAL);
  assert.match(await pageOf((_, { ground }) => { ground.sources = [costs]; }), OWN_MATERIAL, "also when its author forgot to say so");
}));

test("the start of a short page says so too, for the lesson and for each of its chapters", () => withEmptyHome(async (home) => {
  const pageOf = async (change) => readFile(await buildLesson(await brokenCopy(change, { folder: home }), { outFolder: home, voice: silentVoice }), "utf8");
  assert.doesNotMatch(await pageOf("() => {}"), OWN_MATERIAL);
  assert.match(await pageOf("(lesson) => { lesson.isFromOwnMaterial = true; }"), OWN_MATERIAL);
  const chapter = await brokenCopy('(lesson) => { lesson.id = "costs"; lesson.sources = [{ title: "Costs", file: "costs.csv" }]; }', { folder: home });
  assert.match(await pageOf(`(lesson) => { lesson.deeper = [{ question: "What does it cost?", step: 1, lesson: ${JSON.stringify(pathToFileURL(chapter).href)} }]; }`), OWN_MATERIAL);
}));

test("of a file of one's own only the name gets into the page, never its folder", () => withEmptyHome(async (home) => {
  const file = await tourCopy((_, { cloud, ground }) => {
    cloud.sources = [{ title: "Costs", file: "/Users/robin/secret-client/costs.csv" }, { title: "Offer", file: "offer.pdf", url: "file:///Users/robin/secret-client/offer.pdf" }, { title: "Folder", file: "~/secret-client/tender/" }, { title: "Letter", file: "C:\\Users\\robin\\secret-client\\letter.pdf" }];
    ground.sources.push({ title: "Plan", file: "../secret-client/plan.docx" });
  }, { folder: home });
  const html = await readFile(await buildLesson(file, { outFolder: home, voice: silentVoice }), "utf8");
  const { chapters: [cloud, ground] } = embeddedTour(html);
  assert.deepEqual([...cloud.sources, ground.sources.at(-1)].map((source) => source.file), ["costs.csv", "offer.pdf", "tender", "letter.pdf", "plan.docx"]);
  assert.doesNotMatch(html, /secret-client/);

  const lesson = await brokenCopy('(copy) => { copy.sources.push({ title: "Costs", file: "~/secret-client/costs.csv" }); }', { folder: home });
  assert.doesNotMatch(await readFile(await buildLesson(lesson, { outFolder: home, voice: silentVoice }), "utf8"), /secret-client/);
}));

test("a scene that is not in its file stops a tour before anything is spoken", () => withEmptyHome(async (home) => {
  const file = join(home, "tour.mjs");
  await writeFile(join(home, "scenes.mjs"), "export const drops = {};");
  await writeFile(join(home, "chapter.mjs"), 'export default { scenes: [{ id: "drops", title: "Drops", scene: "./scenes.mjs#dropz", sentences: [{ text: "It rains." }] }] };');
  await writeFile(file, 'export default { id: "tour", language: "en", title: "Rain", chapters: [{ id: "rain", title: "Rain", file: "./chapter.mjs" }] };');
  let hasSpoken = false;
  await assert.rejects(buildLesson(file, { outFolder: home, voice: async (beats) => { hasSpoken = true; return beats; } }), /No matching export in ".*scenes\.mjs" for import "dropz"/);
  assert.equal(hasSpoken, false);
}));

test("a tour without a name of its own or without chapters is refused, also when nothing is wrong with its chapters", () => withEmptyHome(async (home) => {
  const file = join(home, "tour.mjs");
  await writeFile(file, 'export default { language: "en", chapters: [] };');
  await assert.rejects(buildLesson(file, { outFolder: home, voice: () => assert.fail("nothing is spoken before that is right") }), {
    message: "The tour cannot be told.\n  tour: It has no id.\n  tour: It has no title.\n  tour: It has no chapters.",
  });
}));

test("chapters that do not fit their overview are refused with the reasons, and nothing is written", () => withEmptyHome(async (home) => {
  const chapter = new URL("./fixtures/deep-lesson/block/en.mjs", import.meta.url).href;
  const lesson = await brokenCopy(`(copy) => { copy.deeper = [
    { question: "How does this part work?", step: 1, lesson: "${chapter}" },
    { question: "And this one?", step: 9, lesson: "${chapter}" },
    { question: "And that one?", step: 2, lesson: "./missing.mjs" },
  ]; }`, { folder: home });
  await assert.rejects(buildLesson(lesson, { outFolder: join(home, "out"), voice: silentVoice }), {
    message: "The chapters do not fit the lesson.\n"
      + "  chapter 2 (block): Its step has to be a number from 1 to 6, the step of the overview it goes deeper into.\n"
      + "  chapter 2 (block): Its id is taken by chapter 1.\n"
      + '  chapter 3: There is no file "./missing.mjs".',
  });
  assert.ok(!(await readdir(home)).includes("out"));
}));

test("a lesson can be built with nothing of its chapters but the questions that lead to them", () => withEmptyHome(async (home) => {
  const page = await buildLesson(new URL("./fixtures/deep-lesson/en.mjs", import.meta.url), { outFolder: home, voice: silentVoice, onlyListsChapters: true });
  const { chapters } = embeddedLesson(await readFile(page, "utf8"));
  assert.deepEqual(chapters, [{ id: 1, question: "What does the block do?" }, { id: 2, question: "How does a program find an answer?" }]);
}));

test("both languages tell the same story with the same pictures", async () => {
  const [german, english] = await Promise.all(["de.mjs", "en.mjs"].map(async (path) => (await import(lessonFile(path))).default));
  const pictures = ({ steps, asides }) => [...steps, ...asides.map(({ beats }) => beats)].map((beats) => beats.map(({ show, focus }) => ({ show, focus })));
  assert.deepEqual(pictures(english), pictures(german));
  assert.equal(english.scene, german.scene);
  assert.deepEqual(Object.keys(english.words), Object.keys(german.words));
});

test("a page in an invented language needs nothing but the folder of that language", () => withEmptyHome(async (home) => {
  const page = await buildLesson(new URL("./fixtures/invented-lesson.mjs", import.meta.url), {
    outFolder: home, voice: silentVoice, languages: new URL("./fixtures/languages/", import.meta.url),
  });
  const html = await readFile(page, "utf8");
  assert.match(html, /<html lang="qaa">/);
  assert.match(html, /<button id="next" type="button">Txen<\/button>/);
  const { words, voices, texts } = embeddedLesson(html);
  assert.deepEqual([words.machine, voices[0].name, texts.pause], ["Enihcam", "Alba", "Esuap"]);
}));
