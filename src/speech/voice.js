// Speaks sentences with Pocket TTS by Kyutai, on this machine.
// The first run downloads the program (7 MB) and the model of the language (about 200 MB).
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { access, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { cacheFolder } from "../cache-folder.js";

const run = promisify(execFile);
const RELEASE = "https://github.com/kyutai-labs/pocket-tts/releases/download/v4.0.2";
const PROGRAM_VERSION = "4.0.1";
const PROGRAMS = {
  "darwin-arm64": { archive: "pocket-tts-4.0.1-aarch64-apple-darwin.tar.gz", sha256: "49136e651701f95d086f34de2c92e3708df884bd5c9607f3f56bfef786c77ba2" },
  "darwin-x64": { archive: "pocket-tts-4.0.1-x86_64-apple-darwin.tar.gz", sha256: "b981df4ecf249652e045f746dd025d5412c5e58aa18c50e3a936b5d1e50a4a6b" },
  "win32-x64": { archive: "pocket-tts-4.0.1-x86_64-pc-windows-msvc.zip", sha256: "db301fa2fc146f9e7c05a2e14338ff7080cd0a6fd0611a7e80d3915f33726623" },
  "linux-x64": { archive: "pocket-tts-4.0.1-x86_64-unknown-linux-gnu.tar.gz", sha256: "f89e1d3c85d5290796eb732407f3ef563243504f01473caf2c8640e5402ba79f" },
  "linux-arm64": { archive: "pocket-tts-4.0.1-aarch64-unknown-linux-gnu.tar.gz", sha256: "ca370c546733156a4eefddab9755f0e10579f899cd43eafd966335b786f5445a" },
};
const SENTENCES_AT_ONCE = 4;

const exists = (path) => access(path).then(() => true, () => false);

async function installProgram() {
  const system = `${process.platform}-${process.arch}`;
  if (!PROGRAMS[system]) throw new Error(`There is no ready-made voice program for ${system}.`);
  const { archive, sha256 } = PROGRAMS[system];
  const home = cacheFolder();
  const program = join(home, archive.replace(/\.(tar\.gz|zip)$/, ""), process.platform === "win32" ? "pocket-tts.exe" : "pocket-tts");
  if (await exists(program)) return program;

  console.error("Downloading the voice once, about 200 MB.");
  await mkdir(home, { recursive: true });
  const response = await fetch(`${RELEASE}/${archive}`);
  if (!response.ok) throw new Error(`The voice could not be downloaded: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw new Error(`${archive} does not match its checksum.`);
  const file = join(home, archive);
  await writeFile(file, bytes);
  // Windows 10 and later ship a tar that opens ZIP files too.
  await run("tar", ["-xf", file, "-C", home]);
  await rm(file);
  if (!(await exists(program))) throw new Error(`${archive} did not contain the program where it was expected.`);
  return program;
}

/** ffmpeg makes the file about eight times smaller. Without it the audio stays WAV, which every browser plays. */
async function compress(wav) {
  const mp3 = wav.replace(/\.wav$/, ".mp3");
  if (await exists(mp3)) return mp3;
  const partial = `${mp3}.${randomUUID()}.mp3`;
  try {
    await run("ffmpeg", ["-v", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "48k", partial]);
    await rename(partial, mp3);
    return mp3;
  } catch {
    await rm(partial, { force: true });
    return wav;
  }
}

let installing;
function ensureVoiceProgram() {
  installing ??= installProgram();
  // After a failure, for example without internet, the next attempt starts over.
  installing.catch(() => { installing = undefined; });
  return installing;
}

/** Speaks one sentence into a WAV file, or finds it from last time, and returns the path. */
export async function speakToFile(text, voiceId, { speechModel, toSpeech }) {
  const spoken = toSpeech(text);
  const name = createHash("sha256").update([PROGRAM_VERSION, speechModel, voiceId, spoken].join("\n")).digest("hex").slice(0, 24);
  const folder = join(cacheFolder(), "sentences");
  const target = join(folder, `${name}.wav`);
  if (await exists(target)) return target;

  await mkdir(folder, { recursive: true });
  const partial = `${target}.${randomUUID()}.wav`;
  await run(await ensureVoiceProgram(), ["generate", "--quiet", "--language", speechModel, "--voice", voiceId, `--text=${spoken}`, "--output-path", partial]);
  await rename(partial, target);
  return target;
}

async function speak(text, voiceId, language) {
  const file = await compress(await speakToFile(text, voiceId, language));
  return `data:audio/${file.endsWith(".mp3") ? "mpeg" : "wav"};base64,${(await readFile(file)).toString("base64")}`;
}

/** Gives every sentence one audio track per voice of the language. */
export async function voiceBeats(beats, language) {
  const voiced = beats.map((beat) => ({ ...beat, audio: {} }));
  const jobs = voiced.flatMap((beat) => language.voices.map(({ id }) => async () => {
    beat.audio[id] = await speak(beat.spoken ?? beat.text, id, language);
  }));
  // The first one runs alone, so that the model is downloaded only once.
  await jobs.shift()?.();
  const worker = async () => { while (jobs.length) await jobs.shift()(); };
  await Promise.all(Array.from({ length: SENTENCES_AT_ONCE }, worker));
  return voiced;
}
