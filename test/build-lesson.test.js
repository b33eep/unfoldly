import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildLesson } from "../src/build/build-lesson.js";

const lessonFile = (path) => new URL(`../lessons/ontology/${path}`, import.meta.url);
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
