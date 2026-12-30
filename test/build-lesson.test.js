import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildLesson } from "../src/build/build-lesson.js";
import { brokenCopy } from "./fixtures/broken-copy.js";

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
