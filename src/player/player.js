// Shows a lesson: one picture, a few sentences, "next" and a field to ask in.
import { controls, frame, mount } from "lesson-scene";
import { startConversation } from "./conversation.js";
import { ICON } from "./icons.js";
import { fillSourcesPanel } from "./sources-panel.js";
import { createTelling } from "./telling.js";

const VOICE_MEMORY = "unfoldly-voice";

const lesson = JSON.parse(document.getElementById("lesson").textContent);
const { texts } = lesson;
const el = Object.fromEntries(
  ["picture", "stage", "text", "ask", "question", "suggestions", "next", "progress", "again", "pause", "sound", "voice", "mic", "more", "panel", "intro", "start"]
    .map((id) => [id, document.getElementById(id)]),
);
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => values[name]);

const light = matchMedia("(prefers-color-scheme: light)");
const theme = () => (light.matches ? "light" : "dark");
const scene = mount(el.picture, { theme: theme(), words: lesson.words });

let step = 0;
let aside = null; // While something beside the lesson is shown: the picture the lesson was left with.
let voice = rememberedVoice() ?? lesson.voices[0];

const telling = createTelling({ text: el.text, scene, picture: { ...lesson.start }, voice, onStatus: followStatus });
const isLast = () => step === lesson.steps.length - 1;

function showStatus(status) {
  const canPlay = status !== "telling";
  el.pause.innerHTML = canPlay ? ICON.play : ICON.pause;
  el.pause.setAttribute("aria-label", canPlay ? texts.play : texts.pause);
  el.next.classList.toggle("ready", status === "done");
  if (status === "done") showSuggestions(); else el.suggestions.replaceChildren();
}

function followStatus(status) {
  showStatus(status);
  // Whatever is told now would speak into an open microphone.
  if (status === "telling") conversation.callOff();
}

/** What there is to see just before a step, when somebody jumps right to it. */
function pictureBefore(index) {
  return Object.assign({ ...lesson.start }, ...lesson.steps.slice(0, index).flat().map((beat) => beat.show));
}

// What reaches the end of its frame shall not touch the edge of the page.
const FILLED = 0.97;

function fitPicture() {
  const { clientWidth, clientHeight } = el.stage;
  if (!clientHeight) return;
  const visibleWidth = (frame.visibleHeight * clientWidth) / clientHeight;
  scene.setCamera("hero", FILLED * Math.min(frame.visibleHeight / frame.height, visibleWidth / frame.width));
  scene.resize();
}

function draw(last) {
  requestAnimationFrame((now) => {
    scene.update((now - last) / 1000, telling.picture());
    draw(now);
  });
}

function markStep(index) {
  step = index;
  aside = null;
  [...el.progress.children].forEach((mark, i) => {
    mark.classList.toggle("past", i < index);
    if (i === index) mark.setAttribute("aria-current", "step"); else mark.removeAttribute("aria-current");
  });
  labelNext();
}

function showStep(index) {
  markStep(index);
  telling.tell(lesson.steps[index], pictureBefore(index));
}

/** Shows a step, or an aside after the last step, the way it stands once it has been told, or at one of its sentences. */
function showStill({ step: index = lesson.steps.length - 1, aside: number, sentence }) {
  openStage();
  markStep(index);
  if (number === undefined) {
    telling.showStill(lesson.steps[index], pictureBefore(index), sentence);
    return;
  }
  aside = pictureBefore(lesson.steps.length);
  lesson.asides[number].told = true;
  labelNext();
  telling.showStill(lesson.asides[number].beats, aside, sentence);
}

function labelNext() {
  if (aside) el.next.textContent = texts.backToTopic;
  else el.next.textContent = isLast() ? texts.fromTheStart : texts.next;
}

function goOn() {
  if (aside) showStep(step);
  else showStep(isLast() ? 0 : step + 1);
}

function showSuggestions() {
  if (!isLast() && !aside) return;
  const open = lesson.asides.filter((prepared) => !prepared.told);
  el.suggestions.replaceChildren(...open.map((prepared) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = prepared.question;
    button.onclick = () => {
      prepared.told = true;
      tellAside(prepared.beats);
    };
    return button;
  }));
}

function enterAside() {
  aside ??= telling.picture();
  labelNext();
}

/** What an aside changes in the picture holds for that aside only. The next one starts from the lesson again. */
function tellAside(beats) {
  enterAside();
  telling.tell(beats, aside);
}

