// Turning the voice off, and choosing another one.
import { ICON } from "./icons.js";
import { fill } from "./wording.js";

const VOICE_MEMORY = "unfoldly-voice";

/** The voice the reader has chosen on an earlier page, or the first one. */
export function preferredVoice(voices) {
  try {
    return voices.find(({ id }) => id === localStorage.getItem(VOICE_MEMORY)) ?? voices[0];
  } catch {
    return voices[0];
  }
}

export function connectSoundButtons({ soundButton, voiceButton, voices, voice, texts, telling }) {
  const otherVoice = () => voices[(voices.indexOf(voice) + 1) % voices.length];

  function setSound(on) {
    telling.setMuted(!on);
    soundButton.innerHTML = on ? ICON.soundOn : ICON.soundOff;
    soundButton.setAttribute("aria-label", on ? texts.soundOff : texts.soundOn);
  }

  function labelVoice() {
    const names = { current: voice.name, other: otherVoice().name };
    voiceButton.innerHTML = ICON[voice.kind];
    voiceButton.setAttribute("aria-label", fill(texts.switchVoice, names));
    voiceButton.title = fill(texts.voiceHint, names);
  }

  function switchVoice() {
    voice = otherVoice();
    labelVoice();
    try { localStorage.setItem(VOICE_MEMORY, voice.id); } catch { /* Without storage the choice holds for this page only. */ }
    telling.setVoice(voice);
  }

  const toggleSound = () => setSound(telling.isMuted());
  soundButton.onclick = toggleSound;
  voiceButton.onclick = switchVoice;
  setSound(true);
  labelVoice();
  return { toggleSound, switchVoice, voice: () => voice };
}
