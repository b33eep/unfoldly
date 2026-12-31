#!/usr/bin/env node
import { basename, dirname } from "node:path";
import { parseArgs } from "node:util";
import { buildLesson } from "./build/build-lesson.js";
import { checkLesson } from "./check/check-lesson.js";
import { loadLanguage } from "./languages.js";
import { toBeats } from "./live/beats.js";
import { announceChapters, readConnection, sendAnswer, waitForQuestion } from "./live/connection.js";
import { openLesson } from "./live/open-lesson.js";
import { listenBack } from "./speech/listen-back.js";
import { voiceBeats } from "./speech/voice.js";
import { isTour } from "./tour.js";

const USAGE = `unfoldly build <lesson.mjs>… [--out <folder>]
unfoldly listen <lesson.mjs>… [--chapter <id>]
unfoldly check <lesson.mjs>… [--out <folder>] [--chapter <id>]
unfoldly open <page.html> [--no-browser]
unfoldly grow <lesson.mjs> [--out <folder>]
unfoldly wait
unfoldly send --say "A sentence. Another one." [--show '{"view":5}'] [--focus machine,pump]
unfoldly send --beats '[{"text":"…","show":{},"focus":[]}]'`;

const TEXT = { type: "string" };
const OPTIONS = { out: { ...TEXT, default: "dist" }, chapter: TEXT, say: TEXT, beats: TEXT, show: TEXT, focus: TEXT, "no-browser": { type: "boolean" } };

async function answer(options) {
  const language = await loadLanguage((await readConnection()).language);
  await sendAnswer(await voiceBeats(toBeats(options, language), language));
}

async function build(files, outFolder) {
  for (const file of files) console.log(await buildLesson(file, { outFolder }));
}

const AFTER_GROWING = {
  open: "The open page has the new chapters now.",
  silent: "The page is open and does not say whether it has the new chapters. Its file has them, and they are there once the reader loads the page again.",
  closed: "This page is not open. Its file has the new chapters.",
  elsewhere: "The page that was opened last has another file. If it is this lesson, run grow with --out and the folder of that page. If not, open this page again to see its new chapters.",
};

/** Builds a lesson again that has new chapters, and brings them onto its page if that is open. */
async function grow(file, outFolder) {
  const page = await buildLesson(file, { outFolder });
  console.log(page);
  console.log(AFTER_GROWING[await announceChapters(page)]);
}

/** A chapter of a lesson is a lesson itself. One of a tour knows neither its language nor its title, so it is named with the tour. */
async function requireTours(files) {
  for (const file of files) if (!(await isTour(file))) throw new Error(`${file} is no tour. --chapter names a chapter of a tour. That of a lesson has a file of its own to give in place of this one.`);
}

/** Speaks every sentence, turns it back into text, and names those that come back different. */
async function listen(files, onlyChapter) {
  for (const file of files) {
    const { count, differences } = await listenBack(file, { onlyChapter });
    for (const { voice, written, heard } of differences) console.log(`${voice}\n  written: ${written}\n  heard:   ${heard}`);
    console.log(`${file}: ${count - differences.length} of ${count} recordings match their text.`);
    if (differences.length) process.exitCode = 1;
  }
}

/** Names what keeps a lesson or a tour from being shown, asks what only its author can judge, and leaves a picture of every step or scene to look at. */
async function check(files, outFolder, onlyChapter) {
  const list = (found) => found.forEach(({ place, message }) => console.log(`  ${place}: ${message}`));
  for (const file of files) {
    const { problems, questions, pictures } = await checkLesson(file, { outFolder, onlyChapter });
    console.log(`${file}: ${problems.length || "no"} ${problems.length === 1 ? "problem" : "problems"}.`);
    list(problems);
    if (questions.length) console.log("Judge these yourself:");
    list(questions);
    if (pictures.length) console.log("Look at the pictures, this check cannot judge them:");
    for (const [folder, inFolder] of Map.groupBy(pictures, dirname)) {
      console.log(`  ${folder}: ${inFolder.map((picture) => basename(picture)).filter((name) => /^(overview|sentences)\./.test(name)).join(", ")}`);
    }
    if (problems.length) process.exitCode = 1;
  }
}

async function main(args) {
  const { positionals: [command, ...files], values } = parseArgs({ args, allowPositionals: true, options: OPTIONS });
  if (values.chapter !== undefined) await requireTours(files);
  if (command === "build" && files.length) await build(files, values.out);
  else if (command === "listen" && files.length) await listen(files, values.chapter);
  else if (command === "check" && files.length) await check(files, values.out, values.chapter);
  else if (command === "open" && files.length === 1) console.log(await openLesson(files[0], { showBrowser: !values["no-browser"] }));
  else if (command === "grow" && files.length === 1) await grow(files[0], values.out);
  else if (command === "wait") console.log(JSON.stringify(await waitForQuestion()));
  else if (command === "send" && (values.say || values.beats)) await answer(values);
  else throw new Error(`Usage:\n${USAGE}`);
}

main(process.argv.slice(2)).catch((error) => {
  console.error(`unfoldly: ${error.message}`);
  process.exitCode = 1;
});
