// Lessons with a scene of a few lines, for what the scene helper draws and what the check sees of it.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after } from "node:test";
import { checkLesson } from "../src/check/check-lesson.js";
import { brokenCopy } from "../test/fixtures/broken-copy.js";

const TWO_STEPS = [[{ text: "This is a thing." }], [{ text: "Here it is near.", show: { view: 1 } }]];

/** What the check says about a lesson, usually of two steps with `view` 0 and 1, whose scene is `draw`: the source of a function for `defineScene`. */
export async function problemsOfScene(draw, { frame = { visibleHeight: 8, width: 12, height: 6.4 }, steps = TWO_STEPS } = {}) {
  const folder = await mkdtemp(join(tmpdir(), "unfoldly-scene-"));
  after(() => rm(folder, { recursive: true, force: true }));
  const lesson = await brokenCopy(`(copy) => Object.assign(copy, {
    scene: "./scene.mjs", start: { view: 0, size: 1 }, words: {}, parts: { thing: "The thing" }, controls: { view: "0 far, 1 near", size: "how large, 1 to 3" },
    steps: ${JSON.stringify(steps)}, asides: [],
    abbreviations: {}, invented: [], names: [], pictureSource: undefined, note: "", title: "A thing", sources: [{ title: "A book", url: "https://example.org" }],
  })`, { folder });
  await writeFile(join(dirname(lesson), "scene.mjs"), `import * as THREE from "three";
    import { defineScene } from "unfoldly/scene";
    export const controls = ["view", "size"];
    export const frame = ${JSON.stringify(frame)};
    const cube = () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    const meshesIn = (group) => { const meshes = []; group.traverse((piece) => { if (piece.isMesh) meshes.push(piece); }); return meshes; };
    export const mount = defineScene({ frame, camera: { position: [0, 3, 15], target: [0, 0, 0] }, parts: { thing: "teal" } }, ${draw});`);
  const { problems } = await checkLesson(lesson, { outFolder: await mkdtemp(join(folder, "out-")) });
  return problems.map(({ place, message }) => `${place}: ${message}`);
}
