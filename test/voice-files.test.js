// Builds a small lesson with a voice whose download and program are stood in for. Unpacking and all files are real.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { access, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { buildLesson } from "../src/build/build-lesson.js";
import { createVoice } from "../src/speech/voice.js";
import { systemFor } from "../src/system.js";

const run = promisify(execFile);
const LESSON = new URL("./fixtures/invented-lesson.mjs", import.meta.url);
const LANGUAGES = new URL("./fixtures/languages/", import.meta.url);
const PROGRAM = systemFor().programFile("pocket-tts");
const VERSION = "pocket-tts-test";

/** An archive as the makers of the voice publish it: a folder with the program in it. */
async function packedProgram(folder) {
  await mkdir(join(folder, VERSION));
  await writeFile(join(folder, VERSION, PROGRAM), "the voice");
  // Inside its folder and with a bare name every tar understands it.
  await run("tar", ["-czf", `${VERSION}.tar.gz`, VERSION], { cwd: folder });
  return readFile(join(folder, `${VERSION}.tar.gz`));
}

async function withVoice(use) {
  const folder = await mkdtemp(join(tmpdir(), "unfoldly voice-"));
  const cache = join(folder, "cache");
  const before = process.env.UNFOLDLY_CACHE;
  process.env.UNFOLDLY_CACHE = cache;
  try {
    const packed = await packedProgram(folder);
    const world = { download: packed, downloads: 0, speak: (file) => writeFile(file, "RIFF spoken"), compress: async () => { throw new Error("no ffmpeg"); } };
    const newVoice = () => createVoice({
      archive: { name: `${VERSION}.tar.gz`, sha256: createHash("sha256").update(packed).digest("hex") },
      fetch: async () => { world.downloads += 1; return new Response(world.download); },
      run: async (program, args, options) => {
        if (basename(program) === PROGRAM) {
          world.environment = options?.env;
          return world.speak(args.at(-1), await readFile(program, "utf8"));
        }
        if (program === "ffmpeg") return world.compress(args.at(-1));
        const unpack = () => run(program, args);
        return world.unpack ? world.unpack(unpack, args.at(-1)) : unpack();
      },
    });
    // Each build has a voice of its own, like each command a reader starts.
    const build = () => buildLesson(LESSON, { outFolder: join(folder, "out"), languages: LANGUAGES, voice: newVoice().voiceBeats });
    await use({ world, build, cache, sentences: () => readdir(join(cache, "sentences")) });
  } finally {
    if (before === undefined) delete process.env.UNFOLDLY_CACHE;
    else process.env.UNFOLDLY_CACHE = before;
    await rm(folder, { recursive: true });
  }
}

test("the voice program is downloaded once and unpacked, and only what is needed later stays", () => withVoice(async ({ world, build, cache }) => {
  const html = await readFile(await build(), "utf8");
  assert.ok(html.includes(`data:audio/wav;base64,${Buffer.from("RIFF spoken").toString("base64")}`));
  await build();
  assert.equal(world.downloads, 1);
  assert.deepEqual((await readdir(cache)).sort(), [VERSION, "sentences"]);
  await access(join(cache, VERSION, PROGRAM));
}));

test("an unpacking that breaks off leaves no program that looks finished", () => withVoice(async ({ world, build, cache }) => {
  world.unpack = async (unpack, folder) => { await unpack(); await writeFile(join(folder, VERSION, PROGRAM), "half"); throw new Error("The disk is full."); };
  await assert.rejects(build(), /The disk is full/);
  assert.deepEqual(await readdir(cache), ["sentences"]);
  world.unpack = undefined;
  world.speak = async (file, program) => writeFile(file, `RIFF spoken by ${program}`);
  assert.ok((await readFile(await build(), "utf8")).includes(Buffer.from("RIFF spoken by the voice").toString("base64")));
}));

test("a sentence that breaks off is spoken again, and nothing half stays", () => withVoice(async ({ world, build, sentences }) => {
  const { speak } = world;
  world.speak = async (file) => { await writeFile(file, "RI"); throw new Error("The voice stopped."); };
  await assert.rejects(build(), /The voice stopped/);
  assert.deepEqual(await sentences(), []);
  world.speak = speak;
  await build();
  assert.equal((await sentences()).length, 1);
}));

test("without a working ffmpeg the page keeps the WAV, and nothing half stays", () => withVoice(async ({ world, build, sentences }) => {
  world.compress = async (file) => { await writeFile(file, "ID"); throw new Error("ffmpeg stopped."); };
  assert.match(await readFile(await build(), "utf8"), /data:audio\/wav/);
  assert.equal((await sentences()).length, 1);
}));

test("a download that is not the published one is never unpacked", () => withVoice(async ({ world, build, cache }) => {
  const { download } = world;
  world.download = "something else";
  await assert.rejects(build(), /does not match its checksum/);
  assert.deepEqual(await readdir(cache), ["sentences"]);
  world.download = download;
  await build();
  await access(join(cache, VERSION, PROGRAM));
}));

test("two commands that start at the same time both get their voice", () => withVoice(async ({ build, cache }) => {
  await Promise.all([build(), build()]);
  assert.deepEqual((await readdir(cache)).sort(), [VERSION, "sentences"]);
}));

test("a folder of the voice that has lost its program is replaced", () => withVoice(async ({ build, cache }) => {
  await mkdir(join(cache, VERSION), { recursive: true });
  await writeFile(join(cache, VERSION, "LICENSE"), "left from an earlier time");
  await build();
  assert.deepEqual(await readdir(join(cache, VERSION)), [PROGRAM]);
}));

test("the voice program reports nothing and does not use a login of the reader", () => withVoice(async ({ world, build, cache }) => {
  await build();
  const { HF_HUB_DISABLE_TELEMETRY, HF_HUB_DISABLE_IMPLICIT_TOKEN, UNFOLDLY_CACHE } = world.environment ?? {};
  assert.deepEqual([HF_HUB_DISABLE_TELEMETRY, HF_HUB_DISABLE_IMPLICIT_TOKEN], ["1", "1"]);
  assert.equal(UNFOLDLY_CACHE, cache, "the rest of the environment is kept");
}));
