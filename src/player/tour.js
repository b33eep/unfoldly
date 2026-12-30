// Leads through a topic by itself: chapter after chapter, scene after scene, until the reader stops it or chooses another place. Chapters can arrive meanwhile.
import { prepareAnswer } from "./answer.js";
import { createChapters } from "./chapters.js";
import { createContents } from "./contents.js";
import { startConversation } from "./conversation.js";
import { ICON } from "./icons.js";
import { readTour, runScenesOf } from "./page-data.js";
import { showProgress } from "./progress.js";
import { createRoute, lengthOfAll, placeAmong } from "./route.js";
import { connectSoundButtons, preferredVoice } from "./sound-buttons.js";
import { createSourcesPanel, sourcesNamed } from "./sources-panel.js";
import { createStage } from "./stage.js";
import { createTelling } from "./telling.js";
import { createTrial } from "./trial.js";
import { fill } from "./wording.js";

const SPEEDS = [1, 1.25, 1.5, 0.85];

const tour = readTour(document);
const { language, texts, voices, credits, version, waiting } = tour;
const el = Object.fromEntries(
  ["contents", "chapters", "open-contents", "close-contents", "extra", "where", "title", "more", "stage", "picture", "trial", "choices", "words", "text", "ask", "question", "mic", "no-session", "progress", "back", "pause", "next", "time", "speed", "sound", "voice", "panel", "intro", "start", "start-short"]
    .map((id) => [id, document.getElementById(id)]),
);
const page = document.querySelector("main");

const chapters = createChapters(tour);
let wayName = "whole";
let route = createRoute(chapters.scenes(), chapters.way(wayName));
let shown; // The scene whose picture is on the page.
let isOver = false; // Everything on the way has been told.
let aside = null; // While a question is asked and answered: the `place` it was asked at, none when the way was over, and the `picture` there as the tour has it.
let isAwaiting = false; // The tour has got to a chapter that was still being made. It may have arrived since.
let isConnected = false; // Without the session no chapter comes.
let isWriting = false; // The reader has begun a question since the voice last spoke.
let begunTakes = 0, lastTaken = 0; // Counts how often chapters were taken over, for two can come at once.
let speed = SPEEDS[0];

const voice = preferredVoice(voices);
const trial = createTrial({ slider: el.trial, choices: el.choices, onTry: (change) => telling.tryOut(change) });
const telling = createTelling({
  text: el.text, setFocus: (parts) => stage.setFocus(parts), trial, voice, onStatus: followStatus,
  canBeginAnywhere: true, onChoose: chooseSentence, waitsForReader: true,
  onSentence(sentence) { keepInView(sentence); sourcesPanel.followSentence(); },
});
const stage = createStage({ room: el.stage, picture: el.picture, controlsNow: telling.picture });
const sound = connectSoundButtons({ soundButton: el.sound, voiceButton: el.voice, voices, voice, texts, telling });
const sourcesPanel = createSourcesPanel({
  panel: el.panel, button: el.more, texts, credits,
  sourcesNow() {
    const sentence = telling.sentenceNow();
    // An answer, and that a chapter is still being made, are not from there.
    return sentence && !aside && !isAwaiting ? sourcesNamed(shown.chapter.sources, [sentence.source, shown.pictureSource]) : [];
  },
});
const contents = createContents({
  nav: el.contents, list: el.chapters, openButton: el["open-contents"], closeButton: el["close-contents"], page, texts,
  onChoose: choose,
});

/** Goes to a scene because the reader wants to. Nothing is being told then that a newer version of it would interrupt. */
function choose(scene, sentence = 0) {
  goTo({ scene, sentence }, { isChosen: true });
}

/** The sentences of an answer belong to no scene. */
function chooseSentence(sentence, tellFromThere) {
  if (aside || isAwaiting) tellFromThere();
  else choose(route.scene(), sentence);
}

function followStatus(status) {
  sourcesPanel.followSentence();
  // Whatever is told now would speak into an open microphone.
  if (status === "telling") {
    conversation.callOff();
    isWriting = false;
  }
  // When the end is shown again, the reader has not asked for what may have come after it.
  const wasOver = isOver;
  isOver = false;
  if (isAwaiting && !aside) {
    if (!goOnIfArrived()) labelButtons(status);
    return;
  }
  if (status === "done" && !aside) {
    const next = wasOver ? null : route.next();
    if (next) { goTo(next); return; }
    isOver = true;
  }
  labelButtons(status);
}

function labelButtons(status) {
  // Then the tour goes on only when the reader wants it to, and says so.
  const hasArrived = hasAwaitedArrived();
  const isWaiting = telling.isHeld() || (aside && status !== "telling" && status !== "paused") || (isWaitingForChapter() && hasArrived);
  const [icon, label] = isOver ? [ICON.repeat, texts.fromTheStart] : isWaiting ? [ICON.play, texts.goOn] : status === "telling" ? [ICON.pause, texts.pause] : [ICON.play, texts.play];
  el.pause.innerHTML = icon;
  if (isWaiting) el.pause.append(label);
  el.pause.classList.toggle("asks", isWaiting);
  el.pause.setAttribute("aria-label", label);
  el.pause.disabled = isWaitingForChapter() && !hasArrived;
  el.next.disabled = !nextPlace();
}

