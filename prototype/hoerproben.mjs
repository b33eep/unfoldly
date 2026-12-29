// Legt eine Seite mit Hörproben an, damit man die Stimmen vergleichen kann.
import { writeFile } from "node:fs/promises";
import { voiceBeats } from "./voice.mjs";

const VOICES = {
  "Deutsche Aufnahme": ["juergen"],
  "Andere Muttersprache, sprechen hier Deutsch": ["vera", "eve", "michael", "anna", "mary", "jane", "fantine", "eponine", "azelma", "cosette", "caro_davy", "alba", "estelle", "lola", "charles", "george", "paul", "jean", "javert", "marius", "peter_yearsley", "stuart_bell", "bill_boerst", "giovanni", "rafael"],
};
const nameOf = (voice) => voice.split("_").map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
const beat = { text: "Ein Betrieb fragt seine KI: Wer wartet, wenn Pumpe 7 ausfällt? Eine Ontologie beschreibt genau, was es in einem Bereich gibt." };
const groups = [];
for (const [title, voices] of Object.entries(VOICES)) {
  const samples = await Promise.all(voices.map(async (voice) => {
    const [{ audio }] = await voiceBeats([beat], [voice]);
    return `<section><h3>${nameOf(voice)}</h3><audio controls preload="none" src="${audio[voice]}"></audio></section>`;
  }));
  groups.push(`<h2>${title}</h2>${samples.join("")}`);
}
// Startet eine Probe, hält sie die anderen an.
const onlyOne = 'addEventListener("play",e=>document.querySelectorAll("audio").forEach(a=>a!==e.target&&a.pause()),true)';
await writeFile("fertig/hoerproben.html", `<!DOCTYPE html><html lang="de"><meta charset="utf-8"><title>Hörproben</title><link rel="icon" href="data:,"><style>:root{color-scheme:light dark}body{font:1.1rem/1.5 ui-sans-serif,-apple-system,"Segoe UI",sans-serif;max-width:38rem;margin:4rem auto;padding:0 1.5rem}h1{font-size:2rem;line-height:1.15}h2{font-size:1.2rem;margin:2.5rem 0 1rem}section{display:grid;grid-template-columns:9rem 1fr;align-items:center;gap:1rem;margin:.5rem 0}h3{font-size:1rem;margin:0}audio{width:100%}</style><h1>Welche Stimme gefällt dir?</h1><p>${beat.text}</p>${groups.join("")}<script>${onlyOne}</script></html>`);
