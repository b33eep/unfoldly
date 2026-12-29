// Zeigt eine Lektion: ein Bild, ein paar Sätze, "Weiter" und ein Fragefeld.
import { startRecording } from "./mikrofon.js";

const lesson = JSON.parse(document.getElementById("lesson").textContent);
const el = Object.fromEntries(
  ["picture", "stage", "text", "ask", "question", "suggestions", "next", "progress", "again", "pause", "sound", "voice", "mic", "more", "panel", "intro", "start"]
    .map((id) => [id, document.getElementById(id)]),
);
const icon = (path) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const SPEAKER = '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>';
const ICON = {
  on: icon(`${SPEAKER}<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>`),
  off: icon(`${SPEAKER}<path d="m16 9.5 5 5m0-5-5 5"/>`),
  pause: icon('<path d="M9 6v12M15 6v12"/>'),
  play: icon('<path d="M8 5.5v13l10.5-6.5z"/>'),
  mic: icon('<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
  stop: icon('<rect x="7.5" y="7.5" width="9" height="9" rx="1.5"/>'),
  eve: icon('<circle cx="12" cy="8.5" r="4.75"/><path d="M12 13.25V21M8.75 17.5h6.5"/>'),
  michael: icon('<circle cx="10" cy="14" r="4.75"/><path d="M13.5 10.5 19 5M14.5 5H19v4.5"/>'),
  again: icon('<path d="M5 12a7 7 0 1 0 2.3-5.2M5 4.5v4h4"/>'),
};
const READING_MS_PER_LETTER = 58;
const VOICE_NAMES = { eve: "Frauenstimme", michael: "Männerstimme" };
const INVITE = "Frag oder sag etwas …";

const light = matchMedia("(prefers-color-scheme: light)");
const theme = () => (light.matches ? "light" : "dark");
const scene = globalThis.STUDIO_SCENE.mount(el.picture, { theme: theme() });
const player = new Audio();

let step = 0;
let sim = { ...lesson.start };
let turn = 0; // Jede neue Szene bekommt eine Nummer. Ältere Abläufe hören dann auf.
let inAside = false;
let paused = false;
let voice = lesson.voices[0];
let recording = null;
let scenePlayed = null; // Sätze und Ausgangsbild der laufenden Szene, für die Wiederholung.
let channel = null;

/** Was am Ende eines Schritts zu sehen ist, wenn man direkt dorthin springt. */
function simBefore(steps, start, index) {
  return steps.slice(0, index).flat().reduce((state, beat) => ({ ...state, ...beat.show }), { ...start });
}

function frame() {
  const { clientWidth, clientHeight } = el.stage;
  if (!clientHeight) return;
  const visible = 9.6, aspect = clientWidth / clientHeight;
  scene.setCamera("hero", Math.min(visible / lesson.frame.height, (visible * aspect) / lesson.frame.width));
  scene.resize();
}

function draw(last) {
  requestAnimationFrame((now) => {
    scene.update(Math.min(0.1, (now - last) / 1000), sim);
    draw(now);
  });
}

function writeWords(beats) {
  el.text.classList.remove("done");
  el.text.replaceChildren(...beats.flatMap((beat) => {
    const sentence = document.createElement("span");
    sentence.textContent = beat.text;
    return [sentence, " "];
  }));
}

function sayBeat(beat, mine) {
  return new Promise((resolve) => {
    const finish = () => { player.onended = player.onerror = null; resolve(); };
    const readQuietly = () => setTimeout(finish, 600 + beat.text.length * READING_MS_PER_LETTER);
    if (!beat.audio?.[voice]) { readQuietly(); return; }
    // Ohne Ton läuft die Spur stumm weiter. So bleiben Text und Bild im gleichen Takt.
    player.src = beat.audio[voice];
    player.onended = finish;
    player.onerror = readQuietly;
    if (!paused) player.play().catch((error) => { if (mine === turn && error.name !== "AbortError") readQuietly(); });
  });
}

/** Spricht die Sätze nacheinander. Das Bild ändert sich mit dem Satz, zu dem es gehört. */
async function tell(beats) {
  const mine = ++turn;
  player.pause();
  scenePlayed = { beats, sim: { ...sim } };
  setPaused(false);
  el.next.classList.remove("ready");
  writeWords(beats);
  showPauseIcon();
  const sentences = el.text.querySelectorAll("span");
  for (const [i, beat] of beats.entries()) {
    sentences.forEach((sentence, j) => sentence.classList.toggle("now", j === i));
    sim = { ...sim, ...beat.show };
    if (beat.focus !== undefined || i === 0) scene.setFocus(beat.focus ?? null);
    await sayBeat(beat, mine);
    if (mine !== turn) return;
  }
  el.text.classList.add("done");
  scene.setFocus(null);
  el.next.classList.add("ready");
  showPauseIcon();
  showSuggestions();
}

function showStep(index) {
  step = index;
  inAside = false;
  sim = simBefore(lesson.steps, lesson.start, index);
  [...el.progress.children].forEach((mark, i) => {
    mark.classList.toggle("past", i < index);
    if (i === index) mark.setAttribute("aria-current", "step"); else mark.removeAttribute("aria-current");
  });
  el.suggestions.replaceChildren();
  labelNext();
  tell(lesson.steps[index]);
}

const isLast = () => step === lesson.steps.length - 1;

function labelNext() {
  el.next.textContent = inAside ? "Zurück zum Thema" : isLast() ? "Von vorn" : "Weiter";
}

function goOn() {
  if (inAside) { showStep(step); return; }
  showStep(isLast() ? 0 : step + 1);
}

function showSuggestions() {
  if (!isLast() && !inAside) return;
  const open = lesson.asides.filter((aside) => !aside.told);
  el.suggestions.replaceChildren(...open.map((aside) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = aside.question;
    button.onclick = () => { aside.told = true; tellAside(aside.beats); };
    return button;
  }));
}

