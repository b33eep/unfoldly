// Leads through a topic by itself: chapter after chapter, scene after scene, until the reader stops it or chooses another place.
import { prepareAnswer } from "./answer.js";
import { createContents } from "./contents.js";
import { startConversation } from "./conversation.js";
import { ICON } from "./icons.js";
import { showProgress } from "./progress.js";
import { createRoute, lengthOfAll, scenesOf } from "./route.js";
import { connectSoundButtons, preferredVoice } from "./sound-buttons.js";
import { fillSourcesPanel } from "./sources-panel.js";
import { createStage } from "./stage.js";
import { createTelling } from "./telling.js";
import { createTrial } from "./trial.js";

const SPEEDS = [1, 1.25, 1.5, 0.85];

const { language, texts, voices, credits, chapters } = JSON.parse(document.getElementById("tour").textContent);
const el = Object.fromEntries(
  ["contents", "chapters", "open-contents", "close-contents", "extra", "where", "title", "more", "stage", "picture", "trial", "choices", "words", "text", "ask", "question", "mic", "progress", "back", "pause", "next", "time", "speed", "sound", "voice", "panel", "intro", "start", "start-short"]
    .map((id) => [id, document.getElementById(id)]),
);
const page = document.querySelector("main");

const { scenes: drawings } = globalThis.unfoldlyScenes;
const scenes = scenesOf(chapters).map((scene) => ({ ...scene, drawing: drawings[scene.scene] }));
const ways = { whole: scenes, short: scenes.filter(({ chapter }) => chapter.inShortWay) };
let route = createRoute(scenes, ways.whole);
let shown; // The scene whose picture is on the page.
let isOver = false; // Everything on the way has been told.
let aside = null; // While a question is asked and answered: the `place` it was asked at, none when the way was over, and the `picture` there as the tour has it.
let speed = SPEEDS[0];

const voice = preferredVoice(voices);
const trial = createTrial({ slider: el.trial, choices: el.choices, onTry: (change) => telling.tryOut(change) });
const telling = createTelling({
  text: el.text, setFocus: (parts) => stage.setFocus(parts), trial, voice, onStatus: followStatus,
  canBeginAnywhere: true, waitsForReader: true, onSentence: keepInView,
});
const stage = createStage({ room: el.stage, picture: el.picture, controlsNow: telling.picture });
const sound = connectSoundButtons({ soundButton: el.sound, voiceButton: el.voice, voices, voice, texts, telling });
const contents = createContents({
  nav: el.contents, list: el.chapters, openButton: el["open-contents"], closeButton: el["close-contents"], page, scenes, texts,
  onChoose: (scene) => goTo({ scene, sentence: 0 }),
});

function followStatus(status) {
  // Whatever is told now would speak into an open microphone.
  if (status === "telling") conversation.callOff();
  isOver = false;
  if (status === "done" && !aside) {
    const next = route.next();
    if (next) { goTo(next); return; }
    isOver = true;
  }
  labelButtons(status);
}

function labelButtons(status) {
  // Then the tour goes on only when the reader wants it to, and says so.
  const isWaiting = telling.isHeld() || (aside && status !== "telling" && status !== "paused");
  const [icon, label] = isOver ? [ICON.repeat, texts.fromTheStart] : isWaiting ? [ICON.play, texts.goOn] : status === "telling" ? [ICON.pause, texts.pause] : [ICON.play, texts.play];
  el.pause.innerHTML = icon;
  if (isWaiting) el.pause.append(label);
  el.pause.classList.toggle("asks", isWaiting);
  el.pause.setAttribute("aria-label", label);
  el.next.disabled = !route.next();
}

function keepInView(sentence) {
  el.words.scrollTop = sentence.offsetTop - (el.words.clientHeight - sentence.offsetHeight) / 2;
}

/** Puts a scene on the page. Nothing of it is told yet. */
function show(scene) {
  if (scene === shown) return;
  shown = scene;
  stage.show(scene.drawing, scene.words);
  telling.clear(scene.start);
  stage.fit();
}

/** Where the tour is, also while something beside it is told, or null when it is over. */
function placeNow() {
  if (aside) return aside.place;
  return isOver ? null : { scene: route.scene(), ...telling.position() };
}

/** Tells a scene from a place in it on, whether the voice was speaking or not. A place the reader was trying something at waits for them again. */
function goTo({ scene, ...position }) {
  route.enter(scene, placeNow());
  aside = null;
  // The words are worth hearing without their picture too.
  try { show(scene); } catch (error) { reportError(error); }
  nameScene(scene);
  telling.tell(scene.beats, scene.start, position);
}

function nameScene(scene) {
  el.where.textContent = `${scene.chapter.number}. ${scene.chapter.title}`;
  el.title.textContent = scene.title;
  contents.markPlace(scene);
}

/** Shows the first scene the way it stands once it has been told, or at one of its sentences, with what the reader may `change` there. The check puts each scene on a page of its own. */
function showStill({ sentence, change }) {
  if (document.body.classList.contains("waiting")) openWay(ways.whole);
  const [scene] = scenes;
  nameScene(scene);
  telling.showStill(scene.beats, scene.start, { sentence, change });
  keepInView(el.text.children[sentence ?? 0]);
  stage.fit();
}