/** It has said so, and nothing is told until the chapter is there. */
const isWaitingForChapter = () => isAwaiting && !aside && ["done", "shown"].includes(telling.status());
const hasAwaitedArrived = () => isAwaiting && !route.scene().isAwaited;
const isReaderBusy = () => conversation.isTalking() || isWriting;
/** What a chapter that has just arrived begins with is still to be told. */
const nextPlace = () => (hasAwaitedArrived() ? { scene: route.scene(), sentence: 0 } : route.next());

/** Goes on with the chapter the tour was waiting for, unless the reader is about to ask something: then they do it themselves. Returns whether it did. */
function goOnIfArrived() {
  if (!isWaitingForChapter() || !hasAwaitedArrived() || isReaderBusy()) return false;
  goTo({ scene: route.scene(), sentence: 0 });
  return true;
}

/** Says that the chapter is still being made: aloud when the tour gets there, for who listens does not look. */
function sayAwaited({ isAloud }) {
  if (!isConnected) telling.show(texts.notThere);
  else if (isAloud) telling.tell([waiting], telling.pictureAsTold());
  else telling.show(waiting.text);
}

function showConnection(isThere) {
  if (isConnected === isThere) return;
  isConnected = isThere;
  if (isAwaiting && !aside && route.scene().isAwaited) sayAwaited({ isAloud: false });
}

/** Puts the newest chapters on the page. The one with this id, if one is given, is being told and stays as it is. */
function renewChapters(toldId) {
  chapters.renew(toldId);
  route.renew(chapters.scenes(), chapters.way(wayName));
  if (aside?.place) aside.place = placeAmong(chapters.scenes(), aside.place);
  refreshAllThatListsChapters();
}

/** The list at the side, the sources, and the two ways at the start. */
function refreshAllThatListsChapters() {
  contents.fill({ scenes: chapters.scenes(), way: route.way(), current: route.scene(), isNew: chapters.isNew });
  sourcesPanel.fill(chapters.all());
  offerWays();
}

/** Takes the chapters over from the page as it is built by now, and returns whether that worked. What is being told goes on. */
async function takeChapters() {
  const mine = ++begunTakes;
  const html = await (await fetch("")).text();
  // What came later has all of this as well.
  if (mine < lastTaken) return true;
  const newerPage = new DOMParser().parseFromString(html, "text/html");
  if (!runScenesOf(newerPage)) return false;
  lastTaken = mine;
  chapters.take(readTour(newerPage));
  const hasBegun = !document.body.classList.contains("waiting");
  const isInMiddle = hasBegun && !isAwaiting && !isOver;
  renewChapters(isInMiddle ? route.scene().chapter.id : undefined);
  if (isInMiddle) el.where.textContent = whereIs(route.scene());
  else if (isOver) showEndAgain();
  if (!goOnIfArrived()) labelButtons(telling.status());
  return true;
}

