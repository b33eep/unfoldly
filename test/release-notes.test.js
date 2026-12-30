import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const SCRIPT = fileURLToPath(new URL("../scripts/release-notes.js", import.meta.url));
const notesOf = async (tag) => (await promisify(execFile)(process.execPath, [SCRIPT, tag])).stdout;

test("the version of the plugin has notes in the changelog, and no other version gets into them", async () => {
  const { version } = JSON.parse(await readFile(new URL("../.claude-plugin/plugin.json", import.meta.url), "utf8"));
  const notes = await notesOf(`v${version}`);
  assert.match(notes, /^### (Added|Changed|Fixed)$/m);
  assert.doesNotMatch(notes, /^## /m);
  assert.doesNotMatch(notes, /^ +[^ *-]/m, "GitHub would break a sentence that goes on in the next line");
});

test("a tag that is not the version of the plugin is refused", async () => {
  await assert.rejects(notesOf("v99.0.0"), /plugin\.json says .*, and the tag is "v99\.0\.0"/);
});
