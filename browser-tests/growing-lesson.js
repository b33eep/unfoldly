// An overview whose author makes its chapters one after the other, while the page may be open.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { prepareLesson } from "./browser-page.js";

const COMPLETE = new URL("../test/fixtures/deep-lesson/en.mjs", import.meta.url).href;
const FLAT = new URL("../test/fixtures/flat-lesson/en.mjs", import.meta.url).href;

/** Prepares the lesson with its first chapter. The others write one more into its source, as an author would. */
export async function prepareGrowingLesson() {
  const folder = await mkdtemp(join(tmpdir(), "unfoldly-growing-"));
  const source = join(folder, "en.mjs");
  const writeWith = (chapters) => writeFile(source, `import complete from ${JSON.stringify(COMPLETE)};
const inOrder = complete.deeper.toSorted((one, other) => one.step - other.step);
const withAddress = (entry) => ({ ...entry, lesson: new URL(entry.lesson, ${JSON.stringify(COMPLETE)}).href });
export default { ...complete, deeper: inOrder.slice(0, ${chapters}).map(withAddress) };
`);
  await writeWith(1);
  const prepared = await prepareLesson("en", source);
  return {
    ...prepared,
    addSecondChapter: () => writeWith(2),
    addFlatChapter: () => writeFile(source, `import complete from ${JSON.stringify(COMPLETE)};
const [first] = complete.deeper.toSorted((one, other) => one.step - other.step);
export default { ...complete, deeper: [{ ...first, lesson: new URL(first.lesson, ${JSON.stringify(COMPLETE)}).href }, { question: "How high is the water?", step: 2, lesson: ${JSON.stringify(FLAT)} }] };
`),
    /** Its scene breaks as soon as it is loaded. */
    addBrokenChapter: async () => {
      await writeFile(join(folder, "scene.mjs"), 'export const frame = {}, controls = [], mount = () => {}; throw new Error("No data.");');
      await writeFile(join(folder, "broken.mjs"), `import lesson from ${JSON.stringify(new URL("./block/en.mjs", COMPLETE).href)};
export default { ...lesson, id: "broken", scene: "./scene.mjs" };
`);
      await writeFile(source, `import complete from ${JSON.stringify(COMPLETE)};
const [first] = complete.deeper.toSorted((one, other) => one.step - other.step);
export default { ...complete, deeper: [{ question: "What breaks?", step: 1, lesson: "./broken.mjs" }, { ...first, lesson: new URL(first.lesson, ${JSON.stringify(COMPLETE)}).href }] };
`);
    },
    /** The arguments with which the session brings new chapters onto the page. */
    growCommand: ["grow", source, "--out", dirname(prepared.file)],
    remove: () => Promise.all([prepared.remove(), rm(folder, { recursive: true, force: true })]),
  };
}