/** The last scene may be another one by now. */
function showEndAgain() {
  const scene = route.scene();
  try { show(scene); } catch (error) { reportError(error); }
  nameScene(scene);
  isOver = true;
  telling.showStill(scene.beats, scene.start);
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

/** Where the tour is, also while something beside it is told, or null when it is over and nothing has come after that. */
function placeNow() {
  if (aside) return aside.place;
  if (isAwaiting) return { scene: route.scene(), sentence: 0 };
  return isOver && !route.next() ? null : { scene: route.scene(), ...telling.position() };
}

/** Tells a scene from a place in it on, whether the voice was speaking or not. A place the reader was trying something at waits for them again. */
function goTo(place, { isChosen = false } = {}) {
  const from = placeNow();
  // The chapter that was told may have a newer version by now.
  const leavesChapter = place.scene.chapter.id !== route.scene().chapter.id;
  if ((isChosen || leavesChapter) && chapters.hasNewer()) renewChapters();
  const { scene, ...position } = placeAmong(chapters.scenes(), place);
  route.enter(scene, from && placeAmong(chapters.scenes(), from));
  aside = null;
  isAwaiting = Boolean(scene.isAwaited);
  // The last picture stays, and belongs to what was told before.
  el.stage.classList.toggle("past", isAwaiting);
  if (isAwaiting) {
    nameScene(scene);
    sayAwaited({ isAloud: true });
    return;
  }
  chapters.markVisited(scene.chapter);
  // The words are worth hearing without their picture too.
  try { show(scene); } catch (error) { reportError(error); }
  nameScene(scene);
  telling.tell(scene.beats, scene.start, position);
}

const whereIs = ({ chapter, isAwaited }) => `${chapter.number}. ${isAwaited ? texts.beingMade : chapter.title}`;

function nameScene(scene) {
  el.where.textContent = whereIs(scene);
  el.title.textContent = scene.title;
  contents.markPlace(scene);
}

/** Shows the first scene the way it stands once it has been told, or at one of its sentences, with what the reader may `change` there. The check puts each scene on a page of its own. */
function showStill({ sentence, change }) {
  if (document.body.classList.contains("waiting")) openWay("whole");
  const [scene] = chapters.scenes();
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
  const next = nextPlace();
  if (next) goTo(next, { isChosen: true });
}

/** To the beginning of this scene, and from there to the one before. */
function goBack() {
  choose(placeNow()?.sentence === 0 ? route.previous() : route.scene());
}

function togglePause() {
  if (isOver) choose(route.start());
  else if (aside && !["telling", "paused"].includes(telling.status())) leaveAside();
  else if (isWaitingForChapter()) { if (hasAwaitedArrived()) goTo(nextPlace()); }
  else telling.togglePause();
}

function enterAside() {
  aside ??= { place: placeNow(), picture: telling.pictureAsTold() };
}

function tellAnswer(answer) {
  const isHere = !isAwaiting && answer.scene === route.scene().id && answer.chapter === route.scene().chapter.id;
  enterAside();
  const { beats, from } = prepareAnswer(answer, { isHere, picture: aside.picture, seen: telling.picture() });
  telling.tell(beats, from);
}

const conversation = startConversation({
  form: el.ask,
  field: el.question,
  button: el.mic,
  noSession: el["no-session"],
  texts,
  lesson: {
    whereabouts: () => {
      const { chapter, id, beats } = route.scene();
      const place = { version: chapter.version, chapter: chapter.id, scene: id };
      if (isAwaiting) return { ...place, show: {} };
      return { ...place, sentence: beats[placeNow()?.sentence ?? beats.length - 1].text, show: telling.picture() };
    },
    showQuestion(question) {
      enterAside();
      return telling.show(question);
    },
    showNotice: telling.show,
    tellAnswer,
    known: () => ({ version }),
    takeChapters,
    showConnection,
    interrupt() {
      const goOn = telling.interrupt();
      return () => { goOn(); goOnIfArrived(); };
    },
  },
});

function setSpeed(next) {
  speed = next;
  telling.setSpeed(speed);
  el.speed.textContent = `${speed.toLocaleString(language)}×`;
  el.speed.setAttribute("aria-label", `${texts.speed}: ${el.speed.textContent}`);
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
    sourcesPanel.close();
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

function begin(name) {
  openWay(name);
  goTo({ scene: route.start(), sentence: 0 });
}

/** Everything of the page is there now, and nothing is told yet. */
function openWay(name) {
  document.body.classList.remove("waiting");
  el.intro.remove();
  wayName = name;
  route = createRoute(chapters.scenes(), chapters.way(name));
  refreshAllThatListsChapters();
  showProgress({
    bar: el.progress, time: el.time, extra: el.extra, texts,
    now: () => ({ route, place: placeNow(), voice: sound.voice(), speed, isUnfinished: chapters.isUnfinished() }),
    onChoose: choose,
  });
}

function offerWay(button, name, hint) {
  const way = chapters.way(name);
  const minutes = Math.max(1, Math.round(lengthOfAll(way, voice) / 60));
  const length = new Intl.NumberFormat(language, { style: "unit", unit: "minute", unitDisplay: "long" }).format(minutes);
  button.querySelector("span").textContent = [chapters.isUnfinished() ? fill(texts.about, { length }) : length, hint].filter(Boolean).join(", ");
  button.onclick = () => begin(name);
}

function offerWays() {
  offerWay(el.start, "whole", texts.wholeHint);
  offerWay(el["start-short"], "short");
  // Without a chapter that can be left out there is only one way.
  const { length } = chapters.way("short");
  el["start-short"].hidden = !length || length === chapters.scenes().length;
}

// First of all: when its scene breaks, nothing on the page shall react any more.
show(chapters.scenes().find(({ isAwaited }) => !isAwaited));

refreshAllThatListsChapters();
setSpeed(speed);
el.back.innerHTML = ICON.back;
el.next.innerHTML = ICON.next;
el.back.onclick = goBack;
el.next.onclick = goOn;
el.pause.onclick = togglePause;
el.speed.onclick = () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]);
// Writing takes a while. The tour would have moved on from what the question is about.
el.question.oninput = () => {
  telling.interrupt();
  isWriting = el.question.value.trim() !== "";
  if (!goOnIfArrived()) labelButtons(telling.status());
};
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
    awaits: isWaitingForChapter(),
    inAside: Boolean(aside),
    done: isOver,
    voice: sound.voice().id,
    muted: telling.isMuted(),
    listening: conversation.isListening(),
  }),
};
