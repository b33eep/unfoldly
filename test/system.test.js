import assert from "node:assert/strict";
import { test } from "node:test";
import { systemFor } from "../src/system.js";

const mac = systemFor({ platform: "darwin", env: {}, home: "/Users/reader" });
const linux = systemFor({ platform: "linux", env: {}, home: "/home/reader" });
const windows = systemFor({ platform: "win32", env: { SystemRoot: "D:\\Windows", APPDATA: "C:\\Users\\reader\\AppData\\Roaming" }, home: "C:\\Users\\reader" });
const PAGE = "http://127.0.0.1:5000/open/abc";

test("each system opens a page in the usual browser", () => {
  assert.deepEqual(mac.browserCommand(PAGE), ["open", [PAGE]]);
  assert.deepEqual(linux.browserCommand(PAGE), ["xdg-open", [PAGE]]);
  assert.deepEqual(windows.browserCommand(PAGE), ["D:\\Windows\\System32\\rundll32.exe", ["url.dll,FileProtocolHandler", PAGE]]);
});

test("Windows unpacks with its own tar, because the one of Git Bash opens neither a ZIP file nor a path with a drive", () => {
  assert.deepEqual(windows.unpackCommand("C:\\cache\\voice.zip", "C:\\cache\\new"), ["D:\\Windows\\System32\\tar.exe", ["-xf", "C:\\cache\\voice.zip", "-C", "C:\\cache\\new"]]);
  assert.deepEqual(mac.unpackCommand("/cache/voice.tar.gz", "/cache/new"), ["tar", ["-xf", "/cache/voice.tar.gz", "-C", "/cache/new"]]);
  assert.deepEqual(linux.unpackCommand("/cache/voice.tar.gz", "/cache/new"), ["tar", ["-xf", "/cache/voice.tar.gz", "-C", "/cache/new"]]);
});

test("a program carries the ending its system asks for", () => {
  assert.deepEqual([mac, linux, windows].map((system) => system.programFile("pocket-tts")), ["pocket-tts", "pocket-tts", "pocket-tts.exe"]);
});

test("Node versions beside the usual one are found where nvm puts them", () => {
  assert.equal(mac.nodeVersions.folder, "/Users/reader/.nvm/versions/node");
  assert.equal(mac.nodeVersions.program("v24.1.0"), "/Users/reader/.nvm/versions/node/v24.1.0/bin/node");
  assert.equal(systemFor({ platform: "linux", env: { NVM_DIR: "/opt/nvm" }, home: "/home/reader" }).nodeVersions.folder, "/opt/nvm/versions/node");
  assert.equal(windows.nodeVersions.program("v24.1.0"), "C:\\Users\\reader\\AppData\\Roaming\\nvm\\v24.1.0\\node.exe");
  assert.equal(systemFor({ platform: "win32", env: { NVM_HOME: "D:\\nvm" }, home: "C:\\Users\\reader" }).nodeVersions.folder, "D:\\nvm");
});

test("npm is looked for where the installers of Node put it", () => {
  assert.deepEqual(windows.npmCliCandidates("C:\\Program Files\\nodejs\\node.exe"), ["C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js"]);
  assert.deepEqual(mac.npmCliCandidates("/opt/homebrew/Cellar/node/24.1.0/bin/node"), [
    "/opt/homebrew/Cellar/node/24.1.0/lib/node_modules/npm/bin/npm-cli.js",
    "/opt/homebrew/Cellar/node/24.1.0/libexec/lib/node_modules/npm/bin/npm-cli.js",
  ]);
  assert.deepEqual(linux.npmCliCandidates("/usr/bin/node")[0], "/usr/lib/node_modules/npm/bin/npm-cli.js");
});

test("a machine is named by its system and its processor", () => {
  assert.equal(systemFor({ platform: "win32", arch: "x64" }).machine, "win32-x64");
  assert.equal(systemFor({ platform: "linux", arch: "arm64" }).machine, "linux-arm64");
});

test("Chrome draws with the graphics of macOS there, and with its own choice elsewhere", () => {
  assert.deepEqual([mac, linux, windows].map(({ chromeFlags }) => chromeFlags), [["--use-angle=metal"], [], []]);
});
