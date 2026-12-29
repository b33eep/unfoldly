import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildLesson } from "../src/build/build-lesson.js";

const ONTOLOGY = new URL("../lessons/ontology/lesson.mjs", import.meta.url);
const silentVoice = async (beats, { voices }) =>
  beats.map((beat) => ({ ...beat, audio: Object.fromEntries(voices.map(({ id }) => [id, `data:audio/wav;base64,${id}`])) }));

async function withEmptyHome(run) {
  const home = await mkdtemp(join(tmpdir(), "unfoldly-home-"));
  const { HOME, USERPROFILE } = process.env;
  Object.assign(process.env, { HOME: home, USERPROFILE: home });
  try {
    await run(home);
  } finally {
    Object.assign(process.env, { HOME, USERPROFILE });
    if (USERPROFILE === undefined) delete process.env.USERPROFILE;
    await rm(home, { recursive: true });
  }
}

const embeddedLesson = (html) => JSON.parse(html.match(/<script id="lesson" type="application\/json">(.*?)<\/script>/s)[1]);

test("the ontology lesson builds into one file with an empty home folder", () => withEmptyHome(async (home) => {
  const page = await buildLesson(ONTOLOGY, { outFolder: home, voice: silentVoice });

  assert.equal(page, join(home, "ontology.html"));
  const html = await readFile(page, "utf8");
  const { title, steps, voices } = embeddedLesson(html);
  assert.equal(title, "Wie eine KI mit einer Ontologie arbeitet");
  assert.equal(steps.length, 6);
  for (const { id } of voices) assert.ok(steps.flat().every((beat) => beat.audio[id].endsWith(id)), `every sentence speaks with ${id}`);
  assert.equal(html.match(/Permission is hereby granted/g).length, 2, "the licenses of Three.js and of the drawing engine are inside");
  assert.doesNotMatch(html, /<(?:script|link|img)[^>]+(?:src|href)="(?!data:)/, "nothing is loaded from elsewhere");
}));
