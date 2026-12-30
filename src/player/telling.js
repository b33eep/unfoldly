// Tells sentences one after another, with voice, text and picture in step.
const READING_MS_PER_LETTER = 58;
const PAUSE_AFTER_READING_MS = 600;
const NO_TRIAL = { offer() {}, withdraw() {} };

const readingMs = ({ text }) => PAUSE_AFTER_READING_MS + text.length * READING_MS_PER_LETTER;
/** How long a sentence takes with this voice, without the rest after it. */
export const secondsOf = (beat, voice) => beat.seconds?.[voice.id] ?? readingMs(beat) / 1000;

/**
 * `status` is one of "idle" (nothing told yet), "telling", "paused", "done" (told to the end)
 * and "shown" (a line that is not told). `onStatus(status)` is called whenever it is set.
 * `setFocus(parts)` points out parts of the picture, or none. `trial` lets the reader change it by themselves.
 * With `canBeginAnywhere` a sentence can be chosen, and is told with those after it. `onSentence(span)` is called with each one that begins.
 */
export function createTelling({ text, setFocus, trial = NO_TRIAL, voice, onStatus, canBeginAnywhere = false, onSentence = () => {} }) {
  const audio = new Audio();
  let picture = {}; // As the sentences have it.
  let tried; // What the reader has changed in it.
  let status = "idle";
  let turn = 0; // Everything that is told gets a number. Older tellings stop when it moves on.
  let told = null; // The sentences and the picture they began with, to repeat them.
  let at = 0;
  let speed = 1;
  let goOn = null; // Set while everything is said and only the pause of the reader holds the end.

  function setStatus(next) {
    status = next;
    text.classList.toggle("done", status === "done" || status === "shown");
    onStatus(status);
  }

  function write(sentences) {
    text.replaceChildren(...sentences.flatMap((sentence) => {
      const span = document.createElement("span");
      span.textContent = sentence;
      return [span, " "];
    }));
  }

  /** Not real buttons: those do not break into lines like a text. */
  function makeChoosable(beats, from) {
    text.querySelectorAll("span").forEach((span, first) => {
      span.role = "button";
      span.tabIndex = 0;
      span.onclick = () => tell(beats, from, { first });
      span.onkeydown = (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        span.click();
        text.querySelectorAll("span")[first].focus({ preventScroll: true });
      };
    });
  }

  /** Everything told or shown before is over. Returns the number of what comes now. */
  function beginTurn() {
    audio.pause();
    goOn = null;
    return ++turn;
  }

  const play = () => audio.play().catch(() => {});

  function sayBeat(beat, mine) {
    return new Promise((resolve) => {
      let isReading = false;
      const finish = () => {
        // A timer of an older sentence must not touch the handlers of the one that is told now.
        if (mine !== turn) return;
        audio.onended = audio.onerror = null;
        resolve();
      };
      const readQuietly = () => {
        if (isReading) return;
        isReading = true;
        setTimeout(finish, readingMs(beat) / speed);
      };
      if (!beat.audio?.[voice.id]) { readQuietly(); return; }
      audio.src = beat.audio[voice.id];
      audio.onended = finish;
      audio.onerror = readQuietly;
      // A sentence can end just when the reader pauses. The next one then waits for them.
      if (status === "telling") audio.play().catch((error) => { if (mine === turn && error.name !== "AbortError") readQuietly(); });
    });
  }

  const restAfter = ({ rest }) => (rest ? new Promise((resolve) => { setTimeout(resolve, (rest * 1000) / speed); }) : undefined);
  const untilResumed = () => (status === "paused" ? new Promise((resolve) => { goOn = resolve; }) : undefined);

  /**
   * Tells the sentences from the `first` one on. The picture begins as `from` and changes with the sentence it belongs to, also with those that are skipped.
   * A sentence can have a `rest`, in seconds, before the next one or the end.
   */
  async function tell(beats, from, { first = 0 } = {}) {
    const mine = beginTurn();
    told = { beats, picture: from };
    picture = { ...from };
    tried = undefined;
    write(beats.map((beat) => beat.text));
    if (canBeginAnywhere) makeChoosable(beats, from);
    at = first;
    setStatus("telling");
    picture = Object.assign(picture, ...beats.slice(0, first).map((beat) => beat.show));
    setFocus(beats.slice(0, first).findLast((beat) => beat.focus !== undefined)?.focus ?? null);
    for (const [i, beat] of beats.entries()) {
      if (i < first) continue;
      at = i;
      text.querySelectorAll("span").forEach((span, j) => span.classList.toggle("now", j === i));
      picture = { ...picture, ...beat.show };
      trial.offer(beats, { isAsked: i === beats.length - 1, picture });
      if (beat.focus !== undefined) setFocus(beat.focus);
      onSentence(text.querySelectorAll("span")[i]);
      await sayBeat(beat, mine);
      if (mine !== turn) return;
      await restAfter(beat);
      if (mine !== turn) return;
    }
    await untilResumed();
    if (mine !== turn) return;
    setFocus(null);
    setStatus("done");
  }

  /** Shows the sentences and their picture as they stand once they have been told, or while one `sentence` is being told, with a `change` the reader may make. */
  function showStill(beats, from, { sentence, change } = {}) {
    beginTurn();
    told = { beats, picture: from };
    const isOver = sentence === undefined;
    const heard = isOver ? beats : beats.slice(0, sentence + 1);
    picture = Object.assign({ ...from }, ...heard.map((beat) => beat.show));
    tried = change;
    trial.offer(beats, { isAsked: heard.length === beats.length, picture: { ...picture, ...tried } });
    write(beats.map((beat) => beat.text));
    setFocus(isOver ? null : heard.findLast((beat) => beat.focus !== undefined)?.focus ?? null);
    setStatus(isOver ? "done" : "telling");
    if (!isOver) text.querySelectorAll("span")[sentence].classList.add("now");
  }

  /** Begins with this picture, and nothing told yet. */
  function clear(from) {
    beginTurn();
    told = null;
    picture = { ...from };
    tried = undefined;
    trial.withdraw();
    text.replaceChildren();
    setStatus("idle");
  }

  /** Shows a line without telling it. Returns whether it is still the one shown. */
  function show(line) {
    const mine = beginTurn();
    write([line]);
    trial.withdraw();
    setFocus(null);
    setStatus("shown");
    return () => mine === turn;
  }

  function repeat() {
    if (told) tell(told.beats, told.picture);
  }

  function beginSentenceAgain() {
    const source = told.beats[at].audio?.[voice.id];
    if (!source) return;
    audio.src = source;
    play();
  }

  function pause() {
    audio.pause();
    setStatus("paused");
  }

  function resume() {
    setStatus("telling");
    // Between two sentences the next one comes by itself.
    if (goOn) { goOn(); goOn = null; return; }
    if (audio.ended) return;
    // If the voice was switched during the pause, the sentence begins again with the new one.
    if (told.beats[at].audio?.[voice.id] === audio.src) play();
    else beginSentenceAgain();
  }

  return {
    clear,
    tell,
    showStill,
    show,
    repeat,
    togglePause() {
      if (status === "telling") pause();
      else if (status === "paused") resume();
      else repeat();
    },
    /** Pauses, and returns how to go on, which does nothing once something else has been told or shown. */
    interrupt() {
      if (status !== "telling") return () => {};
      const mine = turn;
      pause();
      return () => { if (mine === turn && status === "paused") resume(); };
    },
    setVoice(next) {
      voice = next;
      if (status === "telling" && !audio.ended) beginSentenceAgain();
    },
    setSpeed(next) {
      speed = next;
      // Each new track begins with the default.
      audio.defaultPlaybackRate = audio.playbackRate = speed;
    },
    /** Muted, the track runs on. That keeps text and picture at the same pace. */
    setMuted(on) { audio.muted = on; },
    isMuted: () => audio.muted,
    /** What the reader sees. */
    picture: () => ({ ...picture, ...tried }),
    /** The same without what the reader has changed in it. */
    pictureAsTold: () => picture,
    /** Changes the picture until something else is told. */
    tryOut(change) { tried = change; },
    /** What was told last, the picture it began with, and the `change` the reader has made in it, if any. */
    told: () => told && { ...told, change: tried },
    /** The sentences the reader has before them, or had before they asked. */
    sentences: () => (told?.beats ?? []).map((beat) => beat.text).join(" "),
    status: () => status,
    /** How many of the sentences are over, and for how many seconds of its track the one after them has been told. */
    position: () => ({ sentence: at, seconds: audio.currentTime }),
    state: () => ({ at: audio.currentTime, saying: text.querySelector(".now")?.textContent }),
  };
}
