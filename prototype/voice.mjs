// Spricht Sätze mit Pocket TTS von Kyutai. Läuft auf dem eigenen Rechner, unter macOS, Windows und Linux.
// Beim ersten Mal lädt es das Programm (7 MB) und das deutsche Sprachmodell (rund 200 MB).
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { access, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { toSpeech } from "./umschrift.mjs";

const run = promisify(execFile);
const HOME = join(homedir(), ".cache", "themen-einfuehrung");
const RELEASE = "https://github.com/kyutai-labs/pocket-tts/releases/download/v4.0.2";
const PROGRAMS = {
  "darwin-arm64": ["pocket-tts-4.0.1-aarch64-apple-darwin.tar.gz", "49136e651701f95d086f34de2c92e3708df884bd5c9607f3f56bfef786c77ba2"],
  "darwin-x64": ["pocket-tts-4.0.1-x86_64-apple-darwin.tar.gz", "b981df4ecf249652e045f746dd025d5412c5e58aa18c50e3a936b5d1e50a4a6b"],
  "win32-x64": ["pocket-tts-4.0.1-x86_64-pc-windows-msvc.zip", "db301fa2fc146f9e7c05a2e14338ff7080cd0a6fd0611a7e80d3915f33726623"],
  "linux-x64": ["pocket-tts-4.0.1-x86_64-unknown-linux-gnu.tar.gz", "f89e1d3c85d5290796eb732407f3ef563243504f01473caf2c8640e5402ba79f"],
  "linux-arm64": ["pocket-tts-4.0.1-aarch64-unknown-linux-gnu.tar.gz", "ca370c546733156a4eefddab9755f0e10579f899cd43eafd966335b786f5445a"],
};
const AT_ONCE = 4;
// Beide Vorlagen stammen aus dem VCTK-Datensatz (CC BY 4.0). Die Herkunft steht im Quellen-Menü.
export const VOICES = ["eve", "michael"];

const exists = (path) => access(path).then(() => true, () => false);

async function installProgram() {
  const entry = PROGRAMS[`${process.platform}-${process.arch}`];
  if (!entry) throw new Error(`Für ${process.platform}-${process.arch} gibt es keine fertige Stimme.`);
  const [archive, expected] = entry, folder = archive.replace(/\.(tar\.gz|zip)$/, "");
  const program = join(HOME, folder, process.platform === "win32" ? "pocket-tts.exe" : "pocket-tts");
  if (await exists(program)) return program;
  console.error("Die Stimme wird einmalig geladen, rund 200 MB.");
  await mkdir(HOME, { recursive: true });
  const response = await fetch(`${RELEASE}/${archive}`);
  if (!response.ok) throw new Error(`Die Stimme liess sich nicht laden: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== expected) throw new Error("Die geladene Datei stimmt nicht mit ihrer Prüfsumme überein.");
  const file = join(HOME, archive);
  await writeFile(file, bytes);
  // tar liegt auch bei Windows 10 und neuer bei und öffnet dort ZIP-Dateien.
  await run("tar", ["-xf", file, "-C", HOME]);
  await rm(file);
  if (!(await exists(program))) throw new Error("Das Archiv enthielt das Programm nicht am erwarteten Ort.");
  return program;
}

/** Mit ffmpeg wird die Datei rund achtmal kleiner. Ohne bleibt es bei WAV, das spielt jeder Browser. */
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

let program;
async function speak(text, voice) {
  const spoken = toSpeech(text);
  const target = join(HOME, "saetze", `${createHash("sha256").update(`4.0.1\n${voice}\n${spoken}`).digest("hex").slice(0, 24)}.wav`);
  if (!(await exists(target))) {
    program ??= installProgram();
    await mkdir(join(HOME, "saetze"), { recursive: true });
    const partial = `${target}.${randomUUID()}.wav`;
    await run(await program, ["generate", "--quiet", "--language", "german", "--voice", voice, `--text=${spoken}`, "--output-path", partial]);
    await rename(partial, target);
  }
  const file = await compress(target);
  return `data:audio/${file.endsWith(".mp3") ? "mpeg" : "wav"};base64,${(await readFile(file)).toString("base64")}`;
}

/** Gibt jedem Satz eine Tonspur pro Stimme. Der erste läuft allein, damit das Modell nur einmal geladen wird. */
export async function voiceBeats(beats, voices = VOICES) {
  const spoken = beats.map((beat) => ({ ...beat, audio: {} }));
  const jobs = spoken.flatMap((beat) => voices.map((voice) => async () => { beat.audio[voice] = await speak(beat.spoken ?? beat.text, voice); }));
  await jobs.shift()?.();
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (jobs.length) await jobs.shift()(); }));
  return spoken;
}
