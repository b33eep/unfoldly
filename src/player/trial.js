// Lets the reader move one control of the picture by themselves. The last sentence of a step asks for it.

/** `onTry(change)` is called with the control and its new value whenever the reader moves it. */
export function createTrial({ slider, onTry }) {
  let control;
  slider.oninput = () => onTry({ [control]: Number(slider.value) });
  return {
    /** Offers what these sentences hand over, if anything, at the value it has in the picture. Until the last one `isAsked` it only keeps its room, so that the picture does not jump. */
    offer(beats, { isAsked, picture }) {
      const { try: trial, text } = beats.at(-1);
      slider.hidden = !trial;
      if (!trial) return;
      const { from, to, step = "any" } = trial;
      ({ control } = trial);
      slider.classList.toggle("coming", !isAsked);
      slider.setAttribute("aria-label", text);
      Object.assign(slider, { min: from, max: to, step });
      slider.value = picture[control];
    },
    withdraw() { slider.hidden = true; },
  };
}
