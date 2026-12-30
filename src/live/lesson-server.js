// Connects an open lesson with the Claude session. Reachable from this machine only.
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { hear as hearLocally, prepareHearing } from "../speech/hearing.js";

const PAGE_GONE_AFTER_MS = 4000;
const TAKES_CHAPTERS_WITHIN_MS = 10000;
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

const eventOf = (name, data) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;

/** The lesson or the tour as the builder put it into the page, and which of them it is. A page built by version 0.1 has no chapters. */
export function readLesson(html) {
  const [, kind, told] = html.match(/<script id="(lesson|tour)" type="application\/json">(.*?)<\/script>/s) ?? [];
  if (!told) throw new Error("This is not a page of unfoldly.");
  return { chapters: [], ...JSON.parse(told), isTour: kind === "tour" };
}

/**
 * What a tour has at each place, without its sounds: a question can come from a page that still tells an earlier version of a chapter.
 */
const outlineOf = ({ chapters }) => chapters.map(({ id, title, scenes = [] }) => ({ id, title, scenes: scenes.map((scene) => ({ id: scene.id, title: scene.title, parts: scene.parts, controls: scene.controls })) }));

/**
 * Where a question was asked: the `place`, as its answer names it, and what the session has to know about the picture there. Who waits for a chapter of a tour has none before them. Throws when a tour has no such scene.
 * A question from a lesson that is not known belongs to the overview.
 */
function requirePlaceAsked(overview, outlines, { lesson, step, chapter, scene, version }) {
  if (overview.isTour) {
    const inChapter = (outlines.get(version) ?? overview.chapters).find(({ id }) => id === chapter);
    if (inChapter && scene === undefined) return { place: { chapter }, title: inChapter.title };
    const found = inChapter?.scenes.find(({ id }) => id === scene);
    if (!found) throw new Error("There is no such scene.");
    return { place: { chapter, scene }, title: found.title, parts: found.parts, controls: found.controls };
  }
  const { id, title, parts, controls } = overview.chapters.find((one) => one.id === lesson) ?? overview;
  return { place: { lesson: id }, step, title, parts, controls };
}

/**
 * Serves a built page. `readPage` reads it again from its file once chapters have been added or corrected there. `onGone` is called when no
 * reader has the page open any more.
 */
export function createLessonServer(builtPage, { readPage, onGone = () => {}, hear = hearLocally, prepare = prepareHearing, takesChaptersWithin = TAKES_CHAPTERS_WITHIN_MS } = {}) {
  const pageToken = randomBytes(24).toString("base64url");
  const key = randomBytes(24).toString("base64url");
  let html = builtPage;
  let overview = readLesson(html);
  const outlines = new Map([[overview.version, outlineOf(overview)]]); // Of every version the page may still have in parts.
  let askedIn = overview.isTour ? {} : { lesson: overview.id }; // Where the session has its last question from. Its answer is about the picture there.
  const pages = new Set();
  const questions = [];
  const waiting = new Set();
  // Other people on this machine can read the command that starts the browser. Its address works once.
  let openingPath = `/open/${randomBytes(24).toString("base64url")}`;
  let goneTimer;
  let reportTaken = () => {};

  const deliverQuestions = () => {
    while (questions.length && waiting.size) {
      const [response] = waiting;
      const { place, ...question } = questions.shift();
      waiting.delete(response);
      askedIn = place;
      reply(response, 200, { ...question, ...place });
    }
  };
  const tellPages = (event, data) => {
    for (const page of pages) page.write(eventOf(event, data));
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
    "GET events": (request, response) => {
      clearTimeout(goneTimer);
      const { searchParams } = new URL(request.url, "http://page");
      const shown = searchParams.get("chapters"), version = searchParams.get("version");
      response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" }).write(": open\n\n");
      // It was loaded before a chapter came, and connects only now. A tour names its version, for its chapters are counted from the beginning.
      if ((shown !== null && Number(shown) < overview.chapters.length) || (version !== null && version !== overview.version)) response.write(eventOf("grown", {}));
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
    "POST taken": async (request, response) => {
      const { isTaken } = await readJson(request, MAX_ASK);
      reportTaken(isTaken);
      reply(response, 200, { ok: true });
    },
    "POST ask": async (request, response) => {
      const { question, sentence, show, ...asked } = await readJson(request, MAX_ASK);
      if (typeof question !== "string" || question.length > MAX_QUESTION_LETTERS) throw new Error("Not a question.");
      questions.push({ question, sentence, show, ...requirePlaceAsked(overview, outlines, asked) });
      deliverQuestions();
      reply(response, 200, { ok: true });
    },
  };
  /** Tells the open pages about new chapters, and returns what the first of them says: whether it has them. Undefined if none says anything. */
  const bringChapters = () => new Promise((resolve) => {
    reportTaken = resolve;
    setTimeout(resolve, takesChaptersWithin).unref();
    tellPages("grown", {});
  });

  const fromAgent = {
    "GET /wait": (_, response) => {
      waiting.add(response);
      response.on("close", () => waiting.delete(response));
      deliverQuestions();
    },
    "POST /send": async (request, response) => {
      const { beats } = await readJson(request, MAX_ANSWER);
      if (!pages.size) { reply(response, 409, { error: "No page is open." }); return; }
      tellPages("answer", { beats, ...askedIn });
      reply(response, 200, { ok: true });
    },
    "POST /grow": async (_, response) => {
      const grown = await readPage();
      const lesson = readLesson(grown);
      if (lesson.id !== overview.id) { reply(response, 409, { error: "The file holds another lesson by now." }); return; }
      const isIn = (chapters, { id, isBeingMade }) => chapters.some((chapter) => chapter.id === id && (isBeingMade || !chapter.isBeingMade));
      if (overview.chapters.some((chapter) => !isIn(lesson.chapters, chapter))) {
        reply(response, 409, { error: "The file lacks a chapter that the open page has. Run grow again if another one ran at the same time. If the chapter was renamed or removed, open the page again." });
        return;
      }
      const before = { html, overview };
      html = grown;
      overview = lesson;
      outlines.set(lesson.version, outlineOf(lesson));
      const areTaken = pages.size ? await bringChapters() : undefined;
      if (areTaken === false) {
        ({ html, overview } = before);
        reply(response, 409, { error: "A scene of the new chapters breaks when the page loads it, so the open page stays as it was. Run check on them, then grow again." });
        return;
      }
      // A page built by version 0.1 does not know what to do with chapters, and says nothing.
      reply(response, 200, { page: !pages.size ? "closed" : areTaken ? "open" : "silent" });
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
