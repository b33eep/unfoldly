// Speaks sentences with Pocket TTS by Kyutai, on this machine.
// The first run downloads the program (8 MB) and the model of the language (about 200 MB).
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { cacheFolder } from "../cache-folder.js";
import { systemFor } from "../system.js";
import { exists, installVoiceProgram, PROGRAM_VERSION } from "./voice-program.js";

const SENTENCES_AT_ONCE = 4;
/** What the program writes: WAV with one track of 16 bits. */
export const WAV_HEADER = 44, VOICE_RATE = 24000;
const BYTES_PER_SECOND = VOICE_RATE * 2;
// The program loads its model with the library of Hugging Face, which would report how that went and send a login it finds.
const PRIVATELY = { HF_HUB_DISABLE_TELEMETRY: "1", DO_NOT_TRACK: "1", HF_HUB_DISABLE_IMPLICIT_TOKEN: "1" };

/** A voice that keeps what it has spoken. A test can stand in for the download and for the programs it runs. */
export function createVoice({ archive, system = systemFor(), fetch = globalThis.fetch, run = promisify(execFile) } = {}) {
  let installing;
  function ensureProgram() {
    installing ??= installVoiceProgram({ archive, system, fetch, run });
    // After a failure, for example without internet, the next attempt starts over.
    installing.catch(() => { installing = undefined; });
    return installing;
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

  /** Speaks one sentence into a WAV file, or finds it from last time, and returns the path. */
  async function speakToFile(text, voiceId, { speechModel, toSpeech }) {
    const spoken = toSpeech(text);
    const name = createHash("sha256").update([PROGRAM_VERSION, speechModel, voiceId, spoken].join("\n")).digest("hex").slice(0, 24);
    const folder = join(cacheFolder(), "sentences");
    const target = join(folder, `${name}.wav`);
    if (await exists(target)) return target;

    await mkdir(folder, { recursive: true });
    const partial = `${target}.${randomUUID()}.wav`;
    try {
      const order = ["generate", "--quiet", "--language", speechModel, "--voice", voiceId, `--text=${spoken}`, "--output-path", partial];
      await run(await ensureProgram(), order, { env: { ...process.env, ...PRIVATELY } });
      await rename(partial, target);
    } finally {
      await rm(partial, { force: true });
    }
    return target;
  }

  async function speak(text, voiceId, language) {
    const wav = await speakToFile(text, voiceId, language);
    const file = await compress(wav);
    return {
      audio: `data:audio/${file.endsWith(".mp3") ? "mpeg" : "wav"};base64,${(await readFile(file)).toString("base64")}`,
      seconds: ((await stat(wav)).size - WAV_HEADER) / BYTES_PER_SECOND,
    };
  }

  /** Gives every sentence one audio track per voice of the language, and says how many seconds it lasts. */
  async function voiceBeats(beats, language) {
    const voiced = beats.map((beat) => ({ ...beat, audio: {}, seconds: {} }));
    const jobs = voiced.flatMap((beat) => language.voices.map(({ id }) => async () => {
      const { audio, seconds } = await speak(beat.spoken ?? beat.text, id, language);
      beat.audio[id] = audio;
      beat.seconds[id] = seconds;
    }));
    // The first one runs alone, so that the model is downloaded only once.
    await jobs.shift()?.();
    const worker = async () => { while (jobs.length) await jobs.shift()(); };
    await Promise.all(Array.from({ length: SENTENCES_AT_ONCE }, worker));
    return voiced;
  }

  return { speakToFile, voiceBeats };
}

export const { speakToFile, voiceBeats } = createVoice();
