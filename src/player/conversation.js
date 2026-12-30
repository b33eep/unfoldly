// Typed and spoken questions to the Claude session, and its answers.
import { ICON } from "./icons.js";
import { startRecording } from "./microphone.js";

const SLOW_AFTER_MS = 1500;

/**
 * `noSession` is the line that stands in place of the `form` on a page without a session behind it: one opened as a file, or from a website.
 * `lesson` is what a conversation needs from the player:
 * `whereabouts()` for the session, `showQuestion(question)` returning whether it is still shown,
 * `showNotice(text)`, `tellAnswer(answer)` with its `beats` and where its question was asked, `interrupt()` returning how to go on afterwards,
 * `takeChapters()` once there are new ones, returning whether that worked, and `known()`: what the page has of them, for the session to compare. `showConnection(isConnected)`, where there is one, is called whenever that changes.
 */
export function startConversation({ form, field, button, noSession, texts, lesson }) {
  let attempt = null; // An AbortController while the reader speaks a question, until it is sent or called off.
  let recording = null;
  let heldAnswer = null; // It came while the microphone was open.
  const hint = (text) => { field.placeholder = text; };

  async function ask(question) {
    const isStillShown = lesson.showQuestion(question);
    hint(texts.thinking);
    const response = await fetch("ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, ...lesson.whereabouts() }),
    }).catch(() => null);
    if (response?.ok || !isStillShown()) return;
    hint(texts.invite);
    lesson.showNotice(texts.disconnected);
  }

  function showButton(state) {
    const isListening = state === "listening";
    button.innerHTML = isListening ? ICON.stop : ICON.microphone;
    button.classList.toggle("listening", isListening);
    button.disabled = state === "busy";
    button.setAttribute("aria-label", isListening ? texts.doneSpeaking : texts.speak);
    button.title = isListening ? texts.doneSpeaking : texts.speakHint;
  }

  async function toText(samples, hearingReady, signal) {
    hint(texts.oneMoment);
    const slow = setTimeout(() => hint(texts.loadingHearing), SLOW_AFTER_MS);
    try {
      if (!(await hearingReady).ok) throw new Error("The hearing model is not ready.");
      const response = await fetch("speech", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: samples, signal });
      if (!response.ok) throw new Error("The speech could not be turned into text.");
      return (await response.json()).text;
    } finally {
      clearTimeout(slow);
    }
  }

  /** Listens once. Returns the question, or the reason why there is none, or neither when it was called off. */
  async function listen(signal) {
    hint(texts.openingMicrophone);
    try {
      const hearingReady = fetch("hearing", { method: "POST", signal });
      // It is awaited only after the recording. Until then a failure must not go unhandled.
      hearingReady.catch(() => {});
      recording = await startRecording((level) => button.style.setProperty("--level", level), signal);
      showButton("listening");
      hint(texts.listening);
      const { samples, silent } = await recording.result;
      signal.throwIfAborted();
      recording = null;
      showButton("busy");
      if (silent) return { reason: texts.heardNothing };
      const question = await toText(samples, hearingReady, signal);
      signal.throwIfAborted();
      return question ? { question } : { reason: texts.notUnderstood };
    } catch (error) {
      if (signal.aborted) return {};
      return { reason: error.name === "NotAllowedError" ? texts.microphoneBlocked : texts.hearingFailed };
    } finally {
      recording = null;
    }
  }

  /** Holds the lesson, listens, and sends what was said like a typed question. */
  async function talk() {
    recording?.stop();
    if (attempt) return;
    attempt = new AbortController();
    const goOn = lesson.interrupt();
    showButton("busy");
    const { signal } = attempt;
    const { question, reason } = await listen(signal);
    attempt = null;
    showButton("idle");

    const answer = heldAnswer;
    heldAnswer = null;
    if (question) await ask(question);
    else if (!signal.aborted) hint(reason);
    if (answer) lesson.tellAnswer(answer);
    else goOn();
  }

  function callOff() {
    if (!attempt) return;
    attempt.abort();
    hint(texts.invite);
  }

  function connect() {
    if (!location.protocol.startsWith("http")) { noSession.hidden = false; return; }
    const channel = new EventSource(`events?${new URLSearchParams(lesson.known())}`);
    channel.onopen = () => {
      form.hidden = false;
      noSession.hidden = true;
      lesson.showConnection?.(true);
    };
    channel.onerror = () => {
      lesson.showConnection?.(false);
      // The browser goes on trying when a session was lost, and gives up where there is none.
      if (channel.readyState === EventSource.CLOSED) noSession.hidden = !form.hidden;
    };
    channel.addEventListener("answer", (event) => {
      const answer = JSON.parse(event.data);
      if (attempt) { heldAnswer = answer; return; }
      hint(texts.invite);
      lesson.tellAnswer(answer);
    });
    channel.addEventListener("grown", async () => {
      const isTaken = await lesson.takeChapters();
      await fetch("taken", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isTaken }) });
    });
  }

  form.onsubmit = (event) => {
    event.preventDefault();
    const question = field.value.trim();
    if (!question) return;
    field.value = "";
    callOff();
    ask(question);
  };
  button.onclick = talk;
  showButton("idle");
  connect();

  return {
    talk: () => { if (!form.hidden) talk(); },
    callOff,
    isListening: () => Boolean(recording),
    /** From the moment the reader wants to speak until their question is sent. */
    isTalking: () => Boolean(attempt),
  };
}
