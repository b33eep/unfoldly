// Puts a page together: one HTML file with its looks, its scenes, its player and what it tells.
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const PLAYER = join(ROOT, "src", "player");
const DRAWING_ENGINE = join(ROOT, "vendor", "visualize");

const escapeHtml = (text) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
// `</script>` inside the data would end the block early.
const safeJson = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");

const BUNDLE = { bundle: true, minify: true, write: false, format: "iife", target: "es2022", logLevel: "error" };

/** The three parts of a scene by name, so that a file that lacks one of them does not build. An address that ends in "#stone" means what the file exports under that name. */
function importOf(scene, i) {
  const file = JSON.stringify(fileURLToPath(scene)), name = decodeURIComponent(scene.hash.slice(1));
  if (name) return { statement: `import { ${JSON.stringify(name)} as scene${i} } from ${file};`, value: `scene${i}` };
  return {
    statement: `import { controls as controls${i}, frame as frame${i}, mount as mount${i} } from ${file};`,
    value: `{ controls: controls${i}, frame: frame${i}, mount: mount${i} }`,
  };
}

/**
 * Everything that draws, as a script of its own: an open page can take the scene of a new chapter from it, and go on telling.
 * It leaves the global `unfoldlyScenes`, whose `scenes` are in the order of these addresses.
 */
async function bundleScenes(addresses) {
  const [threeLicense, engineLicense] = await Promise.all([
    readFile(join(ROOT, "node_modules", "three", "LICENSE"), "utf8"),
    readFile(join(DRAWING_ENGINE, "LICENSE"), "utf8"),
  ]);
  const imports = addresses.map(importOf);
  const result = await build({
    ...BUNDLE,
    stdin: { contents: `${imports.map(({ statement }) => statement).join("\n")}\nexport const scenes = [${imports.map(({ value }) => value).join(", ")}];`, resolveDir: ROOT },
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

async function bundlePlayer(name) {
  const result = await build({ ...BUNDLE, entryPoints: [join(PLAYER, name)] });
  return result.outputFiles[0].text;
}

/** In one go: a server that has this page open may read it at any moment. */
async function writeInOneGo(target, html) {
  const partial = `${target}.${randomUUID()}`;
  try {
    await writeFile(partial, html);
    await rename(partial, target);
  } finally {
    await rm(partial, { force: true });
  }
}

/**
 * `kind` names the page, its looks and its player in `src/player`. `tell()` returns everything the player reads from the page, which adds the `version` of all that. It is
 * called only once the scenes are bundled, so that nothing is spoken for a scene that does not build. `scenes` are the addresses of what draws, and `words` what the page says before its player runs. Returns the path of the file.
 */
export async function writePage({ kind, tell, scenes, words, outFolder, name }) {
  const drawing = await bundleScenes(scenes);
  const [told, player, page, base, looks] = await Promise.all([
    tell(),
    bundlePlayer(`${kind}.js`),
    readFile(join(PLAYER, `${kind}.html`), "utf8"),
    readFile(join(PLAYER, "base.css"), "utf8"),
    readFile(join(PLAYER, `${kind}.css`), "utf8"),
  ]);
  const version = createHash("sha256").update(drawing).update(JSON.stringify(told)).digest("base64url");
  const blocks = { STYLE: base + looks, SCENES: drawing, PLAYER: player, TOLD: safeJson({ ...told, version }) };
  const html = page.replace(/\{\{(\w+)\}\}/g, (_, block) => blocks[block] ?? escapeHtml(words[block]));

  await mkdir(outFolder, { recursive: true });
  const target = join(outFolder, name);
  await writeInOneGo(target, html);
  return target;
}
