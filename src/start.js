#!/usr/bin/env node
// Starts unfoldly from a plugin folder that has just been installed: finds a Node that is new enough, brings what is
// missing, runs the command.
// This file uses nothing from outside, because it runs before anything is installed.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OLDEST_NODE = 24;
const PLUGIN = fileURLToPath(new URL("../", import.meta.url));
const NEEDED = ["three", "esbuild", "puppeteer-core", "sherpa-onnx-node"];

function installWhatIsMissing() {
  if (NEEDED.every((name) => existsSync(join(PLUGIN, "node_modules", name, "package.json")))) return;
  console.error("Installing what unfoldly needs, only this once …");
  // Where npm lies: on Windows, on macOS and Linux, with Homebrew. As a script it starts the same way everywhere.
  const beside = dirname(process.execPath);
  const npm = [["node_modules"], ["..", "lib", "node_modules"], ["..", "libexec", "lib", "node_modules"]]
    .map((folder) => join(beside, ...folder, "npm", "bin", "npm-cli.js")).find((file) => existsSync(file));
  if (!npm) throw new Error(`npm was not found beside Node. Run "npm ci --omit=dev --ignore-scripts" in ${PLUGIN} once.`);
  execFileSync(process.execPath, [npm, "ci", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"], { cwd: PLUGIN, stdio: ["ignore", 2, 2] });
}

const majorOf = (version) => Number(version.replace(/^v/, "").split(".")[0]);

/** Many people have an older Node as their usual one, and a newer one beside it. */
function findNewerNode() {
  const folder = join(process.env.NVM_DIR ?? join(homedir(), ".nvm"), "versions", "node");
  if (!existsSync(folder)) return undefined;
  const [newest] = readdirSync(folder).filter((version) => majorOf(version) >= OLDEST_NODE)
    .sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
  return newest && join(folder, newest, "bin", "node");
}

/** Runs the same command with another Node, and ends together with it. */
function runWith(node) {
  const child = spawn(node, process.argv.slice(1), { stdio: "inherit" });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => child.kill(signal));
  child.on("exit", (code) => { process.exitCode = code ?? 1; process.exit(); });
}

try {
  if (majorOf(process.version) >= OLDEST_NODE) {
    installWhatIsMissing();
    await import("./cli.js");
  } else {
    const newer = findNewerNode();
    if (!newer) throw new Error(`unfoldly needs Node ${OLDEST_NODE} or later, and this is ${process.version} (${process.execPath}).`);
    runWith(newer);
  }
} catch (error) {
  console.error(`unfoldly: ${error.message}`);
  process.exitCode = 1;
}
