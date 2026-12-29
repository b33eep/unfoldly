import assert from "node:assert/strict";
import { test } from "node:test";
import { loadLanguage } from "../src/languages.js";

const folder = new URL("./fixtures/languages/", import.meta.url);

test("English and German ship", async () => {
  assert.equal((await loadLanguage("en")).texts.next, "Next");
  assert.equal((await loadLanguage("de")).texts.next, "Weiter");
});

test("a language is found by its folder alone", async () => {
  const invented = await loadLanguage("qaa", { folder });
  assert.equal(invented.texts.next, "Txen");
  assert.equal(invented.toSpeech("Zup 7"), "Zup vup");
});

test("a language nobody finished says what is missing", async () => {
  await assert.rejects(loadLanguage("qab", { folder }), (error) => {
    assert.match(error.message, /"qab" is not complete/);
    assert.match(error.message, /texts\.pause\b/);
    assert.match(error.message, /credits/);
    assert.doesNotMatch(error.message, /texts\.start\b/);
    return true;
  });
});

test("a copied folder that still carries the old code is turned away", async () => {
  await assert.rejects(loadLanguage("qac", { folder }), /folder "qac" calls itself "qaa"/);
});

test("an unknown language names the ones there are", async () => {
  await assert.rejects(loadLanguage("fr"), /no language "fr".*de, en/);
  await assert.rejects(loadLanguage("../src"), /not a language code/);
});
