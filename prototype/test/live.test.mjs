import assert from "node:assert/strict";
import { test } from "node:test";
import { createLessonServer, splitSentences, toBeats } from "../live.mjs";

const HTML = '<script id="lesson" type="application/json">{"title":"T","parts":{},"controls":{}}</script>';

async function withServer(run, options) {
  const { server, key, pagePath } = createLessonServer(HTML, options);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try { await run({ origin, page: origin + pagePath, agent: { Authorization: `Bearer ${key}` } }); }
  finally { server.closeAllConnections(); server.close(); }
}

test("teilt Text an Satzenden und lässt Zahlen ganz", () => {
  assert.deepEqual(splitSentences("Pumpe 7 steht. Wer wartet? Etwa 3.5 Tage."), ["Pumpe 7 steht.", "Wer wartet?", "Etwa 3.5 Tage."]);
});

test("Bild und Fokus gehören zum ersten Satz", () => {
  assert.deepEqual(toBeats({ say: "Eins. Zwei.", show: '{"view":5}', focus: "regel,pumpe" }), [{ text: "Eins.", show: { view: 5 }, focus: ["regel", "pumpe"] }, { text: "Zwei." }]);
});

test("eine Frage von der Seite kommt bei der Session an", () => withServer(async ({ origin, page, agent }) => {
  const waiting = fetch(`${origin}/wait`, { headers: agent }).then((response) => response.json());
  const asked = await fetch(`${page}ask`, { method: "POST", headers: { Origin: origin }, body: JSON.stringify({ question: "Warum?", step: 2 }) });
  assert.equal(asked.status, 200);
  assert.equal((await waiting).question, "Warum?");
}));

test("fremde Webseiten und falsche Schlüssel werden abgewiesen", () => withServer(async ({ origin, page }) => {
  const foreign = await fetch(`${page}ask`, { method: "POST", headers: { Origin: "https://example.org" }, body: "{}" });
  assert.equal(foreign.status, 403);
  assert.equal((await fetch(`${origin}/wait`, { headers: { Authorization: "Bearer falsch" } })).status, 404);
  assert.equal((await fetch(`${origin}/`)).status, 404);
}));

test("ohne offene Seite wird keine Antwort angenommen", () => withServer(async ({ origin, agent }) => {
  const sent = await fetch(`${origin}/send`, { method: "POST", headers: agent, body: '{"beats":[]}' });
  assert.equal(sent.status, 409);
}));

test("Gesprochenes wird zu Text, aber nur für die eigene Seite", () => withServer(async ({ origin, page }) => {
  const send = (from) => fetch(`${page}speech`, { method: "POST", headers: { Origin: from }, body: Buffer.alloc(8) });
  assert.deepEqual(await (await send(origin)).json(), { text: "8 Bytes gehört" });
  assert.equal((await send("https://example.org")).status, 403);
}, { listen: async (bytes) => `${bytes.length} Bytes gehört` }));
