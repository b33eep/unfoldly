// Leads through a topic by itself: chapter after chapter, scene after scene, until the reader stops it or chooses another place.
import { createContents } from "./contents.js";
import { ICON } from "./icons.js";
import { showProgress } from "./progress.js";
import { createRoute, lengthOfAll, scenesOf } from "./route.js";
import { connectSoundButtons, preferredVoice } from "./sound-buttons.js";
import { fillSourcesPanel } from "./sources-panel.js";
import { createStage } from "./stage.js";
import { createTelling } from "./telling.js";

const SPEEDS = [1, 1.25, 1.5, 0.85];

const { language, texts, voices, credits, chapters } = JSON.parse(document.getElementById("tour").textContent);
const el = Object.fromEntries(
  ["contents", "chapters", "open-contents", "close-contents", "extra", "where", "title", "more", "stage", "picture", "words", "text", "progress", "back", "pause", "next", "time", "speed", "sound", "voice", "panel", "intro", "start", "start-short"]
    .map((id) => [id, document.getElementById(id)]),
);
const page = document.querySelector("main");

const { scenes: drawings } = globalThis.unfoldlyScenes;
const scenes = scenesOf(chapters).map((scene) => ({ ...scene, drawing: drawings[scene.scene] }));
const ways = { whole: scenes, short: scenes.filter(({ chapter }) => chapter.inShortWay) };
let route = createRoute(scenes, ways.whole);
let shown; // The scene whose picture is on the page.
let isOver = false; // Everything on the way has been told.
let speed = SPEEDS[0];

const voice = preferredVoice(voices);
const telling = createTelling({ text: el.text, setFocus: (parts) => stage.setFocus(parts), voice, onStatus: followStatus, canBeginAnywhere: true, onSentence: keepInView });
const stage = createStage({ room: el.stage, picture: el.picture, controlsNow: telling.picture });
const sound = connectSoundButtons({ soundButton: el.sound, voiceButton: el.voice, voices, voice, texts, telling });
const contents = createContents({
  nav: el.contents, list: el.chapters, openButton: el["open-contents"], closeButton: el["close-contents"], page, scenes, texts,
  onChoose: (scene) => goTo({ scene, sentence: 0 }),
});

function followStatus(status) {
  isOver = false;
  if (status === "done") {
    const next = route.next();
    if (next) { goTo(next); return; }
    isOver = true;
  }
  labelButtons(status);
}

function labelButtons(status) {
  const [icon, label] = isOver ? [ICON.repeat, texts.fromTheStart] : status === "telling" ? [ICON.pause, texts.pause] : [ICON.play, texts.play];
  el.pause.innerHTML = icon;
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

/** Tells a scene from one of its sentences on, whether the voice was speaking or not. */
function goTo({ scene, sentence }) {
  route.enter(scene, isOver ? null : { scene: route.scene(), sentence: telling.position().sentence });
  // The words are worth hearing without their picture too.
  try { show(scene); } catch (error) { reportError(error); }
  el.where.textContent = `${chapters.indexOf(scene.chapter) + 1}. ${scene.chapter.title}`;
  el.title.textContent = scene.title;
  contents.markPlace(scene);
  telling.tell(scene.beats, scene.start, { first: sentence });
}

function goOn() {
  const next = route.next();
  if (next) goTo(next);
}

/** To the beginning of this scene, and from there to the one before. */
function goBack() {
  goTo({ scene: telling.position().sentence > 0 ? route.scene() : route.previous(), sentence: 0 });
}

function togglePause() {
  if (isOver) goTo({ scene: route.start(), sentence: 0 });
  else telling.togglePause();
}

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
};

function handleKey(event) {
  if (event.key === "Escape") {
    togglePanel(false);
    contents.close();
    return;
  }
  if (event.metaKey || event.ctrlKey || event.altKey || document.body.classList.contains("waiting")) return;
  // On a button the space bar presses that button.
  if (event.key === " " && event.target.closest("button, [role=button]")) return;
  const act = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!act) return;
  event.preventDefault();
  act();
}

function begin(way) {
  document.body.classList.remove("waiting");
  el.intro.remove();
  route = createRoute(scenes, way);
  contents.markWay(way);
  goTo({ scene: way[0], sentence: 0 });
  showProgress({
    bar: el.progress, time: el.time, extra: el.extra, way, texts,
    now: () => ({ route, place: isOver ? null : { scene: route.scene(), ...telling.position() }, voice: sound.voice(), speed }),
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
document.addEventListener("keydown", handleKey);
el.start.focus({ focusVisible: false });

// For the check of a tour, for the browser tests, and for anybody who looks into the page.
globalThis.unfoldly = {
  get scene() { return stage.scene(); },
  state: () => ({
    ...telling.state(),
    chapter: route.scene().chapter.id,
    scene: route.scene().id,
    sentence: telling.position().sentence,
    sim: telling.picture(),
    paused: telling.status() === "paused",
    done: isOver,
    voice: sound.voice().id,
    muted: telling.isMuted(),
  }),
};
