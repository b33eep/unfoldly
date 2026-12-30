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

/** `page` is what the open list covers. `onChoose(scene)` is called with the scene to go to, for a chapter with its first one. */
export function createContents({ nav, list, openButton, closeButton, page, scenes, texts, onChoose }) {
  const chapters = [...Map.groupBy(scenes, ({ chapter }) => chapter)].map(([chapter, own]) => {
    const item = document.createElement("li");
    const button = buttonWith(numbered(chapter.number), chapter.title);
    button.onclick = () => choose(own[0]);
    const inside = document.createElement("ol");
    const entries = own.map((scene) => {
      const entry = document.createElement("li");
      const link = buttonWith(scene.title);
      link.onclick = () => choose(scene);
      entry.append(link);
      return { scene, button: link };
    });
    inside.append(...entries.map(({ button: link }) => link.parentElement));
    item.append(button, inside);
    return { chapter, item, button, inside, entries };
  });
  list.replaceChildren(...chapters.map(({ item }) => item));

  function setOpen(isOpen) {
    if (isOpen === nav.classList.contains("open")) return;
    nav.classList.toggle("open", isOpen);
    openButton.setAttribute("aria-expanded", String(isOpen));
    page.inert = isOpen;
    if (isOpen) nav.querySelector("li li [aria-current]")?.focus(); else openButton.focus({ focusVisible: false });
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

  return {
    close: () => setOpen(false),
    /** Marks where the reader is, and opens that chapter. */
    markPlace(current) {
      for (const { chapter, button, inside, entries } of chapters) {
        const isOpen = chapter === current.chapter;
        markCurrent(button, isOpen);
        // What is hidden loses the focus.
        if (!isOpen && inside.contains(document.activeElement)) button.focus({ preventScroll: true });
        inside.hidden = !isOpen;
        for (const entry of entries) markCurrent(entry.button, entry.scene === current);
        // Who has opened the list on a narrow page is looking for something in it.
        const mayScroll = isOpen && !nav.classList.contains("open");
        if (mayScroll) for (const part of [button, entries.find(({ scene }) => scene === current).button]) part.scrollIntoView({ block: "nearest" });
      }
    },
    /** Chapters outside the way the reader has chosen stay, paler. */
    markWay(way) {
      for (const { chapter, item, button } of chapters) {
        const isLeftOut = !way.some((scene) => scene.chapter === chapter);
        item.classList.toggle("left-out", isLeftOut);
        button.title = isLeftOut ? texts.leftOut : "";
      }
    },
  };
}
