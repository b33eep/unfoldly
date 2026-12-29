// Connects an open lesson with the Claude session. Reachable from this machine only.
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { hear as hearLocally, prepareHearing } from "../speech/hearing.js";

const PAGE_GONE_AFTER_MS = 4000;
const MAX_ANSWER = 24 * 1024 * 1024;
const MAX_SPEECH = 2 * 1024 * 1024;
const MAX_ASK = 64 * 1024;
// The page records up to a minute, which is about a thousand letters.
const MAX_QUESTION_LETTERS = 2000;

async function readBytes(request, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new Error("Too large.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
const readJson = async (request, limit) => JSON.parse((await readBytes(request, limit)).toString("utf8"));

const reply = (response, status, value) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));

/** The lesson as the builder put it into the page. */
export const readLesson = (html) => JSON.parse(html.match(/<script id="lesson" type="application\/json">(.*?)<\/script>/s)[1]);

export function createLessonServer(html, { onGone = () => {}, hear = hearLocally, prepare = prepareHearing } = {}) {
  const pageToken = randomBytes(24).toString("base64url");
  const key = randomBytes(24).toString("base64url");
  const { title, parts, controls } = readLesson(html);
  const pages = new Set();
  const questions = [];
  const waiting = new Set();
  // Other people on this machine can read the command that starts the browser. Its address works once.
  let openingPath = `/open/${randomBytes(24).toString("base64url")}`;
  let goneTimer;

  const deliverQuestions = () => {
    while (questions.length && waiting.size) {
      const [response] = waiting;
      waiting.delete(response);
      reply(response, 200, questions.shift());
    }
  };
  const pageGone = () => {
    for (const response of waiting) reply(response, 200, { closed: true });
    waiting.clear();
    onGone();
  };

  const fromPage = {
    "GET ": (_, response) => {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }).end(html);
    },
    "GET events": (_, response) => {
      clearTimeout(goneTimer);
      response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" }).write(": open\n\n");
      pages.add(response);
      response.on("close", () => {
        pages.delete(response);
        if (!pages.size) goneTimer = setTimeout(pageGone, PAGE_GONE_AFTER_MS);
      });
    },
    "POST hearing": async (_, response) => {
      await prepare();
      reply(response, 200, { ok: true });
    },
    "POST speech": async (request, response) => {
      reply(response, 200, { text: await hear(await readBytes(request, MAX_SPEECH)) });
    },
    "POST ask": async (request, response) => {
      const { question, step, sentence, show } = await readJson(request, MAX_ASK);
      if (typeof question !== "string" || question.length > MAX_QUESTION_LETTERS) throw new Error("Not a question.");
      questions.push({ question, step, sentence, show, title, parts, controls });
      deliverQuestions();
      reply(response, 200, { ok: true });
    },
  };
  const fromAgent = {
    "GET /wait": (_, response) => {
      waiting.add(response);
      response.on("close", () => waiting.delete(response));
      deliverQuestions();
    },
    "POST /send": async (request, response) => {
      const { beats } = await readJson(request, MAX_ANSWER);
      if (!pages.size) { reply(response, 409, { error: "No page is open." }); return; }
      for (const page of pages) page.write(`event: answer\ndata: ${JSON.stringify({ beats })}\n\n`);
      reply(response, 200, { ok: true });
    },
  };

  const server = createServer(async (request, response) => {
    try {
      const own = `127.0.0.1:${server.address().port}`;
      // A foreign website could otherwise point a name of its own at this machine.
      if (request.headers.host !== own) { reply(response, 403, { error: "Not allowed." }); return; }
      const { pathname } = new URL(request.url, `http://${own}`);
      const pagePrefix = `/${pageToken}/`;
      const isPage = pathname.startsWith(pagePrefix);
      if (isPage && request.method === "POST" && request.headers.origin !== `http://${own}`) { reply(response, 403, { error: "Not allowed." }); return; }

      if (request.method === "GET" && pathname === openingPath) {
        openingPath = null;
        response.writeHead(303, { Location: pagePrefix, "Cache-Control": "no-store" }).end();
        return;
      }

      const isAgent = request.headers.authorization === `Bearer ${key}`;
      const handle = isPage ? fromPage[`${request.method} ${pathname.slice(pagePrefix.length)}`] : isAgent && fromAgent[`${request.method} ${pathname}`];
      if (!handle) { reply(response, 404, { error: "Not found." }); return; }
      await handle(request, response);
    } catch (error) {
      if (!response.headersSent) reply(response, 400, { error: error.message });
    }
  });
  // A waiting session is silent for as long as the reader has no question.
  server.requestTimeout = 0;
  return { server, key, pagePath: `/${pageToken}/`, openingPath };
}
