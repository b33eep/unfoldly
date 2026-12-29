// Verbindet eine offene Lektion mit der Claude-Session. Nur auf diesem Rechner erreichbar.
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { listen as listenLocally, prepareEar } from "./ohr.mjs";
import { voiceBeats } from "./voice.mjs";

const CONNECTION = join(tmpdir(), `themen-einfuehrung-${process.getuid?.() ?? 0}.json`);
const GONE_AFTER_MS = 4000;
const MAX_BODY = 24 * 1024 * 1024;
const MAX_SPEECH = 2 * 1024 * 1024;
const USAGE = `node live.mjs open <seite.html> [--no-browser]
node live.mjs wait
node live.mjs send --say "Satz. Noch ein Satz." [--show '{"view":5}'] [--focus maschine,pumpe]
node live.mjs send --beats '[{"text":"…","show":{},"focus":[]}]'`;

async function readBytes(request, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new Error("Zu gross.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
const readBody = async (request) => JSON.parse((await readBytes(request, MAX_BODY)).toString("utf8"));

export function createLessonServer(html, { onGone = () => {}, listen = listenLocally, prepare = prepareEar } = {}) {
  const pageToken = randomBytes(24).toString("base64url"), key = randomBytes(24).toString("base64url");
  const lesson = JSON.parse(html.match(/<script id="lesson" type="application\/json">(.*?)<\/script>/s)[1]);
  const { title, parts, controls } = lesson;
  const pages = new Set(), questions = [], waiting = new Set();
  let goneTimer;

  const reply = (response, status, value) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));
  const deliver = () => {
    while (questions.length && waiting.size) {
      const [response] = waiting;
      waiting.delete(response);
      reply(response, 200, questions.shift());
    }
  };
  const closeWaiting = () => { for (const response of waiting) reply(response, 200, { closed: true }); waiting.clear(); };

  const server = createServer(async (request, response) => {
    try {
      const { port } = server.address();
      // Eine fremde Webseite könnte sonst über einen eigenen Namen auf diesen Rechner zeigen.
      if (request.headers.host !== `127.0.0.1:${port}`) return reply(response, 403, { error: "Nicht erlaubt." });
      const { pathname } = new URL(request.url, `http://127.0.0.1:${port}`);
      const fromPage = pathname.startsWith(`/${pageToken}/`) ? pathname.slice(pageToken.length + 2) : null;
      const fromAgent = request.headers.authorization === `Bearer ${key}`;

      if (fromPage === "" && request.method === "GET") return response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }).end(html);
      if (fromPage === "events" && request.method === "GET") {
        clearTimeout(goneTimer);
        response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" }).write(": da\n\n");
        pages.add(response);
        request.on("close", () => {
          pages.delete(response);
          if (!pages.size) goneTimer = setTimeout(() => { closeWaiting(); onGone(); }, GONE_AFTER_MS);
        });
        return;
      }
      if (fromPage && request.method === "POST" && request.headers.origin !== `http://127.0.0.1:${port}`) return reply(response, 403, { error: "Nicht erlaubt." });
      if (fromPage === "ear" && request.method === "POST") { await prepare(); return reply(response, 200, { ok: true }); }
      if (fromPage === "speech" && request.method === "POST") return reply(response, 200, { text: await listen(await readBytes(request, MAX_SPEECH)) });
      if (fromPage === "ask" && request.method === "POST") {
        const { question, step, sentence, show } = await readBody(request);
        questions.push({ question: String(question).slice(0, 500), step, sentence, show, title, parts, controls });
        deliver();
        return reply(response, 200, { ok: true });
      }
      if (fromAgent && pathname === "/wait") { waiting.add(response); request.on("close", () => waiting.delete(response)); return deliver(); }
      if (fromAgent && pathname === "/send" && request.method === "POST") {
        const { beats } = await readBody(request);
        if (!pages.size) return reply(response, 409, { error: "Keine Seite ist offen." });
        for (const page of pages) page.write(`event: answer\ndata: ${JSON.stringify({ beats })}\n\n`);
        return reply(response, 200, { ok: true });
      }
      return reply(response, 404, { error: "Nicht gefunden." });
    } catch (error) {
      if (!response.headersSent) reply(response, 400, { error: error.message });
    }
  });
  server.requestTimeout = 0;
  return { server, key, pagePath: `/${pageToken}/` };
}

function openBrowser(url) {
  const [command, ...args] = { darwin: ["open"], win32: ["rundll32", "url.dll,FileProtocolHandler"] }[process.platform] ?? ["xdg-open"];
  execFile(command, [...args, url], () => {});
}

const readConnection = () => readFile(CONNECTION, "utf8").then(JSON.parse, () => { throw new Error("Keine Lektion ist offen."); });

/** Löscht die Verbindung nur, wenn keine neuere Lektion sie übernommen hat. */
async function forgetConnection(key) {
  const current = await readConnection().catch(() => null);
  if (current?.key === key) await rm(CONNECTION, { force: true });
}

async function openLesson(file, showBrowser) {
  const { server, key, pagePath } = createLessonServer(await readFile(file, "utf8"), {
    onGone: async () => { await forgetConnection(key); console.log("Seite geschlossen."); server.closeAllConnections(); server.close(); },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address(), url = `http://127.0.0.1:${port}${pagePath}`;
  await writeFile(CONNECTION, JSON.stringify({ port, key }), { mode: 0o600 });
  console.log(url);
  if (showBrowser) openBrowser(url);
}

async function call(path, body) {
  const { port, key } = await readConnection();
  const response = await fetch(`http://127.0.0.1:${port}${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${key}` }, body: body && JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

async function waitForQuestion() {
  for (;;) {
    try { return await call("/wait"); }
    // Node beendet eine stille Anfrage nach fünf Minuten. Die Seite ist dann noch da.
    catch (error) { if (error?.cause?.code !== "UND_ERR_HEADERS_TIMEOUT") throw error; }
  }
}

/** Teilt an Satzenden. Zahlen wie 3.5 und Abkürzungen mit kleinem Folgewort bleiben ganz. */
export const splitSentences = (text) => text.split(/(?<=[.?!])\s+(?=[A-ZÄÖÜ«„"0-9])/).map((sentence) => sentence.trim()).filter(Boolean);

export function toBeats({ say, beats, show, focus }) {
  if (beats) return JSON.parse(beats);
  if (!say) throw new Error(USAGE);
  const first = { ...(show && { show: JSON.parse(show) }), ...(focus && { focus: focus.split(",") }) };
  return splitSentences(say).map((text, i) => (i ? { text } : { text, ...first }));
}

async function main(args) {
  const text = { type: "string" };
  const { positionals: [command, file], values } = parseArgs({ args, allowPositionals: true, options: { say: text, beats: text, show: text, focus: text, "no-browser": { type: "boolean" } } });
  if (command === "open" && file) await openLesson(file, !values["no-browser"]);
  else if (command === "wait") console.log(JSON.stringify(await waitForQuestion()));
  else if (command === "send") { await call("/send", { beats: await voiceBeats(toBeats(values)) }); console.log("gesendet"); }
  else throw new Error(USAGE);
}

if (import.meta.main) main(process.argv.slice(2)).catch((error) => { console.error(`live: ${error.message}`); process.exitCode = 1; });
