import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ORIGINAL = new URL("./tour/en.mjs", import.meta.url);

/**
 * Writes a copy of the tour about spring water that `change(tour, chapters)` has altered, and returns its file. `chapters` holds what is in the file of each
 * chapter, by its id. A scene can also be named as "./scenes.mjs#name": then `scenes` is the source of that file. With `home`, the folder of an earlier copy, it takes the place of that one.
 */
export async function tourCopy(change = () => {}, { folder = tmpdir(), scenes = "", home } = {}) {
  const tour = structuredClone((await import(ORIGINAL)).default);
  const chapters = {};
  for (const chapter of tour.chapters) {
    const original = new URL(chapter.file, ORIGINAL);
    chapters[chapter.id] = structuredClone((await import(original)).default);
    for (const scene of chapters[chapter.id].scenes) scene.scene = new URL(scene.scene, original).href;
    chapter.file = `./${chapter.id}.mjs`;
  }
  change(tour, chapters);
  home ??= await mkdtemp(join(folder, "unfoldly-tour-copy-"));
  const write = (name, content) => writeFile(join(home, name), `export default ${JSON.stringify(content)};`);
  await Promise.all(Object.entries(chapters).map(([id, chapter]) => write(`${id}.mjs`, chapter)));
  if (scenes) await writeFile(join(home, "scenes.mjs"), `import { defineFlatScene } from "unfoldly/flat";\n${scenes}`);
  await write("tour.mjs", tour);
  return join(home, "tour.mjs");
}
