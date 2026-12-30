// Puts pictures beside each other on sheets, so that they can be compared at a glance.
import { readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { IN_ITS_OWN_WINDOW, withChromeAndFolder } from "./chrome-session.js";
import { LOOKS } from "./looks.js";

const COLUMNS_OF_SENTENCES = 3;
const SHEET_WIDTH = 1600;
// Whoever looks at a taller one sees it so much smaller that small labels cannot be read.
const TALLEST_SHEET = 2100;

/** Those pictures that were taken in this look. */
export const takenIn = ({ name }, files) => files.filter((file) => file.endsWith(`.${name}.png`));

/** Spreads the pictures of one look over as many sheets as it takes for none to get too tall. */
function sheetsOf(name, files, { columns, viewport }) {
  const rowHeight = (SHEET_WIDTH / columns) * (viewport.height / viewport.width);
  const most = columns * Math.max(1, Math.floor(TALLEST_SHEET / rowHeight));
  const count = Math.ceil(files.length / most);
  return Array.from({ length: count }, (_, i) => ({ sheet: i ? `${name}-${i + 1}` : name, columns, shown: files.slice(i * most, (i + 1) * most) }));
}

/** Joins pictures on one sheet, so that they can be compared at a glance. */
async function joinOnSheet(browser, files, { sheet, columns, picturesFolder, pageFolder }) {
  const path = join(picturesFolder, `${sheet}.png`);
  const page = join(pageFolder, `${sheet}.html`);
  const pictures = files.map((file) => `<img src="${pathToFileURL(file).href}">`).join("");
  await writeFile(page, `<style>body{margin:0;background:#888;display:grid;grid-template-columns:repeat(${columns},1fr);gap:8px}img{width:100%}</style>${pictures}`);
  const tab = await browser.newPage(IN_ITS_OWN_WINDOW);
  await tab.setViewport({ width: SHEET_WIDTH, height: 500 });
  await tab.goto(pathToFileURL(page).href);
  await tab.screenshot({ path, fullPage: true });
  return path;
}

export const joinOnSheets = (browser, sheets, folders) => Promise.all(sheets.map(({ shown, ...sheet }) => joinOnSheet(browser, shown, { ...sheet, ...folders })));

/** The sheets of a lesson or a chapter: how everything ends in each look, and every sentence. */
export const sheetsOfTellings = ({ files, sentenceFiles }) => [
  ...LOOKS.filter(({ columns }) => columns).flatMap((look) => sheetsOf(`overview.${look.name}`, takenIn(look, files), look)),
  ...sheetsOf(`sentences.${LOOKS[0].name}`, takenIn(LOOKS[0], sentenceFiles), { ...LOOKS[0], columns: COLUMNS_OF_SENTENCES }),
];

/** Puts the pictures all scenes of a tour end with on sheets in this folder, in place of those a check before has left there. Returns the sheets. */
export async function replaceOverviewOfTour(ends, { picturesFolder }) {
  if (!ends.length) return [];
  const earlier = (await readdir(picturesFolder)).filter((name) => /^overview\..+\.png$/.test(name));
  await Promise.all(earlier.map((name) => rm(join(picturesFolder, name))));
  const [look] = LOOKS;
  return withChromeAndFolder(async (pageFolder, open) => joinOnSheets(await open(), sheetsOf(`overview.${look.name}`, ends, look), { picturesFolder, pageFolder }));
}
