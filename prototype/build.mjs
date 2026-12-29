// Baut aus einer Lektion eine einzelne HTML-Datei mit Bild, Text und Stimme.
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { VOICES, voiceBeats } from "./voice.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE = join(homedir(), ".claude", "skills", "visualize");
const { build } = createRequire(join(ENGINE, "package.json"))("esbuild");

// `</script>` in den Daten würde den Block vorzeitig beenden.
const safeJson = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");

async function bundle(entry) {
  const result = await build({
    entryPoints: [entry], bundle: true, minify: true, write: false, format: "iife", target: "es2022",
    nodePaths: [join(ENGINE, "node_modules")], logLevel: "error",
  });
  return result.outputFiles[0].text.replaceAll("</script", "<\\/script");
}

/** Vertont alle Szenen in einem Zug, damit nicht jede Szene eigene Prozesse startet. */
async function voiceScenes(scenes) {
  const spoken = await voiceBeats(scenes.flat());
  return scenes.map((scene) => spoken.splice(0, scene.length));
}

async function main([lessonPath]) {
  if (!lessonPath) throw new Error("Aufruf: node build.mjs lektionen/<name>.mjs");
  const file = resolve(lessonPath);
  const { default: lesson } = await import(pathToFileURL(file));
  const { scene: scenePath, ...content } = lesson;
  const [voiced, scene, player, page, style] = await Promise.all([
    voiceScenes([...lesson.steps, ...lesson.asides.map((aside) => aside.beats)]),
    bundle(resolve(dirname(file), scenePath)),
    bundle(join(HERE, "src", "player.js")),
    readFile(join(HERE, "src", "page.html"), "utf8"),
    readFile(join(HERE, "src", "style.css"), "utf8"),
  ]);
  const steps = voiced.slice(0, lesson.steps.length);
  const asides = lesson.asides.map((aside, i) => ({ ...aside, beats: voiced[steps.length + i] }));
  const parts = { TITLE: lesson.title, STYLE: style, LESSON: safeJson({ ...content, voices: VOICES, steps, asides }), SCENE: scene, PLAYER: player };
  const html = page.replace(/\{\{([A-Z]+)\}\}/g, (_, name) => parts[name]);
  const target = join(HERE, "fertig", `${lesson.id}.html`);
  await writeFile(target, html);
  console.log(`${target} (${Math.round(html.length / 1024)} KB, Stimmen ${VOICES.join(" und ")})`);
}

main(process.argv.slice(2)).catch((error) => {
  console.error(`build: ${error.message}`);
  process.exitCode = 1;
});
