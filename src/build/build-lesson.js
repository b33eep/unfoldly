import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { loadLanguage } from "../languages.js";
import { voiceBeats } from "../speech/voice.js";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const PLAYER = join(ROOT, "src", "player");
const DRAWING_ENGINE = join(ROOT, "vendor", "visualize");

const escapeHtml = (text) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
// `</script>` inside the data would end the block early.
const safeJson = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");

async function bundlePlayer(sceneFile) {
  const [threeLicense, engineLicense] = await Promise.all([
    readFile(join(ROOT, "node_modules", "three", "LICENSE"), "utf8"),
    readFile(join(DRAWING_ENGINE, "LICENSE"), "utf8"),
  ]);
  const result = await build({
    entryPoints: [join(PLAYER, "player.js")],
    alias: { "lesson-scene": sceneFile, "unfoldly/drawing": join(DRAWING_ENGINE, "src", "studio", "engine-a.ts") },
    // A scene may live outside this folder and still draw with the same Three.js.
    nodePaths: [join(ROOT, "node_modules")],
    banner: { js: `/*! Three.js\n${threeLicense}*/\n/*! Visualize, the drawing engine in this page\n${engineLicense}*/` },
    bundle: true, minify: true, write: false, format: "iife", target: "es2022", logLevel: "error",
  });
  return result.outputFiles[0].text;
}

/** Voices everything in one go, so that not every scene starts processes of its own. */
async function voiceScenes(scenes, voice, language) {
  const voiced = await voice(scenes.flat(), language);
  let taken = 0;
  return scenes.map((scene) => voiced.slice(taken, (taken += scene.length)));
}

/** Builds a lesson into one HTML file that works offline, and returns the path of that file. */
export async function buildLesson(lessonFile, { outFolder, voice = voiceBeats, languages }) {
  const file = lessonFile instanceof URL ? lessonFile : pathToFileURL(resolve(lessonFile));
  const { default: lesson } = await import(file);
  const { scene, ...content } = lesson;
  const language = await loadLanguage(lesson.language, { folder: languages });

  const [voiced, player, page, style] = await Promise.all([
    voiceScenes([...lesson.steps, ...lesson.asides.map((aside) => aside.beats)], voice, language),
    bundlePlayer(fileURLToPath(new URL(scene, file))),
    readFile(join(PLAYER, "page.html"), "utf8"),
    readFile(join(PLAYER, "style.css"), "utf8"),
  ]);
  const { texts, voices, credits } = language;
  const steps = voiced.slice(0, lesson.steps.length);
  const asides = lesson.asides.map((aside, i) => ({ ...aside, beats: voiced[steps.length + i] }));

  const blocks = { STYLE: style, PLAYER: player, LESSON: safeJson({ ...content, texts, voices, credits, steps, asides }) };
  const words = { ...texts, language: language.code, title: lesson.title };
  const html = page.replace(/\{\{(\w+)\}\}/g, (_, name) => blocks[name] ?? escapeHtml(words[name]));

  await mkdir(outFolder, { recursive: true });
  const target = join(outFolder, `${lesson.id}.${language.code}.html`);
  await writeFile(target, html);
  return target;
}