function tellAside(beats) {
  inAside = true;
  sim = { ...sim, norule: 0, wrong: 0 };
  el.suggestions.replaceChildren();
  labelNext();
  tell(beats);
}

function sendQuestion(event) {
  event.preventDefault();
  const question = el.question.value.trim();
  if (!question) return;
  el.question.value = "";
  ask(question);
}

async function ask(question) {
  const mine = ++turn;
  player.pause();
  inAside = true;
  labelNext();
  el.suggestions.replaceChildren();
  writeWords([{ text: question }]);
  el.text.classList.add("done");
  scene.setFocus(null);
  el.question.placeholder = "Claude überlegt …";
  const response = await fetch("ask", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, step: step + 1, sentence: lesson.steps[step].map((beat) => beat.text).join(" "), show: sim }),
  }).catch(() => null);
  if (!response?.ok && mine === turn) { el.question.placeholder = INVITE; writeWords([{ text: "Die Verbindung zu Claude ist zu. Öffne die Lektion neu aus der Session." }]); el.text.classList.add("done"); }
}

function showMic(state) {
  el.mic.innerHTML = state === "listening" ? ICON.stop : ICON.mic;
  el.mic.classList.toggle("listening", state === "listening");
  el.mic.disabled = state === "busy";
  el.mic.setAttribute("aria-label", state === "listening" ? "Fertig gesprochen" : "Sprechen");
  el.mic.title = state === "listening" ? "Fertig gesprochen" : "Sprechen (S)";
}

/** Hält die Lektion an, hört zu und schickt das Gesagte wie eine getippte Frage ab. */
async function talk() {
  if (recording) { recording.stop(); return; }
  if (el.mic.disabled) return;
  const interrupted = !isDone() && !paused;
  if (interrupted) togglePause();
  showMic("busy");
  el.question.placeholder = "Mikrofon wird geöffnet …";
  let hint = INVITE;
  try {
    const earReady = fetch("ear", { method: "POST" });
    recording = await startRecording((level) => el.mic.style.setProperty("--level", level));
    showMic("listening");
    el.question.placeholder = "Ich höre zu …";
    const samples = await recording.result;
    recording = null;
    showMic("busy");
    if (!samples) { hint = samples === null ? "Ich habe nichts gehört." : INVITE; return; }
    const slow = setTimeout(() => { el.question.placeholder = "Spracherkennung wird einmalig geladen …"; }, 1500);
    el.question.placeholder = "Einen Moment …";
    if (!(await earReady).ok) throw new Error("ear");
    const response = await fetch("speech", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: samples });
    clearTimeout(slow);
    if (!response.ok) throw new Error("speech");
    const { text } = await response.json();
    if (!text) { hint = "Das habe ich nicht verstanden."; return; }
    hint = null;
    ask(text);
  } catch (error) {
    hint = error.name === "NotAllowedError" ? "Das Mikrofon ist im Browser gesperrt." : "Das Zuhören hat nicht geklappt. Du kannst tippen.";
  } finally {
    recording = null;
    showMic("idle");
    if (hint) {
      el.question.placeholder = hint;
      if (interrupted && paused) togglePause();
    }
  }
}

function connect() {
  if (!location.protocol.startsWith("http")) return;
  channel = new EventSource("events");
  channel.onopen = () => { el.ask.hidden = false; };
  channel.addEventListener("answer", (event) => {
    el.question.placeholder = INVITE;
    tellAside(JSON.parse(event.data).beats);
  });
}

function setSound(on) {
  player.muted = !on;
  el.sound.innerHTML = on ? ICON.on : ICON.off;
  el.sound.setAttribute("aria-label", on ? "Stimme ausschalten" : "Stimme einschalten");
}

