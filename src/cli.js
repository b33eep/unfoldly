#!/usr/bin/env node
import { parseArgs } from "node:util";
import { buildLesson } from "./build/build-lesson.js";
import { loadLanguage } from "./languages.js";
import { toBeats } from "./live/beats.js";
import { readConnection, sendAnswer, waitForQuestion } from "./live/connection.js";
import { openLesson } from "./live/open-lesson.js";
import { voiceBeats } from "./speech/voice.js";

const USAGE = `unfoldly build <lesson.mjs> [--out <folder>]
unfoldly open <page.html> [--no-browser]
unfoldly wait
unfoldly send --say "A sentence. Another one." [--show '{"view":5}'] [--focus machine,pump]
unfoldly send --beats '[{"text":"…","show":{},"focus":[]}]'`;

const TEXT = { type: "string" };
const OPTIONS = { out: { ...TEXT, default: "dist" }, say: TEXT, beats: TEXT, show: TEXT, focus: TEXT, "no-browser": { type: "boolean" } };

async function answer(options) {
  const language = await loadLanguage((await readConnection()).language);
  await sendAnswer(await voiceBeats(toBeats(options), language));
}

async function main(args) {
  const { positionals: [command, file], values } = parseArgs({ args, allowPositionals: true, options: OPTIONS });
  if (command === "build" && file) console.log(await buildLesson(file, { outFolder: values.out }));
  else if (command === "open" && file) console.log(await openLesson(file, { showBrowser: !values["no-browser"] }));
  else if (command === "wait") console.log(JSON.stringify(await waitForQuestion()));
  else if (command === "send" && (values.say || values.beats)) await answer(values);
  else throw new Error(`Usage:\n${USAGE}`);
}

main(process.argv.slice(2)).catch((error) => {
  console.error(`unfoldly: ${error.message}`);
  process.exitCode = 1;
});
