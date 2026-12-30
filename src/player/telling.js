// Tells sentences one after another, with voice, text and picture in step.
const READING_MS_PER_LETTER = 58;
const PAUSE_AFTER_READING_MS = 600;

/**
 * `status` is one of "idle" (nothing told yet), "telling", "paused", "done" (told to the end)
 * and "shown" (a line that is not told). `onStatus(status)` is called whenever it is set.
 * `setFocus(parts)` points out parts of the picture, or none. `trial` lets the reader change it by themselves.
 */
export function createTelling({ text, setFocus, trial, voice, onStatus }) {
  const audio = new Audio();
  let picture = {}; // As the sentences have it.
  let tried; // What the reader has changed in it.
  let status = "idle";
  let turn = 0; // Everything that is told gets a number. Older tellings stop when it moves on.
  let told = null; // The sentences and the picture they began with, to repeat them.
  let at = 0;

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
        setTimeout(finish, PAUSE_AFTER_READING_MS + beat.text.length * READING_MS_PER_LETTER);
      };
      if (!beat.audio?.[voice.id]) { readQuietly(); return; }
      audio.src = beat.audio[voice.id];
      audio.onended = finish;
      audio.onerror = readQuietly;
      // A sentence can end just when the reader pauses. The next one then waits for them.
      if (status === "telling") audio.play().catch((error) => { if (mine === turn && error.name !== "AbortError") readQuietly(); });
    });
  }

  /** Tells the sentences, beginning with this picture. It changes with the sentence it belongs to. */
  async function tell(beats, from) {
    const mine = ++turn;
    audio.pause();
    told = { beats, picture: from };
    picture = { ...from };
    tried = undefined;
    write(beats.map((beat) => beat.text));
    setStatus("telling");
    for (const [i, beat] of beats.entries()) {
      at = i;
      text.querySelectorAll("span").forEach((span, j) => span.classList.toggle("now", j === i));
      picture = { ...picture, ...beat.show };
      trial.offer(beats, { isAsked: i === beats.length - 1, picture });
      if (beat.focus !== undefined || i === 0) setFocus(beat.focus ?? null);
      await sayBeat(beat, mine);
      if (mine !== turn) return;
    }
    setFocus(null);
    setStatus("done");
  }

  /** Shows the sentences and their picture as they stand once they have been told, or while one `sentence` is being told, with a `change` the reader may make. */
  function showStill(beats, from, { sentence, change } = {}) {
    turn++;
    audio.pause();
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
    turn++;
    audio.pause();
    told = null;
    picture = { ...from };
    tried = undefined;
    trial.withdraw();
    text.replaceChildren();
    setStatus("idle");
  }

  /** Shows a line without telling it. Returns whether it is still the one shown. */
  function show(line) {
    const mine = ++turn;
    audio.pause();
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
      if (status === "telling") beginSentenceAgain();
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
    state: () => ({ at: audio.currentTime, saying: text.querySelector(".now")?.textContent }),
  };
}
