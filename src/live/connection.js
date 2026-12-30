// How a command of the session finds the lesson that is open.
import { mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheFolder } from "../cache-folder.js";

const connectionFile = () => join(cacheFolder(), "open-lesson.json");

export async function readConnection() {
  const text = await readFile(connectionFile(), "utf8").catch(() => { throw new Error("No lesson is open."); });
  return JSON.parse(text);
}

export async function saveConnection({ port, key, language, file }) {
  await mkdir(cacheFolder(), { recursive: true });
  // The mode only applies to a new file.
  await rm(connectionFile(), { force: true });
  await writeFile(connectionFile(), JSON.stringify({ port, key, language, file }), { mode: 0o600 });
}

/** Deletes the connection only if no newer lesson has taken it over. */
export async function forgetConnection(key) {
  const current = await readConnection().catch(() => null);
  if (current?.key === key) await rm(connectionFile(), { force: true });
}

async function call({ port, key }, path, body) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${key}` },
    body: body && JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export async function waitForQuestion() {
  const connection = await readConnection();
  for (;;) {
    try {
      return await call(connection, "/wait");
    } catch (error) {
      // Node ends a silent request after five minutes. The page is still there then.
      if (error?.cause?.code !== "UND_ERR_HEADERS_TIMEOUT") throw error;
    }
  }
}

// The page was closed a moment ago, or its server has ended without saying so.
const SERVER_IS_GONE = ["ECONNREFUSED", "ECONNRESET", "UND_ERR_SOCKET"];

/** Tells the page of this file that it has new chapters. Returns whether the page is "open" and has them, "silent" about it or "closed", or "elsewhere" when the page opened last has another file. */
export async function announceChapters(file) {
  const connection = await readConnection().catch(() => null);
  if (!connection) return "closed";
  const openFile = connection.file && await realpath(connection.file).catch(() => null);
  if (openFile !== await realpath(file)) return "elsewhere";
  try {
    return (await call(connection, "/grow", {})).page;
  } catch (error) {
    if (SERVER_IS_GONE.includes(error.cause?.code)) return "closed";
    throw error;
  }
}

export const sendAnswer = async (beats) => call(await readConnection(), "/send", { beats });
