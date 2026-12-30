import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { inOrderOfSteps, loadAndRequireFittingChapters } from "../chapters.js";
import { loadLesson, tellings } from "../lesson.js";
import { voiceBeats } from "../speech/voice.js";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const PLAYER = join(ROOT, "src", "player");
const DRAWING_ENGINE = join(ROOT, "vendor", "visualize");

const escapeHtml = (text) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
// `</script>` inside the data would end the block early.
const safeJson = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");

const BUNDLE = { bundle: true, minify: true, write: false, format: "iife", target: "es2022", logLevel: "error" };

/**
 * Everything that draws, as a script of its own: an open page can take the scene of a new chapter from it, and go on telling.
 * It leaves the global `unfoldlyScenes`, whose `scenes` has one for each lesson.
 */
async function bundleScenes(sceneFiles) {
  const [threeLicense, engineLicense] = await Promise.all([
    readFile(join(ROOT, "node_modules", "three", "LICENSE"), "utf8"),
    readFile(join(DRAWING_ENGINE, "LICENSE"), "utf8"),
  ]);
  // By name, so that a scene that lacks one of them does not build.
  const imports = sceneFiles.map((file, i) => `import { controls as controls${i}, frame as frame${i}, mount as mount${i} } from ${JSON.stringify(file)};`);
  const list = sceneFiles.map((_, i) => `{ controls: controls${i}, frame: frame${i}, mount: mount${i} }`);
  const result = await build({
    ...BUNDLE,
    stdin: { contents: `${imports.join("\n")}\nexport const scenes = [${list.join(", ")}];`, resolveDir: ROOT },
    globalName: "unfoldlyScenes",
    alias: {
      "unfoldly/drawing": join(ROOT, "src", "drawing", "engine.js"),
      "unfoldly/vendored-engine": join(DRAWING_ENGINE, "src", "studio", "engine-a.ts"),
      "unfoldly/scene": join(ROOT, "src", "drawing", "scene.js"),
      "unfoldly/flat": join(ROOT, "src", "drawing", "flat.js"),
    },
    loader: { ".css": "text" },
    // A scene may live outside this folder and still draw with the same Three.js.
    nodePaths: [join(ROOT, "node_modules")],
    banner: { js: `/*! Three.js\n${threeLicense}*/\n/*! Visualize, the drawing engine in this page\n${engineLicense}*/` },
  });
  return result.outputFiles[0].text;
}

async function bundlePlayer() {
  const result = await build({ ...BUNDLE, entryPoints: [join(PLAYER, "player.js")] });
  return result.outputFiles[0].text;
}

/** Voices several lessons in one go, so that together they run no more processes at once than one lesson. */
async function voiceLessons(lessons, voice, language) {
  const voiced = await voice(lessons.flatMap(tellings).flat(), language);
  let taken = 0;
  const next = ({ length }) => voiced.slice(taken, (taken += length));
  return lessons.map((lesson) => {
    const steps = lesson.steps.map(next);
    return { ...lesson, steps, asides: lesson.asides.map((aside) => ({ ...aside, beats: next(aside.beats) })) };
  });
}

/**
 * Builds a lesson and its chapters into one HTML file that works offline, and returns the path of that file. With `onlyListsChapters`
 * it holds the questions that lead to the chapters, and not the chapters themselves.
 */
export async function buildLesson(lessonFile, { outFolder, voice = voiceBeats, languages, onlyListsChapters = false }) {
  const lessons = onlyListsChapters ? [await loadLesson(lessonFile, { languages })] : await loadAndRequireFittingChapters(lessonFile, { languages });
  const [{ lesson, language }] = lessons;

  const [voiced, scenes, player, page, style] = await Promise.all([
    voiceLessons(lessons.map((loaded) => loaded.lesson), voice, language),
    bundleScenes(lessons.map(({ scene }) => fileURLToPath(scene))),
    bundlePlayer(),
    readFile(join(PLAYER, "page.html"), "utf8"),
    readFile(join(PLAYER, "style.css"), "utf8"),
  ]);
  const { texts, voices, credits } = language;
  const [overview, ...built] = voiced.map((told, i) => ({ ...told, scene: i, deeper: undefined }));
  const chapters = onlyListsChapters ? inOrderOfSteps(lesson.deeper).map(({ question }, i) => ({ id: i + 1, question })) : built;

  const blocks = { STYLE: style, SCENES: scenes, PLAYER: player, LESSON: safeJson({ ...overview, texts, voices, credits, chapters }) };
  const words = { ...texts, language: language.code, title: lesson.title };
  const html = page.replace(/\{\{(\w+)\}\}/g, (_, name) => blocks[name] ?? escapeHtml(words[name]));

  await mkdir(outFolder, { recursive: true });
  const target = join(outFolder, `${lesson.id}.${language.code}.html`);
  // In one go: a server that has this page open may read it at any moment.
  const partial = `${target}.${randomUUID()}`;
  try {
    await writeFile(partial, html);
    await rename(partial, target);
  } finally {
    await rm(partial, { force: true });
  }
  return target;
}
