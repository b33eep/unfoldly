import assert from "node:assert/strict";
import { request as httpRequest } from "node:http";
import { test } from "node:test";
import { createLessonServer } from "../src/live/lesson-server.js";

const pageOf = (lesson) => `<script id="lesson" type="application/json">${JSON.stringify(lesson)}</script>`;
const OVERVIEW = { id: "engine", title: "An engine", parts: { shaft: "The shaft" }, controls: { view: "0 far, 1 near" }, chapters: [] };
const VALVES = { id: "valves", title: "The valves", parts: { valve: "A valve" }, controls: { open: "1 is open" } };
const PAGE = pageOf(OVERVIEW), GROWN_PAGE = pageOf({ ...OVERVIEW, chapters: [VALVES] });

async function withServer(run, { html = PAGE, ...options } = {}) {
  const { server, key, pagePath, openingPath } = createLessonServer(html, options);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    await run({ origin, page: origin + pagePath, opening: origin + openingPath, agent: { Authorization: `Bearer ${key}` } });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

const statusWithHost = (url, host) => new Promise((resolve, reject) => {
  httpRequest(url, { headers: { Host: host } }, (response) => { response.resume(); resolve(response.statusCode); }).on("error", reject).end();
});

test("a question from the page reaches the session", () => withServer(async ({ origin, page, agent }) => {
  const waiting = fetch(`${origin}/wait`, { headers: agent }).then((response) => response.json());
  const asked = await fetch(`${page}ask`, { method: "POST", headers: { Origin: origin }, body: JSON.stringify({ question: "Why?", step: 2 }) });
  assert.equal(asked.status, 200);
  assert.equal((await waiting).question, "Why?");
}));

test("an answer from the session reaches the open page", () => withServer(async ({ origin, page, agent }) => {
  const events = (await fetch(`${page}events`)).body.pipeThrough(new TextDecoderStream()).getReader();
  assert.equal((await events.read()).value, ": open\n\n");
  const sent = await fetch(`${origin}/send`, { method: "POST", headers: agent, body: '{"beats":[{"text":"Because."}]}' });
  assert.equal(sent.status, 200);
  assert.equal((await events.read()).value, 'event: answer\ndata: {"beats":[{"text":"Because."}],"lesson":"engine"}\n\n');
}));

const ask = ({ origin, page }, question) => fetch(`${page}ask`, { method: "POST", headers: { Origin: origin }, body: JSON.stringify(question) });

test("a question asked in a chapter carries what that chapter has, and its answer says where it belongs", () => withServer(async ({ origin, page, agent }) => {
  const questionFrom = async (lesson) => {
    await ask({ origin, page }, { question: "Why?", lesson });
    const { title, parts, controls } = await (await fetch(`${origin}/wait`, { headers: agent })).json();
    return { title, parts, controls };
  };
  assert.deepEqual(await questionFrom("engine"), { title: "An engine", parts: OVERVIEW.parts, controls: OVERVIEW.controls });
  assert.deepEqual(await questionFrom("valves"), { title: "The valves", parts: VALVES.parts, controls: VALVES.controls });

  const events = (await fetch(`${page}events`)).body.pipeThrough(new TextDecoderStream()).getReader();
  await events.read();
  await fetch(`${origin}/send`, { method: "POST", headers: agent, body: '{"beats":[{"text":"Because."}]}' });
  assert.equal((await events.read()).value, 'event: answer\ndata: {"beats":[{"text":"Because."}],"lesson":"valves"}\n\n');
}, { html: GROWN_PAGE }));

test("a question asked in a tour carries its chapter, scene and sentence with what the reader has set, and its answer says where it belongs", () => withServer(async ({ origin, page, agent }) => {
  await ask({ origin, page }, { question: "Why?", chapter: "ground", scene: "stone", sentence: "Water flows around it.", show: { near: 2 } });
  assert.deepEqual(await (await fetch(`${origin}/wait`, { headers: agent })).json(), {
    question: "Why?", chapter: "ground", scene: "stone", title: "Between the stones", sentence: "Water flows around it.", show: { near: 2 },
    parts: { stone: "A stone" }, controls: { near: "1 is near" },
  });

  const events = (await fetch(`${page}events`)).body.pipeThrough(new TextDecoderStream()).getReader();
  await events.read();
  await fetch(`${origin}/send`, { method: "POST", headers: agent, body: '{"beats":[{"text":"Because."}]}' });
  assert.equal((await events.read()).value, 'event: answer\ndata: {"beats":[{"text":"Because."}],"chapter":"ground","scene":"stone"}\n\n');

  const lost = await ask({ origin, page }, { question: "Why?", chapter: "ground", scene: "lava" });
  assert.equal(lost.status, 400);
}, { html: `<script id="tour" type="application/json">${JSON.stringify({
  id: "spring", title: "A spring", language: "en",
  chapters: [
    { id: "cloud", title: "Rain", scenes: [{ id: "drops", title: "Drops", parts: {}, controls: {} }] },
    { id: "ground", title: "The ground", scenes: [{ id: "stone", title: "Between the stones", parts: { stone: "A stone" }, controls: { near: "1 is near" } }] },
  ],
})}</script>` }));

const tourPage = (tour) => `<script id="tour" type="application/json">${JSON.stringify({ id: "spring", title: "A spring", ...tour })}</script>`;
const CLOUD = { id: "cloud", title: "Rain", scenes: [{ id: "drops", title: "Drops", parts: {}, controls: {} }] };
const PLANNED = { id: "ground", title: "The ground", isBeingMade: true, minutes: 2, scenes: [] };
const UNFINISHED_TOUR = tourPage({ version: "one", chapters: [CLOUD, PLANNED] });
const GROWN_TOUR = tourPage({ version: "two", chapters: [CLOUD, { ...PLANNED, isBeingMade: undefined, scenes: [{ id: "stone", title: "A stone", parts: {}, controls: {} }] }] });

test("a question asked while a chapter is still being made belongs to that chapter", () => withServer(async ({ origin, page, agent }) => {
  await ask({ origin, page }, { question: "How long does it take?", chapter: "ground", show: {} });
  assert.deepEqual(await (await fetch(`${origin}/wait`, { headers: agent })).json(), { question: "How long does it take?", chapter: "ground", title: "The ground", show: {} });
  assert.equal((await ask({ origin, page }, { question: "Why?", chapter: "sea" })).status, 400);
}, { html: UNFINISHED_TOUR }));

test("a question from a page that still tells an older version gets what is on that page", () => withServer(async ({ origin, page, agent }) => {
  await fetch(`${origin}/grow`, { method: "POST", headers: agent, body: "{}" });
  const titleFrom = async (question) => {
    assert.equal((await ask({ origin, page }, { question: "Why?", chapter: "cloud", ...question })).status, 200);
    return (await (await fetch(`${origin}/wait`, { headers: agent })).json()).title;
  };
  assert.equal(await titleFrom({ scene: "drops", version: "one" }), "Drops");
  assert.equal(await titleFrom({ scene: "rain", version: "two" }), "Heavy rain");
  assert.equal((await ask({ origin, page }, { question: "Why?", chapter: "cloud", scene: "drops", version: "two" })).status, 400);
}, { html: UNFINISHED_TOUR, readPage: async () => tourPage({ version: "two", chapters: [{ ...CLOUD, scenes: [{ id: "rain", title: "Heavy rain", parts: {}, controls: {} }] }, PLANNED] }) }));

test("a page of a tour that connects with another version than the file has is told so", () => withServer(async ({ origin, page, agent }) => {
  await fetch(`${origin}/grow`, { method: "POST", headers: agent, body: "{}" });
  const firstEvents = async (version) => (await (await fetch(`${page}events?version=${version}`)).body.pipeThrough(new TextDecoderStream()).getReader().read()).value;
  assert.equal(await firstEvents("one"), ": open\n\nevent: grown\ndata: {}\n\n");
  assert.equal(await firstEvents("two"), ": open\n\n");
}, { html: UNFINISHED_TOUR, readPage: async () => GROWN_TOUR }));

test("an older file in which a chapter is still being made does not take it from the open page", () => withServer(async ({ origin, page, agent }) => {
  const grown = await fetch(`${origin}/grow`, { method: "POST", headers: agent, body: "{}" });
  assert.equal(grown.status, 409);
  assert.match((await grown.json()).error, /lacks a chapter that the open page has/);
  assert.equal(await (await fetch(page)).text(), GROWN_TOUR);
}, { html: GROWN_TOUR, readPage: async () => UNFINISHED_TOUR }));

const sayTaken = ({ origin, page }, isTaken) => fetch(`${page}taken`, { method: "POST", headers: { Origin: origin }, body: JSON.stringify({ isTaken }) });

test("the session learns when the page could not take a chapter, and the page before is served again", () => withServer(async ({ origin, page, agent }) => {
  const events = (await fetch(`${page}events`)).body.pipeThrough(new TextDecoderStream()).getReader();
  await events.read();
  const growing = fetch(`${origin}/grow`, { method: "POST", headers: agent, body: "{}" });
  await events.read();
  assert.equal(await (await fetch(page)).text(), GROWN_PAGE, "while the page tries");
  await sayTaken({ origin, page }, false);
  assert.equal((await growing).status, 409);
  assert.match((await (await growing).json()).error, /breaks when the page loads it/);
  assert.equal(await (await fetch(page)).text(), PAGE);
}, { readPage: async () => GROWN_PAGE }));

test("a page that was built before there were chapters can still be asked", () => withServer(async ({ origin, page, agent }) => {
  assert.equal((await ask({ origin, page }, { question: "Why?" })).status, 200);
  assert.deepEqual((await (await fetch(`${origin}/wait`, { headers: agent })).json()).parts, OVERVIEW.parts);
}, { html: pageOf({ ...OVERVIEW, chapters: undefined }) }));

test("the session tells the open page that its file has a new chapter", () => withServer(async ({ origin, page, agent }) => {
  const grow = async () => (await fetch(`${origin}/grow`, { method: "POST", headers: agent, body: "{}" })).json();
  assert.deepEqual(await grow(), { page: "closed" });

  const events = (await fetch(`${page}events`)).body.pipeThrough(new TextDecoderStream()).getReader();
  await events.read();
  const growing = grow();
  assert.equal((await events.read()).value, "event: grown\ndata: {}\n\n");
  await sayTaken({ origin, page }, true);
  assert.deepEqual(await growing, { page: "open" });
  assert.equal(await (await fetch(page)).text(), GROWN_PAGE);

  await ask({ origin, page }, { question: "Why?", lesson: "valves" });
  assert.equal((await (await fetch(`${origin}/wait`, { headers: agent })).json()).title, "The valves");
}, { readPage: async () => GROWN_PAGE }));

test("the session learns when the open page does not say whether it has a new chapter", () => withServer(async ({ origin, page, agent }) => {
  const events = (await fetch(`${page}events`)).body.pipeThrough(new TextDecoderStream()).getReader();
  await events.read();
  const grown = await fetch(`${origin}/grow`, { method: "POST", headers: agent, body: "{}" });
  assert.deepEqual(await grown.json(), { page: "silent" });
  assert.equal(await (await fetch(page)).text(), GROWN_PAGE, "loading it again shows the chapter");
}, { readPage: async () => GROWN_PAGE, takesChaptersWithin: 50 }));

test("only the session can add a chapter", () => withServer(async ({ origin, page }) => {
  const statusOf = async (address, headers) => (await fetch(address, { method: "POST", headers, body: "{}" })).status;
  assert.equal(await statusOf(`${origin}/grow`, { Origin: origin }), 404);
  assert.equal(await statusOf(`${origin}/grow`, { Authorization: "Bearer wrong" }), 404);
  assert.equal(await statusOf(`${page}grow`, { Origin: origin }), 404);
  assert.equal(await (await fetch(page)).text(), PAGE);
}, { readPage: async () => GROWN_PAGE }));

test("a page that connects only after a chapter has arrived is told so", () => withServer(async ({ origin, page, agent }) => {
  await fetch(`${origin}/grow`, { method: "POST", headers: agent, body: "{}" });
  const firstEvents = async (chapters) => (await (await fetch(`${page}events?chapters=${chapters}`)).body.pipeThrough(new TextDecoderStream()).getReader().read()).value;
  assert.equal(await firstEvents(0), ": open\n\nevent: grown\ndata: {}\n\n");
  assert.equal(await firstEvents(1), ": open\n\n");
}, { readPage: async () => GROWN_PAGE }));

test("an older file that lacks a chapter does not take it from the open page", () => withServer(async ({ origin, page, agent }) => {
  const grown = await fetch(`${origin}/grow`, { method: "POST", headers: agent, body: "{}" });
  assert.deepEqual([grown.status, await grown.json()], [409, { error: "The file lacks a chapter that the open page has. Run grow again if another one ran at the same time. If the chapter was renamed or removed, open the page again." }]);
  assert.equal(await (await fetch(page)).text(), GROWN_PAGE);
}, { html: GROWN_PAGE, readPage: async () => PAGE }));

test("a file that holds another lesson by now does not replace the open page", () => withServer(async ({ origin, page, agent }) => {
  const grown = await fetch(`${origin}/grow`, { method: "POST", headers: agent, body: "{}" });
  assert.deepEqual([grown.status, await grown.json()], [409, { error: "The file holds another lesson by now." }]);
  assert.equal(await (await fetch(page)).text(), PAGE);
}, { readPage: async () => pageOf({ ...OVERVIEW, id: "pump" }) }));

test("foreign websites and wrong keys are turned away", () => withServer(async ({ origin, page }) => {
  const foreign = await fetch(`${page}ask`, { method: "POST", headers: { Origin: "https://example.org" }, body: "{}" });
  assert.equal(foreign.status, 403);
  assert.equal((await fetch(`${origin}/wait`, { headers: { Authorization: "Bearer wrong" } })).status, 404);
  assert.equal((await fetch(`${origin}/send`, { method: "POST", headers: { Authorization: "Bearer wrong" }, body: '{"beats":[]}' })).status, 404);
  assert.equal((await fetch(`${origin}/`)).status, 404);
}));

test("the page is served only under its own address, not under a foreign name", () => withServer(async ({ origin, page }) => {
  assert.equal(await statusWithHost(page, new URL(origin).host), 200);
  assert.equal(await statusWithHost(page, "example.org"), 403);
}));

test("a recording that is too large is refused", () => withServer(async ({ origin, page }) => {
  const send = (bytes) => fetch(`${page}speech`, { method: "POST", headers: { Origin: origin }, body: Buffer.alloc(bytes) });
  assert.equal((await send(2 * 1024 * 1024)).status, 200);
  assert.equal((await send(2 * 1024 * 1024 + 1)).status, 400);
}, { hear: async () => "" }));

test("without an open page no answer is accepted", () => withServer(async ({ origin, agent }) => {
  const sent = await fetch(`${origin}/send`, { method: "POST", headers: agent, body: '{"beats":[]}' });
  assert.equal(sent.status, 409);
}));

test("speech becomes text, but only for the own page", () => withServer(async ({ origin, page }) => {
  const send = (from) => fetch(`${page}speech`, { method: "POST", headers: { Origin: from }, body: Buffer.alloc(8) });
  assert.deepEqual(await (await send(origin)).json(), { text: "heard 8 bytes" });
  assert.equal((await send("https://example.org")).status, 403);
}, { hear: async (bytes) => `heard ${bytes.length} bytes` }));

test("the address the browser is started with leads to the page once", () => withServer(async ({ page, opening }) => {
  const first = await fetch(opening, { redirect: "manual" });
  assert.deepEqual([first.status, new URL(first.headers.get("location"), opening).href], [303, page]);
  assert.equal((await fetch(opening, { redirect: "manual" })).status, 404);
}));

test("a minute of speech reaches the session whole, and more than that is refused", () => withServer(async ({ origin, page, agent }) => {
  const spoken = "word ".repeat(300).trim();
  assert.equal((await ask({ origin, page }, { question: spoken })).status, 200);
  assert.equal((await (await fetch(`${origin}/wait`, { headers: agent })).json()).question, spoken);
  assert.equal((await ask({ origin, page }, { question: "word ".repeat(1000) })).status, 400);
}));
