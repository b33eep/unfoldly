// What every flat scene has in common: its author writes HTML and SVG that names the controls, and this makes a scene of it.
import looks from "./flat.css";

const STYLE_ID = "unfoldly-flat-style";
const NARROW = 640; // Pixels. Below this, what stands side by side stands below each other.
const LARGEST = 1.15, SMALLEST = 0.4; // How much larger or smaller than usual the sheet can get.
const HALVINGS = 7; // Of the range between them, to find the size that fits.

/** Its size comes from the page. The camera has nothing to look at, so any frame does. */
const FLAT_FRAME = { isFlat: true, visibleHeight: 1, width: 1, height: 1 };

const COMPARISON = /^\s*(\w+)\s*(>=|<=|==|!=|>|<)\s*(-?\d+(?:\.\d+)?)\s*$/;
const COMPARE = {
  ">=": (a, b) => a >= b, "<=": (a, b) => a <= b, "==": (a, b) => a === b, "!=": (a, b) => a !== b, ">": (a, b) => a > b, "<": (a, b) => a < b,
};

/** Reads "view >= 2 && level < 3 || view == 7" and returns whether it holds for some controls. Not run as code: a page can be shown where that is forbidden. */
function readCondition(written, controls) {
  const alternatives = written.split("||").map((part) => part.split("&&").map((comparison) => {
    const [, name, sign, number] = comparison.match(COMPARISON) ?? [];
    if (!name) throw new Error(`"${written}" has to compare controls with numbers, such as "view >= 2 && level < 3".`);
    if (!controls.includes(name)) throw new Error(`"${written}" names "${name}", which is not one of the controls.`);
    return (values) => COMPARE[sign](values[name], Number(number));
  }));
  return (values) => alternatives.some((all) => all.every((holds) => holds(values)));
}

const escapeHtml = (text) => text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);
/** The words of a lesson are texts. Put into markup as they are, a "<" in them would begin a tag. They can also be lists. */
const asMarkup = (words = {}) => JSON.parse(JSON.stringify(words), (_, value) => (typeof value === "string" ? escapeHtml(value) : value));

function addLooks() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = looks;
  document.head.append(style);
}

/**
 * Makes the sheet as large as it can be and still fit. Its room grows as it gets smaller, so a text that is too long for the page
 * gets smaller and wider at once.
 */
function fitSheet(place, sheet) {
  const { clientWidth, clientHeight } = place;
  if (!clientWidth || !clientHeight) return;
  place.classList.toggle("narrow", clientWidth < NARROW);
  // A block beside a drawing gets the room that is there, so the sheet does not notice when that is too little.
  const rooms = [sheet, ...sheet.querySelectorAll(".beside")];
  const hasRoom = (room) => room.scrollHeight <= room.clientHeight && room.scrollWidth <= room.clientWidth;
  const lay = (size) => {
    sheet.style.width = `${clientWidth / size}px`;
    sheet.style.height = `${clientHeight / size}px`;
    sheet.style.transform = `scale(${size})`;
    return rooms.every(hasRoom);
  };
  if (lay(LARGEST)) return;
  let fits = SMALLEST, tooLarge = LARGEST;
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (fits + tooLarge) / 2;
    if (lay(middle)) fits = middle; else tooLarge = middle;
  }
  lay(fits);
}

/**
 * `picture({ words })` returns the markup. In it `data-when="view >= 2"` says when something is to be seen, `data-on` when it is marked, and
 * `data-part="ship"` gives a part its name. The `words` of the lesson come ready to be put into markup. `update(root, controls)` does what markup cannot say, after every change of the controls.
 */
export function defineFlatScene({ controls, picture, update = () => {} }) {
  function mount(place, { theme, words }) {
    addLooks();
    place.classList.add("flat");
    place.dataset.theme = theme;
    const sheet = document.createElement("div");
    // Until the controls say what is to be seen, nothing may fade or glide: it would show what comes later.
    sheet.className = "sheet unset";
    sheet.innerHTML = picture({ words: asMarkup(words) });
    place.replaceChildren(sheet);

    const named = [...sheet.querySelectorAll("[data-part]")];
    const conditions = (attribute) => [...sheet.querySelectorAll(`[${attribute}]`)].map((element) => ({ element, holds: readCondition(element.getAttribute(attribute), controls) }));
    const shown = conditions("data-when"), marked = conditions("data-on");
    let drawn;

    return {
      getRegisteredIds: () => [...new Set(named.map(({ dataset }) => dataset.part))],
      setFocus(names) {
        const isPointedOut = ({ dataset }) => Boolean(names?.includes(dataset.part));
        sheet.classList.toggle("pointing", named.some(isPointedOut));
        for (const element of named) {
          element.classList.toggle("lit", isPointedOut(element));
          element.classList.toggle("around-lit", !isPointedOut(element) && [...element.querySelectorAll("[data-part]")].some(isPointedOut));
        }
      },
      setTheme(next) { place.dataset.theme = next; },
      setCamera() {},
      resize: () => fitSheet(place, sheet),
      update(_seconds, values = {}) {
        const now = JSON.stringify(values);
        if (now === drawn) return;
        drawn = now;
        shown.forEach(({ element, holds }) => element.classList.toggle("away", !holds(values)));
        marked.forEach(({ element, holds }) => element.classList.toggle("on", holds(values)));
        update(sheet, values);
        // It may have written something longer. The measuring also settles the first picture before anything can move.
        fitSheet(place, sheet);
        sheet.classList.remove("unset");
      },
    };
  }
  return { mount, controls, frame: FLAT_FRAME };
}
