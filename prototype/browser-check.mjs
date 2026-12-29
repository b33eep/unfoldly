// Spielt die Lektion in Chrome durch und legt Bilder in bilder/ ab.
import { spawn, execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";

const { default: puppeteer } = await import(createRequire(join(homedir(), ".claude/skills/visualize/package.json")).resolve("puppeteer-core"));
const live = spawn("node", ["live.mjs", "open", "fertig/ontologie.html", "--no-browser"]);
const url = await new Promise((resolve) => live.stdout.once("data", (data) => resolve(String(data).trim())));
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--use-angle=metal", "--mute-audio"] });
const page = await browser.newPage(), problems = [];
page.on("pageerror", (error) => problems.push(error.message));
page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
const shot = (name) => page.screenshot({ path: `bilder/${name}.png` });
const rest = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const state = () => page.evaluate(() => globalThis.lektion.state());
const finished = () => page.waitForFunction(() => globalThis.lektion.state().done, { timeout: 40000 });

await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
await page.setViewport({ width: 1280, height: 800 });
await page.goto(url);
await rest(900); await shot("0-anfang");
await page.click("#start");
await rest(1500); await shot("1-erster-satz");
const began = Date.now(); await finished();
console.log("Schritt 1 gesprochen in", ((Date.now() - began + 1500) / 1000).toFixed(1), "s, Ton lief:", await page.evaluate(() => document.getElementById("sound").getAttribute("aria-label")));
for (const [step, name] of [[1, "begriffe"], [3, "zuordnung"], [4, "regel"]]) {
  await page.click(`#progress button:nth-child(${step + 1})`); await rest(step === 4 ? 4500 : 1600); await shot(`${step + 1}-${name}`);
}
await page.click("#sound"); await page.click("#progress button:nth-child(6)"); await finished(); await page.click("#sound"); await rest(700); await shot("6-antwort");
console.log("Vorschläge:", await page.$$eval("#suggestions button", (all) => all.map((b) => b.textContent)));
await page.click("#suggestions button"); await rest(1800); await shot("7-ohne-regel");
const waiting = spawn("node", ["live.mjs", "wait"]);
const question = new Promise((resolve) => waiting.stdout.once("data", (data) => resolve(JSON.parse(data))));
await page.type("#question", "Und wenn die Presse ausfällt?"); await page.keyboard.press("Enter");
await rest(500); await shot("8-frage");
const { parts, controls, ...asked } = await question; console.log("Angekommen:", JSON.stringify(asked));
execFileSync("node", ["live.mjs", "send", "--say", "Dann wartet nur Weber. Auf Presse 2 läuft nämlich nur Auftrag 130.", "--show", '{"view":5,"press":1}', "--focus", "geraete,auftraege,kunden,weg,antwort"]);
await rest(1800); await shot("9-antwort-live"); console.log("Nach der Antwort:", JSON.stringify(await state()));
await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]); await page.click("#more"); await rest(500); await shot("10-hell-quellen");
await page.setViewport({ width: 390, height: 780 }); await page.click("#more"); await rest(600); await shot("11-schmal");
console.log("Fehler:", problems.length ? problems : "keine");
await browser.close();
await new Promise((resolve) => live.once("exit", resolve));
console.log("Verbindung beendet sich, wenn die Seite zugeht: ja");
process.exit(problems.length ? 1 : 0);
