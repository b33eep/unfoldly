// The list of chapters at the side, with the scenes of the open one. On a narrow page it is behind a button.
import { ICON } from "./icons.js";

const NARROW = "(max-width: 56rem)"; // As in the styles of the page.

function buttonWith(...content) {
  const button = document.createElement("button");
  button.type = "button";
  button.append(...content);
  return button;
}

function numbered(number) {
  const element = document.createElement("span");
  element.className = "number";
  element.textContent = number;
  return element;
}

function remark(text) {
  const element = document.createElement("small");
  element.textContent = text;
  return element;
}

/** `page` is what the open list covers. `onChoose(scene)` is called with the scene to go to, for a chapter with its first one. */
export function createContents({ nav, list, openButton, closeButton, page, texts, onChoose }) {
  let chapters = [];

  const entriesOf = (scenes, isNew) => [...Map.groupBy(scenes, ({ chapter }) => chapter)].map(([chapter, own]) => {
    const item = document.createElement("li");
    const title = document.createElement("span");
    const isAwaited = own[0].isAwaited;
    title.append(chapter.title, ...(isAwaited ? [remark(texts.beingMade)] : isNew(chapter) ? [Object.assign(remark(texts.arrived), { className: "new" })] : []));
    const button = buttonWith(numbered(chapter.number), title);
    button.onclick = () => choose(own[0]);
    const inside = document.createElement("ol");
    const entries = own.filter((scene) => !scene.isAwaited).map((scene) => {
      const entry = document.createElement("li");
      const link = buttonWith(scene.title);
      link.onclick = () => choose(scene);
      entry.append(link);
      return { scene, button: link };
    });
    inside.append(...entries.map(({ button: link }) => link.parentElement));
    item.classList.toggle("being-made", Boolean(isAwaited));
    item.append(button, inside);
    return { chapter, item, button, inside, entries };
  });

  /** All buttons, each with a name that a newer version of the list has too. */
  const namedButtons = () => chapters.flatMap(({ chapter, button, entries }) => [
    { name: chapter.id, button }, ...entries.map((entry) => ({ name: `${chapter.id}/${entry.scene.id}`, button: entry.button })),
  ]);

  function setOpen(isOpen) {
    if (isOpen === nav.classList.contains("open")) return;
    nav.classList.toggle("open", isOpen);
    openButton.setAttribute("aria-expanded", String(isOpen));
    page.inert = isOpen;
    if (isOpen) (nav.querySelector("li li [aria-current]") ?? nav.querySelector("[aria-current]"))?.focus(); else openButton.focus({ focusVisible: false });
  }

  function choose(scene) {
    setOpen(false);
    onChoose(scene);
  }

  const markCurrent = (button, isCurrent) => (isCurrent ? button.setAttribute("aria-current", "true") : button.removeAttribute("aria-current"));

  closeButton.innerHTML = ICON.close;
  closeButton.onclick = () => setOpen(false);
  openButton.onclick = () => setOpen(true);
  // What it covers does not react, so a click there arrives at the page around it.
  document.addEventListener("click", ({ target }) => { if (!nav.contains(target) && !openButton.contains(target)) setOpen(false); });
  matchMedia(NARROW).addEventListener("change", () => setOpen(false));

  function mark(current, { canScroll }) {
    for (const { chapter, button, inside, entries } of chapters) {
      const isOpen = chapter === current.chapter;
      if (isOpen) button.querySelector(".new")?.remove();
      markCurrent(button, isOpen);
      // What is hidden loses the focus.
      if (!isOpen && inside.contains(document.activeElement)) button.focus({ preventScroll: true });
      inside.hidden = !isOpen;
      for (const entry of entries) markCurrent(entry.button, entry.scene === current);
      if (!isOpen || !canScroll) continue;
      const entry = entries.find(({ scene }) => scene === current);
      for (const part of [button, ...(entry ? [entry.button] : [])]) part.scrollIntoView({ block: "nearest" });
    }
  }

  return {
    close: () => setOpen(false),
    /**
     * Lists these scenes in place of those before, with the reader at the `current` one. A chapter outside the `way` they have chosen stays, paler, and one that `isNew(chapter)` is
     * marked. Who was at a place in the list with the keyboard stays there.
     */
    fill({ scenes, way, current, isNew }) {
      const focused = namedButtons().find(({ button }) => button === document.activeElement)?.name;
      chapters = entriesOf(scenes, isNew);
      for (const { chapter, item, button } of chapters) {
        const isLeftOut = !way.some((scene) => scene.chapter === chapter);
        item.classList.toggle("left-out", isLeftOut);
        button.title = isLeftOut ? texts.leftOut : "";
      }
      list.replaceChildren(...chapters.map(({ item }) => item));
      mark(current, { canScroll: false });
      namedButtons().find(({ name }) => name === focused)?.button.focus({ preventScroll: true });
    },
    /** Marks where the reader is, and opens that chapter. Who has opened the list on a narrow page is looking for something in it, so then it stays where it is. */
    markPlace: (current) => mark(current, { canScroll: !nav.classList.contains("open") }),
  };
}
