// Opens a lesson in Chrome, usually the one about ontologies, through the same commands a session uses.
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { buildLesson } from "../src/build/build-lesson.js";
import { cacheFolder } from "../src/cache-folder.js";
import { openChrome } from "../src/chrome.js";
import { loadLanguage } from "../src/languages.js";
import { speakToFile } from "../src/speech/voice.js";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const CLI = join(ROOT, "src", "cli.js");
const SHOTS = join(ROOT, "shots");
const CONNECTION = "open-lesson.json";
const WAV_HEADER = 44;
const WIDE = { width: 1280, height: 800 };

export const rest = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A cache of its own with the models of the real one, so that a lesson the author has open stays connected. */
async function separateCache(folder) {
  const real = cacheFolder();
  await mkdir(join(real, "parakeet-v3-int8"), { recursive: true });
  for (const entry of await readdir(real)) {
    if (entry !== CONNECTION) await symlink(join(real, entry), join(folder, entry), "junction");
  }
}

/** Chrome reads a fake microphone only as 48 kHz stereo. The voice program writes 24 kHz mono, 16 bit. */
function toMicrophoneWav(wav) {
  const COPIES = 4, RATE = 48000, FRAME = 4;
  const samples = wav.subarray(WAV_HEADER);
  const out = Buffer.alloc(WAV_HEADER + samples.length * COPIES);
  wav.copy(out, 0, 0, WAV_HEADER);
  out.writeUInt32LE(out.length - 8, 4);
  out.writeUInt16LE(2, 22);
  out.writeUInt32LE(RATE, 24);
  out.writeUInt32LE(RATE * FRAME, 28);
  out.writeUInt16LE(FRAME, 32);
  out.writeUInt32LE(samples.length * COPIES, 40);
  for (let i = 0; i < samples.length; i += 2) {
    for (let copy = 0; copy < COPIES; copy++) out.writeInt16LE(samples.readInt16LE(i), WAV_HEADER + i * COPIES + copy * 2);
  }
  return out;
}

export async function prepareLesson(language, source = join(ROOT, "test", "lessons", "ontology", `${language}.mjs`)) {
  const folder = await mkdtemp(join(tmpdir(), "unfoldly-browser-"));
  const file = await buildLesson(source, { outFolder: folder });
  await mkdir(SHOTS, { recursive: true });

  const lesson = {
    file,
    /** Opens the lesson in a session of its own. `ended` resolves when the page is closed and the command is over. */
    openSession: async () => {
      const cache = await mkdtemp(join(folder, "cache-"));
      await separateCache(cache);
      const env = { ...process.env, UNFOLDLY_CACHE: cache };
      const opened = spawn(process.execPath, [CLI, "open", file, "--no-browser"], { env, stdio: ["ignore", "pipe", "inherit"] });
      const ended = new Promise((resolve) => opened.once("exit", resolve));
      const address = await Promise.race([
        new Promise((resolve) => opened.stdout.once("data", (data) => resolve(String(data).trim()))),
        ended.then(() => assert.fail("The lesson did not open.")),
      ]);
      /** Runs a command to its end and returns what it printed. */
      const command = async (...args) => (await promisify(execFile)(process.execPath, [CLI, ...args], { env })).stdout.trim();
      return { address, ended, command };
    },
    spokenQuestion: async (text) => {
      const spoken = await loadLanguage(language);
      const recording = join(folder, "question.wav");
      await writeFile(recording, toMicrophoneWav(await readFile(await speakToFile(text, spoken.voices[0].id, spoken))));
      return recording;
    },
    /** A microphone in a room where nobody speaks. */
    silence: async () => {
      const recording = join(folder, "silence.wav");
      const speech = await readFile(await lesson.spokenQuestion("Ja."));
      await writeFile(recording, speech.fill(0, WAV_HEADER));
      return recording;
    },
    remove: () => rm(folder, { recursive: true, force: true }),
  };
  return lesson;
}

/** Opens an address in Chrome, runs the steps, and fails on any error the page reports, except for the expected ones. */
export async function browserPage(address, run, { viewport = WIDE, theme = "dark", microphone, expectedErrors = [], beforeStart = async () => {}, startButton = "#start" } = {}) {
  const browser = await openChrome([
    "--mute-audio",
    // As for a reader: no sound before the first click.
    "--autoplay-policy=document-user-activation-required",
    ...(microphone ? ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--disable-features=AudioServiceSandbox", `--use-file-for-fake-audio-capture=${microphone}%noloop`] : []),
  ]);
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: theme }]);
    await page.setViewport(viewport);
    await page.goto(address);
    await beforeStart(page);
    await page.click(startButton);
    await run({
      page,
      state: () => page.evaluate(() => globalThis.unfoldly.state()),
      until: (condition, timeout = 40000) => page.waitForFunction(condition, { timeout }),
      label: (id) => page.$eval(`#${id}`, (button) => button.getAttribute("aria-label")),
      shoot: (name) => page.screenshot({ path: join(SHOTS, `${name}.png`) }),
    });
    // Below the first line stands where it happened.
    assert.deepEqual(errors.map((error) => error.split("\n")[0]), expectedErrors, `the page reports no other errors: ${errors.join("\n")}`);
  } finally {
    await browser.close();
  }
}