/** Back from a question to where it was asked. */
function leaveAside() {
  const { place } = aside;
  aside = null;
  if (place) goTo(place);
  else telling.showStill(route.scene().beats, route.scene().start);
}

function goOn() {
  const next = route.next();
  if (next) goTo(next);
}

/** To the beginning of this scene, and from there to the one before. */
function goBack() {
  goTo({ scene: placeNow()?.sentence === 0 ? route.previous() : route.scene(), sentence: 0 });
}

function togglePause() {
  if (isOver) goTo({ scene: route.start(), sentence: 0 });
  else if (aside && !["telling", "paused"].includes(telling.status())) leaveAside();
  else telling.togglePause();
}

function enterAside() {
  aside ??= { place: placeNow(), picture: telling.pictureAsTold() };
}

function tellAnswer(answer) {
  const isHere = answer.scene === route.scene().id && answer.chapter === route.scene().chapter.id;
  enterAside();
  const { beats, from } = prepareAnswer(answer, { isHere, picture: aside.picture, seen: telling.picture() });
  telling.tell(beats, from);
}

const conversation = startConversation({
  form: el.ask,
  field: el.question,
  button: el.mic,
  texts,
  lesson: {
    whereabouts: () => {
      const { chapter, id, beats } = route.scene();
      return { chapter: chapter.id, scene: id, sentence: beats[placeNow()?.sentence ?? beats.length - 1].text, show: telling.picture() };
    },
    showQuestion(question) {
      enterAside();
      return telling.show(question);
    },
    showNotice: telling.show,
    tellAnswer,
    countChapters: () => chapters.length,
    interrupt: telling.interrupt,
  },
});

function setSpeed(next) {
  speed = next;
  telling.setSpeed(speed);
  el.speed.textContent = `${speed.toLocaleString(language)}×`;
  el.speed.setAttribute("aria-label", `${texts.speed}: ${el.speed.textContent}`);
}

function togglePanel(open = el.panel.hidden) {
  el.panel.hidden = !open;
  el.more.setAttribute("aria-expanded", String(open));
}

const KEYS = {
  ArrowRight: goOn,
  ArrowLeft: goBack,
  " ": togglePause,
  m: sound.toggleSound,
  v: sound.switchVoice,
  s: conversation.talk,
};

function handleKey(event) {
  if (event.key === "Escape") {
    conversation.callOff();
    el.question.blur();
    togglePanel(false);
    contents.close();
    return;
  }
  if (event.target === el.question || (event.target === el.trial && event.key.startsWith("Arrow"))) return;
  if (event.metaKey || event.ctrlKey || event.altKey || document.body.classList.contains("waiting")) return;
  // On a button the space bar presses that button.
  if (event.key === " " && event.target.closest("button, [role=button]")) return;
  const act = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!act) return;
  event.preventDefault();
  act();
}

function begin(way) {
  openWay(way);
  goTo({ scene: way[0], sentence: 0 });
}

/** Everything of the page is there now, and nothing is told yet. */
function openWay(way) {
  document.body.classList.remove("waiting");
  el.intro.remove();
  route = createRoute(scenes, way);
  contents.markWay(way);
  showProgress({
    bar: el.progress, time: el.time, extra: el.extra, way, texts,
    now: () => ({ route, place: placeNow(), voice: sound.voice(), speed }),
    onChoose: (scene) => goTo({ scene, sentence: 0 }),
  });
}

function offerWay(button, way, hint) {
  const minutes = Math.max(1, Math.round(lengthOfAll(way, voice) / 60));
  const length = new Intl.NumberFormat(language, { style: "unit", unit: "minute", unitDisplay: "long" }).format(minutes);
  button.querySelector("span").textContent = [length, hint].filter(Boolean).join(", ");
  button.onclick = () => begin(way);
}

// First of all: when its scene breaks, nothing on the page shall react any more.
show(scenes[0]);

offerWay(el.start, ways.whole, texts.wholeHint);
offerWay(el["start-short"], ways.short);
// Without a chapter that can be left out there is only one way.
el["start-short"].hidden = !ways.short.length || ways.short.length === scenes.length;
fillSourcesPanel(el.panel, chapters, credits);
setSpeed(speed);
el.back.innerHTML = ICON.back;
el.next.innerHTML = ICON.next;
el.back.onclick = goBack;
el.next.onclick = goOn;
el.pause.onclick = togglePause;
el.speed.onclick = () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]);
el.more.onclick = () => togglePanel();
// Writing takes a while. The tour would have moved on from what the question is about.
el.question.oninput = () => telling.interrupt();
document.addEventListener("keydown", handleKey);
el.start.focus({ focusVisible: false });

// For the check of a tour, for the browser tests, and for anybody who looks into the page.
globalThis.unfoldly = {
  get scene() { return stage.scene(); },
  get controls() { return shown.drawing.controls; },
  get isFlat() { return Boolean(shown.drawing.frame.isFlat); },
  showStill,
  state: () => ({
    ...telling.state(),
    chapter: route.scene().chapter.id,
    scene: route.scene().id,
    sentence: telling.position().sentence,
    sim: telling.picture(),
    paused: telling.status() === "paused",
    waits: telling.isHeld(),
    inAside: Boolean(aside),
    done: isOver,
    voice: sound.voice().id,
    muted: telling.isMuted(),
    listening: conversation.isListening(),
  }),
};
