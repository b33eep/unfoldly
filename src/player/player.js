// Shows a lesson and its chapters, one at a time: one picture, a few sentences, "next" and a field to ask in.
import { startConversation } from "./conversation.js";
import { readOverview, runScenesOf } from "./page-data.js";
import { ICON } from "./icons.js";
import { fillSourcesPanel } from "./sources-panel.js";
import { createTelling } from "./telling.js";
import { createTrial } from "./trial.js";

const VOICE_MEMORY = "unfoldly-voice";

const overview = readOverview(document);
const { texts, voices, credits } = overview;
const el = Object.fromEntries(
  ["picture", "stage", "text", "trial", "ask", "question", "suggestions", "next", "progress", "again", "pause", "sound", "voice", "mic", "more", "panel", "intro", "title", "start"]
    .map((id) => [id, document.getElementById(id)]),
);
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => values[name]);

const light = matchMedia("(prefers-color-scheme: light)");
const theme = () => (light.matches ? "light" : "dark");

let lesson; // The one that is open: the overview or a chapter.
let scene;
let { chapters } = overview;
let arrived = []; // The new chapters the reader has neither opened nor passed by going on in the overview.
let wayHere = []; // The lessons the reader left to get to the open one, each with the place they left it at.
let step = 0;
let aside = null; // While something beside the lesson is shown: the `picture` the lesson was left with, and what it had `told`.
let voice = rememberedVoice() ?? voices[0];

const trial = createTrial({ slider: el.trial, onTry: (change) => telling.tryOut(change) });
const telling = createTelling({ text: el.text, setFocus: (parts) => scene.setFocus(parts), trial, voice, onStatus: followStatus });
const isChapter = () => lesson !== overview;
/** Where a chapter leads back to: the lesson it was opened from. */
const lessonBefore = () => wayHere.at(-1)?.lesson ?? overview;
const isLast = () => step === lesson.steps.length - 1;

function showStatus(status) {
  const canPlay = status !== "telling";
  el.pause.innerHTML = canPlay ? ICON.play : ICON.pause;
  el.pause.setAttribute("aria-label", canPlay ? texts.play : texts.pause);
  el.next.classList.toggle("ready", status === "done");
  showSuggestions(status);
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
  const { frame } = lesson.scene;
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

/** The reader goes to another step by themselves. What was new in the overview then waits at its end. */
function goTo(index) {
  if (!isChapter()) arrived = [];
  showStep(index);
}

/** Shows a step, or an aside after the last step, the way it stands once it has been told, or at one of its sentences, with what the reader may `change` there. */
function showStill({ step: index = lesson.steps.length - 1, aside: number, sentence, change }) {
  openStage();
  markStep(index);
  if (number === undefined) {
    telling.showStill(lesson.steps[index], pictureBefore(index), { sentence, change });
    return;
  }
  aside = { picture: pictureBefore(lesson.steps.length) };
  lesson.asides[number].told = true;
  labelNext();
  telling.showStill(lesson.asides[number].beats, aside.picture, { sentence, change });
}

function labelNext() {
  if (aside) el.next.textContent = texts.backToTopic;
  else if (!isLast()) el.next.textContent = texts.next;
  else if (!isChapter()) el.next.textContent = texts.fromTheStart;
  else el.next.textContent = lessonBefore() === overview ? texts.backToOverview : texts.backToChapter;
}

function goOn() {
  // Who was trying something goes on where they were. Everybody else hears the step again.
  if (aside?.told?.change) goBackTo({ step, aside: null, told: aside.told });
  else if (aside) showStep(step);
  else if (!isLast()) goTo(step + 1);
  else if (isChapter()) location.hash = lessonBefore() === overview ? "" : addressOf(lessonBefore()).hash;
  else goTo(0);
}

/** The address of a chapter in this page, so that the way back in the browser leads out of it. Without the prefix it could name a button. */
const addressOf = ({ id }) => new URL(`#chapter-${encodeURIComponent(id)}`, location);

function linksTo(some, title) {
  if (!some.length) return [];
  const heading = document.createElement("p");
  heading.textContent = title;
  return [heading, ...some.map((chapter) => {
    const link = document.createElement("a");
    link.href = addressOf(chapter);
    link.textContent = chapter.question;
    return link;
  })];
}

function preparedQuestions() {
  return lesson.asides.filter((prepared) => !prepared.told).map((prepared) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = prepared.question;
    button.onclick = () => {
      prepared.told = true;
      tellAside(prepared.beats);
    };
    return button;
  });
}

/** What the reader can go on with once everything is told. What has just arrived is there at any moment. */
function showSuggestions(status) {
  const isOver = status === "done" && (isLast() || aside);
  const others = isOver && !isChapter() ? chapters.filter((chapter) => !arrived.includes(chapter)) : [];
  const next = [...(isOver ? preparedQuestions() : []), ...linksTo(others, texts.deeper), ...linksTo(arrived, texts.arrived)];
  const wording = (parts) => [...parts].map((part) => part.textContent).join("\n");
  if (wording(next) === wording(el.suggestions.children)) return;
  const focused = el.suggestions.contains(document.activeElement) ? document.activeElement.textContent : undefined;
  el.suggestions.replaceChildren(...next);
  next.find((part) => part.textContent === focused)?.focus({ preventScroll: true });
}

/** Takes new chapters over from the page as it is built by now, and returns whether that worked. Those the reader has already stay as they are. */
async function addChapters() {
  const newerPage = new DOMParser().parseFromString(await (await fetch("")).text(), "text/html");
  if (!runScenesOf(newerPage)) return false;
  const built = readOverview(newerPage);
  const known = new Map(chapters.map((chapter) => [chapter.id, chapter]));
  chapters = built.chapters.map((chapter) => known.get(chapter.id) ?? chapter);
  arrived = [...arrived, ...chapters.filter(({ id }) => !known.has(id))];
  showSuggestions(telling.status());
  return true;
}

