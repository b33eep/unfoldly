import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ontology = (path) => new URL(`../../lessons/ontology/${path}`, import.meta.url).href;

/** Writes a copy of the ontology lesson that `change` has altered, and returns its file. */
export async function brokenCopy(change, { language = "en", folder } = {}) {
  const file = join(await mkdtemp(join(folder ?? tmpdir(), "unfoldly-broken-")), "lesson.mjs");
  await writeFile(file, `import original from ${JSON.stringify(ontology(`${language}.mjs`))};
const lesson = { ...structuredClone(original), scene: ${JSON.stringify(ontology("scene.mjs"))} };
(${change})(lesson);
export default lesson;
`);
  return file;
}
