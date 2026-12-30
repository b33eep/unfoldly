// Prints the notes of a release: what the changelog says about its version. Refuses a tag that does not fit the version in the repository.
// Usage: node scripts/release-notes.js v0.2.0
import { readFile } from "node:fs/promises";

const REPOSITORY = "https://github.com/b33eep/unfoldly";
const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

const tag = process.argv[2] ?? "";
const version = tag.replace(/^v/, "");

for (const file of [".claude-plugin/plugin.json", "package.json", "package-lock.json"]) {
  const { version: written } = JSON.parse(await read(file));
  if (tag !== `v${written}`) throw new Error(`${file} says ${written}, and the tag is "${tag}".`);
}

const sections = (await read("CHANGELOG.md")).split(/^(?=## )/m);
const section = sections.find((text) => text.startsWith(`## [${version}] - `));
const notes = section?.split("\n").slice(1).join("\n").trim();
if (!notes) throw new Error(`CHANGELOG.md says nothing about ${version}.`);

// GitHub shows each line break of the notes, so an entry becomes one line.
const inOneLine = notes.replace(/\r?\n +(?![ *-])/g, " ");
// Notes are not shown beside the files, so a link to one needs its whole address.
console.log(inOneLine.replace(/\]\((?!https?:|#)([^)]+)\)/g, `](${REPOSITORY}/blob/${tag}/$1)`));