function enterAside() {
  aside ??= { picture: telling.pictureAsTold(), told: telling.told() };
  labelNext();
}

/** What an aside changes in the picture holds for that aside only. The next one starts from the lesson again. */
function tellAside(beats) {
  enterAside();
  telling.tell(beats, aside.picture);
}

const withoutPicture = (beats) => beats.map((beat) => ({ ...beat, show: undefined, focus: undefined }));

/**
 * An answer without a picture of its own talks about the one the reader sees. What it changes there means another lesson if the reader has left the one it belongs to.
 * It hands nothing over to try, because nobody has checked that.
 */
function tellAnswer(answer) {
  const told = answer.beats.map((beat) => ({ ...beat, try: undefined }));
  const beats = answer.lesson === lesson.id ? told : withoutPicture(told);
  enterAside();
  telling.tell(beats, beats.some((beat) => beat.show) ? aside.picture : telling.picture());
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

const otherVoice = () => voices[(voices.indexOf(voice) + 1) % voices.length];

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
    return voices.find(({ id }) => id === localStorage.getItem(VOICE_MEMORY));
  } catch {
    return undefined;
  }
}

function togglePanel(open = el.panel.hidden) {
  el.panel.hidden = !open;
  el.more.setAttribute("aria-expanded", String(open));
}

function fillProgress() {
  el.progress.replaceChildren(...lesson.steps.map((_, i) => {
    const mark = document.createElement("button");
    mark.type = "button";
    mark.setAttribute("aria-label", fill(texts.step, { number: i + 1 }));
    mark.onclick = () => goTo(i);
    return mark;
  }));
}

const conversation = startConversation({
  form: el.ask,
  field: el.question,
  button: el.mic,
  texts,
  lesson: {
    whereabouts: () => ({ lesson: lesson.id, step: step + 1, sentence: telling.sentences(), show: telling.picture() }),
    showQuestion,
    showNotice: telling.show,
    tellAnswer,
    countChapters: () => chapters.length,
    addChapters,
    interrupt: telling.interrupt,
  },
});

const KEYS = {
  ArrowRight: goOn,
  ArrowLeft: () => (aside ? goOn() : goTo(Math.max(0, step - 1))),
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
  if (event.target === el.trial && event.key.startsWith("Arrow")) return;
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

/** Puts an empty place for the picture of a scene where the last one was: a canvas for one in 3D, and an element that takes markup for a flat one. */
function makePlaceFor({ frame }) {
  const used = el.picture;
  el.picture = document.createElement(frame.isFlat ? "div" : "canvas");
  el.picture.id = used.id;
  // A flat picture has texts and tables of its own, which an "img" would hide from who listens to the page.
  el.picture.setAttribute("role", frame.isFlat ? "group" : "img");
  el.picture.setAttribute("aria-label", used.getAttribute("aria-label"));
  used.replaceWith(el.picture);
  endPicture(used);
}

/** A browser keeps few pictures in 3D alive at once. */
function endPicture(used) {
  used.__studioStage?.dispose();
  used.getContext?.("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
}

/** Puts a lesson on the page. Nothing of it is told yet. */
function openLesson(next) {
  makePlaceFor(next.scene);
  lesson = next;
  arrived = arrived.filter((chapter) => chapter !== lesson);
  scene = lesson.scene.mount(el.picture, { theme: theme(), words: lesson.words });
  document.title = lesson.title;
  el.title.textContent = lesson.title;
  fillProgress();
  fillSourcesPanel(el.panel, { ...lesson, credits });
  telling.clear(lesson.start);
  markStep(0);
  fitPicture();
}

const lessonAtAddress = () => chapters.find((chapter) => addressOf(chapter).hash === location.hash) ?? overview;

/** Where the reader is. A question without an answer has told nothing yet, so they are still in the step. */
function placeNow() {
  const told = telling.told();
  return { lesson, step, aside: aside?.told?.beats === told?.beats ? null : aside, told };
}

/** Opens the lesson the address names: where the reader has left it when they come back to it, and from its beginning otherwise. */
function followAddress() {
  const next = lessonAtAddress();
  if (next === lesson) return;
  conversation.callOff();
  const leftAt = wayHere.findIndex((place) => place.lesson === next);
  const place = wayHere[leftAt];
  if (place) wayHere = wayHere.slice(0, leftAt);
  else if (next === overview) wayHere = [];
  else wayHere = [...wayHere, placeNow()];
  openLesson(next);
  if (document.body.classList.contains("waiting")) return;
  if (place?.told) goBackTo(place);
  else showStep(0);
  // The words have taken their room only now. Before the first frame the picture still gets its size at once.
  fitPicture();
}

function goBackTo(place) {
  markStep(place.step);
  aside = place.aside;
  labelNext();
  telling.showStill(place.told.beats, place.told.picture, { change: place.told.change });
}

// First of all: when its scene breaks, nothing on the page shall react any more.
openLesson(lessonAtAddress());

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
addEventListener("hashchange", followAddress);

setSound(true);
labelVoice();
draw(performance.now());
el.start.focus({ focusVisible: false });

// For the check of a lesson, for the browser tests, and for anybody who looks into the page.
globalThis.unfoldly = {
  get scene() { return scene; },
  get controls() { return lesson.scene.controls; },
  get isFlat() { return Boolean(lesson.scene.frame.isFlat); },
  showStill,
  state: () => ({
    ...telling.state(),
    lesson: lesson.id,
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