function setVoice(next) {
  const speaking = scenePlayed && !isDone() && !paused;
  voice = next;
  const other = VOICE_NAMES[otherVoice()];
  el.voice.innerHTML = ICON[voice];
  el.voice.setAttribute("aria-label", `${VOICE_NAMES[voice]}. Zur ${other} wechseln`);
  el.voice.title = `${VOICE_NAMES[voice]} (V wechselt)`;
  try { localStorage.setItem("stimme", voice); } catch { /* Ohne Speicher gilt die Wahl nur für diese Seite. */ }
  if (speaking) repeatSentence();
}
const otherVoice = () => lesson.voices[(lesson.voices.indexOf(voice) + 1) % lesson.voices.length];

function repeatSentence() {
  const at = [...el.text.querySelectorAll("span")].findIndex((sentence) => sentence.classList.contains("now"));
  const source = scenePlayed.beats[at]?.audio?.[voice];
  if (!source) return;
  player.src = source;
  player.play().catch(() => {});
}

const isDone = () => el.text.classList.contains("done");

function showPauseIcon() {
  const canPlay = paused || isDone();
  el.pause.innerHTML = canPlay ? ICON.play : ICON.pause;
  el.pause.setAttribute("aria-label", canPlay ? "Abspielen" : "Pause");
}

function setPaused(on) {
  paused = on;
  showPauseIcon();
}

function playAgain() {
  if (!scenePlayed) return;
  sim = { ...scenePlayed.sim };
  el.suggestions.replaceChildren();
  tell(scenePlayed.beats);
}

function togglePause() {
  if (isDone()) { playAgain(); return; }
  setPaused(!paused);
  if (paused) player.pause();
  // Wurde die Stimme in der Pause gewechselt, beginnt der Satz mit der neuen Stimme.
  else if (scenePlayed.beats.some((beat) => beat.audio?.[voice] === player.src)) player.play().catch(() => {});
  else repeatSentence();
}

function fillPanel() {
  const list = document.createElement("ul");
  list.append(...lesson.sources.map(({ title, url, note }) => {
    const item = document.createElement("li"), link = document.createElement("a"), small = document.createElement("small");
    Object.assign(link, { href: url, textContent: title, target: "_blank", rel: "noreferrer" });
    small.textContent = note;
    item.append(link, small);
    return item;
  }));
  const note = document.createElement("p");
  note.textContent = lesson.note;
  const credits = document.createElement("p");
  credits.textContent = lesson.credits;
  el.panel.append(list, note, credits);
}

function togglePanel(open = el.panel.hidden) {
  el.panel.hidden = !open;
  el.more.setAttribute("aria-expanded", String(open));
}

function handleKey(event) {
  if (event.key === "Escape") { recording?.cancel(); togglePanel(false); el.question.blur(); return; }
  if (event.target === el.question || event.metaKey || event.ctrlKey || event.altKey || document.body.classList.contains("waiting")) return;
  if (event.key === "ArrowRight") goOn();
  else if (event.key === "ArrowLeft") showStep(inAside ? step : Math.max(0, step - 1));
  else if (event.key === " " && event.target.tagName !== "BUTTON") { event.preventDefault(); togglePause(); }
  else if (event.key.toLowerCase() === "r") playAgain();
  else if (event.key.toLowerCase() === "m") setSound(player.muted);
  else if (event.key.toLowerCase() === "v") setVoice(otherVoice());
  else if (event.key.toLowerCase() === "s" && !el.ask.hidden) { event.preventDefault(); talk(); }
}

function begin() {
  document.body.classList.remove("waiting");
  el.intro.remove();
  frame();
  showStep(0);
}

el.progress.append(...lesson.steps.map((_, i) => {
  const mark = document.createElement("button");
  mark.type = "button";
  mark.setAttribute("aria-label", `Schritt ${i + 1}`);
  mark.onclick = () => showStep(i);
  return mark;
}));
el.start.onclick = begin;
el.next.onclick = goOn;
el.ask.onsubmit = sendQuestion;
el.sound.onclick = () => setSound(player.muted);
el.pause.onclick = togglePause;
el.voice.onclick = () => setVoice(otherVoice());
el.mic.onclick = talk;
el.again.onclick = playAgain;
el.again.innerHTML = ICON.again;
el.more.onclick = () => togglePanel();
document.addEventListener("keydown", handleKey);
light.addEventListener("change", () => scene.setTheme(theme()));
new ResizeObserver(frame).observe(el.stage);
setSound(true);
showMic("idle");
let remembered;
try { remembered = localStorage.getItem("stimme"); } catch { /* Bei gesperrtem Speicher gilt die erste Stimme. */ }
setVoice(lesson.voices.includes(remembered) ? remembered : voice);
fillPanel();
connect();
frame();
draw(performance.now());
el.start.focus({ focusVisible: false });
globalThis.lektion = { state: () => ({ step, sim, inAside, paused, voice, listening: Boolean(recording), muted: player.muted, at: player.currentTime, saying: el.text.querySelector(".now")?.textContent, done: el.text.classList.contains("done") }) };