/** An answer without a picture of its own talks about the one the reader sees. */
function tellAnswer(beats) {
  enterAside();
  telling.tell(beats, beats.some((beat) => beat.show) ? aside : telling.picture());
}

function showQuestion(question) {
  enterAside();
  return telling.show(question);
}

function setSound(on) {
  telling.setMuted(!on);
  el.sound.innerHTML = on ? ICON.soundOn : ICON.soundOff;
  el.sound.setAttribute("aria-label", on ? texts.soundOff : texts.soundOn);
}

const otherVoice = () => lesson.voices[(lesson.voices.indexOf(voice) + 1) % lesson.voices.length];

function labelVoice() {
  const names = { current: voice.name, other: otherVoice().name };
  el.voice.innerHTML = ICON[voice.kind];
  el.voice.setAttribute("aria-label", fill(texts.switchVoice, names));
  el.voice.title = fill(texts.voiceHint, names);
}

function switchVoice() {
  voice = otherVoice();
  labelVoice();
  try { localStorage.setItem(VOICE_MEMORY, voice.id); } catch { /* Without storage the choice holds for this page only. */ }
  telling.setVoice(voice);
}

function rememberedVoice() {
  try {
    return lesson.voices.find(({ id }) => id === localStorage.getItem(VOICE_MEMORY));
  } catch {
    return undefined;
  }
}

function togglePanel(open = el.panel.hidden) {
  el.panel.hidden = !open;
  el.more.setAttribute("aria-expanded", String(open));
}

function fillProgress() {
  el.progress.append(...lesson.steps.map((_, i) => {
    const mark = document.createElement("button");
    mark.type = "button";
    mark.setAttribute("aria-label", fill(texts.step, { number: i + 1 }));
    mark.onclick = () => showStep(i);
    return mark;
  }));
}

const conversation = startConversation({
  form: el.ask,
  field: el.question,
  button: el.mic,
  texts,
  lesson: {
    whereabouts: () => ({ step: step + 1, sentence: telling.sentences(), show: telling.picture() }),
    showQuestion,
    showNotice: telling.show,
    tellAnswer,
    interrupt: telling.interrupt,
  },
});

const KEYS = {
  ArrowRight: goOn,
  ArrowLeft: () => showStep(aside ? step : Math.max(0, step - 1)),
  " ": telling.togglePause,
  r: telling.repeat,
  m: () => setSound(telling.isMuted()),
  v: switchVoice,
  s: conversation.talk,
};

function handleKey(event) {
  if (event.key === "Escape") {
    conversation.callOff();
    togglePanel(false);
    el.question.blur();
    return;
  }
  const isTyping = event.target === el.question || event.metaKey || event.ctrlKey || event.altKey;
  if (isTyping || document.body.classList.contains("waiting")) return;
  // On a button the space bar presses that button.
  if (event.key === " " && event.target.tagName === "BUTTON") return;
  const act = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!act) return;
  event.preventDefault();
  act();
}

function openStage() {
  document.body.classList.remove("waiting");
  el.intro.remove();
  fitPicture();
}

function begin() {
  openStage();
  showStep(0);
}

el.start.onclick = begin;
el.next.onclick = goOn;
el.sound.onclick = () => setSound(telling.isMuted());
el.pause.onclick = telling.togglePause;
el.voice.onclick = switchVoice;
el.again.onclick = telling.repeat;
el.again.innerHTML = ICON.repeat;
el.more.onclick = () => togglePanel();
document.addEventListener("keydown", handleKey);
light.addEventListener("change", () => scene.setTheme(theme()));
new ResizeObserver(fitPicture).observe(el.stage);

fillProgress();
fillSourcesPanel(el.panel, lesson);
setSound(true);
labelVoice();
fitPicture();
draw(performance.now());
el.start.focus({ focusVisible: false });

// For the check of a lesson, for the browser tests, and for anybody who looks into the page.
globalThis.unfoldly = {
  scene,
  controls,
  showStill,
  state: () => ({
    ...telling.state(),
    step,
    sim: telling.picture(),
    inAside: Boolean(aside),
    paused: telling.status() === "paused",
    done: telling.status() === "done",
    voice: voice.id,
    muted: telling.isMuted(),
    listening: conversation.isListening(),
  }),
};
