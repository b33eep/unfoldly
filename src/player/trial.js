// Lets the reader change the picture by themselves: one control of it, with a slider or with buttons. A sentence asks for it.

/** `onTry(change)` is called with the control and its new value whenever the reader changes it. `choices` is the place for buttons, where a page has one. */
export function createTrial({ slider, choices, onTry }) {
  let offered; // The sentence whose control stands there.

  function offerSlider({ text, try: { control, from, to, step = "any" } }, value) {
    slider.setAttribute("aria-label", text);
    Object.assign(slider, { min: from, max: to, step });
    slider.value = value;
    slider.oninput = () => onTry({ [control]: Number(slider.value) });
  }

  const markChosen = (value) => [...choices.children].forEach((button) => button.setAttribute("aria-pressed", String(button.value === String(value))));

  function offerChoices(beat, chosen) {
    const { text, try: { control, choices: all } } = beat;
    choices.setAttribute("aria-label", text);
    // The same buttons stay, so that they keep the focus.
    if (beat !== offered) {
      choices.replaceChildren(...all.map(({ value, label }) => {
        const button = Object.assign(document.createElement("button"), { type: "button", value, textContent: label });
        button.onclick = () => { markChosen(value); onTry({ [control]: value }); };
        return button;
      }));
    }
    markChosen(chosen);
  }

  function withdraw() {
    slider.hidden = true;
    if (choices) choices.hidden = true;
  }

  return {
    /** Offers what a sentence hands over, if there is one, at the value it has in the picture. Until it `isAsked` it only keeps its room, so that the picture does not jump. */
    offer(beat, { isAsked, picture }) {
      withdraw();
      if (!beat) return;
      const place = beat.try.choices ? choices : slider;
      place.hidden = false;
      place.classList.toggle("coming", !isAsked);
      (beat.try.choices ? offerChoices : offerSlider)(beat, picture[beat.try.control]);
      offered = beat;
    },
    withdraw,
  };
}
