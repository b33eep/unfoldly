// Brings Pocket TTS by Kyutai to this machine, as a program of its own.
import { createHash } from "node:crypto";
import { access, mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as rest } from "node:timers/promises";
import { cacheFolder } from "../cache-folder.js";

const RELEASE = "https://github.com/kyutai-labs/pocket-tts/releases/download/v4.0.2";
export const PROGRAM_VERSION = "4.0.1";
const ARCHIVES = {
  "darwin-arm64": { name: "pocket-tts-4.0.1-aarch64-apple-darwin.tar.gz", sha256: "49136e651701f95d086f34de2c92e3708df884bd5c9607f3f56bfef786c77ba2" },
  "darwin-x64": { name: "pocket-tts-4.0.1-x86_64-apple-darwin.tar.gz", sha256: "b981df4ecf249652e045f746dd025d5412c5e58aa18c50e3a936b5d1e50a4a6b" },
  "win32-x64": { name: "pocket-tts-4.0.1-x86_64-pc-windows-msvc.zip", sha256: "db301fa2fc146f9e7c05a2e14338ff7080cd0a6fd0611a7e80d3915f33726623" },
  "linux-x64": { name: "pocket-tts-4.0.1-x86_64-unknown-linux-gnu.tar.gz", sha256: "f89e1d3c85d5290796eb732407f3ef563243504f01473caf2c8640e5402ba79f" },
  "linux-arm64": { name: "pocket-tts-4.0.1-aarch64-unknown-linux-gnu.tar.gz", sha256: "ca370c546733156a4eefddab9755f0e10579f899cd43eafd966335b786f5445a" },
};

const MOVE_ATTEMPTS = 6;
const PAUSE_MS = 200;
const PATIENTLY = { recursive: true, force: true, maxRetries: 5, retryDelay: PAUSE_MS };

export const exists = (path) => access(path).then(() => true, () => false);

function archiveFor({ machine }) {
  if (!ARCHIVES[machine]) throw new Error(`There is no ready-made voice program for ${machine}.`);
  return ARCHIVES[machine];
}

async function download({ name, sha256 }, fetch) {
  const response = await fetch(`${RELEASE}/${name}`);
  if (!response.ok) throw new Error(`The voice could not be downloaded: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw new Error(`${name} does not match its checksum.`);
  return bytes;
}

/**
 * Another command may have been faster: its program is the same one. A folder that has lost its program gives way.
 * On Windows a virus scanner can hold a new program for a moment.
 */
async function moveIntoPlace(from, to, { isThere }) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await rename(from, to);
    } catch (error) {
      if (await isThere()) return;
      if (attempt === MOVE_ATTEMPTS) throw error;
    }
    await rm(to, PATIENTLY);
    await rest(PAUSE_MS);
  }
}

/** Returns the path of the voice program, and downloads it if it is not there yet. */
export async function installVoiceProgram({ system, archive = archiveFor(system), fetch, run }) {
  const home = cacheFolder();
  const folder = archive.name.replace(/\.(tar\.gz|zip)$/, "");
  const program = join(home, folder, system.programFile("pocket-tts"));
  if (await exists(program)) return program;

  console.error("Downloading the voice once, about 200 MB.");
  const bytes = await download(archive, fetch);
  await mkdir(home, { recursive: true });
  // It moves to its place only when it is complete. Otherwise a run that broke off would leave half a program behind.
  const workshop = await mkdtemp(join(home, "unpacking-"));
  try {
    const file = join(workshop, archive.name);
    await writeFile(file, bytes);
    await run(...system.unpackCommand(file, workshop));
    await moveIntoPlace(join(workshop, folder), join(home, folder), { isThere: () => exists(program) });
  } finally {
    await rm(workshop, PATIENTLY);
  }
  if (!(await exists(program))) throw new Error(`${archive.name} did not contain the program where it was expected.`);
  return program;
}
