import assert from "node:assert/strict";
import { request as httpRequest } from "node:http";
import { test } from "node:test";
import { createLessonServer } from "../src/live/lesson-server.js";

const PAGE = '<script id="lesson" type="application/json">{"title":"T","parts":{},"controls":{}}</script>';

async function withServer(run, options) {
  const { server, key, pagePath, openingPath } = createLessonServer(PAGE, options);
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
  assert.equal((await events.read()).value, 'event: answer\ndata: {"beats":[{"text":"Because."}]}\n\n');
}));

test("foreign websites and wrong keys are turned away", () => withServer(async ({ origin, page }) => {
  const foreign = await fetch(`${page}ask`, { method: "POST", headers: { Origin: "https://example.org" }, body: "{}" });
  assert.equal(foreign.status, 403);
  assert.equal((await fetch(`${origin}/wait`, { headers: { Authorization: "Bearer wrong" } })).status, 404);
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
  const ask = (question) => fetch(`${page}ask`, { method: "POST", headers: { Origin: origin }, body: JSON.stringify({ question }) });
  const spoken = "word ".repeat(300).trim();
  assert.equal((await ask(spoken)).status, 200);
  assert.equal((await (await fetch(`${origin}/wait`, { headers: agent })).json()).question, spoken);
  assert.equal((await ask("word ".repeat(1000))).status, 400);
}));
