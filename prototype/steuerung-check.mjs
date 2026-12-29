// Prüft Pause, Wiederholen und Stimme in Chrome.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { default: puppeteer } = await import(createRequire(join(homedir(), ".claude/skills/visualize/package.json")).resolve("puppeteer-core"));
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--use-angle=metal", "--mute-audio"] });
const page = await browser.newPage(), problems = [];
page.on("pageerror", (error) => problems.push(error.message));
const rest = (ms) => new Promise((done) => setTimeout(done, ms));
const state = () => page.evaluate(() => globalThis.lektion.state());
const label = (id) => page.$eval(`#${id}`, (button) => button.getAttribute("aria-label"));
const expect = (name, ok) => { console.log(ok ? "✔" : "✖", name); if (!ok) problems.push(name); };

await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
await page.setViewport({ width: 1280, height: 800 });
await page.goto(pathToFileURL(resolve("fertig/ontologie.html")).href);
await page.click("#start"); await rest(1500);
await page.screenshot({ path: "bilder/12-symbole.png" });
await page.click("#pause"); const held = await state(); await rest(1200); const still = await state();
expect("Pause hält die Stimme an", held.paused && held.at === still.at && held.saying === still.saying);
expect("Symbol zeigt dann Abspielen", await label("pause") === "Abspielen");
await page.screenshot({ path: "bilder/13-pause.png" });
await page.click("#pause"); await rest(700);
expect("Abspielen macht an derselben Stelle weiter", (await state()).at > held.at || (await state()).saying !== held.saying);
await rest(3500); const later = (await state()).saying; await page.click("#again"); await rest(300);
expect("Wiederholen beginnt beim ersten Satz", later !== held.saying && (await state()).saying === held.saying);
await page.click("#sound"); const before = (await state()).at; await rest(700); const muted = await state();
expect("Stimme aus: Text läuft im gleichen Takt weiter", muted.muted && muted.at > before);
await page.click("#sound"); expect("Stimme wieder an", !(await state()).muted);
await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press("Space"); expect("Leertaste pausiert", (await state()).paused);
await page.click("#next"); await rest(400); expect("Weiter hebt die Pause auf", !(await state()).paused && (await state()).step === 1);
await page.click("#progress button:nth-child(3)"); await page.waitForFunction(() => globalThis.lektion.state().done, { timeout: 25000 });
expect("Am Ende steht Abspielen", await label("pause") === "Abspielen"); await page.click("#pause"); await rest(300); expect("Abspielen am Ende wiederholt den Schritt", !(await state()).done && (await state()).step === 2);
expect("Ohne Session kein Fragefeld", await page.$eval("#ask", (form) => form.hidden));
await browser.close();
console.log("Fehler:", problems.length ? problems : "keine");
process.exit(problems.length ? 1 : 0);
