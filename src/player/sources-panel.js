import { isOwnFile } from "../own-material.js";
import { fill } from "./wording.js";

function withText(name, text) {
  const element = document.createElement(name);
  element.textContent = text;
  return element;
}

function linkTo({ url, title }) {
  const link = withText("a", title);
  Object.assign(link, { href: url, target: "_blank", rel: "noreferrer" });
  return link;
}

/** The page does not know where a file of one's own lies. */
const titleWithFile = ({ file, title = file }) => (title.includes(file) ? title : `${title} (${file})`);

function listOf(sources) {
  const list = document.createElement("ul");
  list.append(...sources.map((source) => {
    const item = document.createElement("li");
    item.append(isOwnFile(source) ? withText("span", titleWithFile(source)) : linkTo(source), withText("small", source.note));
    return item;
  }));
  return list;
}

const partFor = ({ title, sources, note }) => [
  ...(title ? [withText("h2", title)] : []),
  ...(sources.length ? [listOf(sources)] : []),
  ...(note ? [withText("p", note)] : []),
];

/**
 * What the page is made from: at the top the source of what is told and shown at this moment, then those of each part, and whose voices and tools it uses.
 * `sourcesNow()` returns the sources of this moment.
 */
export function createSourcesPanel({ panel, button, texts, credits, sourcesNow }) {
  const now = withText("p", "");
  now.className = "source-now";
  const list = document.createElement("div");
  panel.replaceChildren(now, list);

  function followSentence() {
    if (panel.hidden) return;
    const names = sourcesNow().map((source) => (isOwnFile(source) ? titleWithFile(source) : source.title));
    now.hidden = !names.length;
    now.textContent = fill(texts.sourcesNow, { sources: names.join(", ") });
  }

  function toggle(open = panel.hidden) {
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    followSentence();
  }
  button.onclick = () => toggle();

  return {
    /** Lists the sources of these parts, a lesson or the chapters with their `title`. */
    fill(parts) { list.replaceChildren(...parts.filter(({ sources, note }) => sources.length || note).flatMap(partFor), withText("p", credits)); },
    /** To be called with each sentence that begins, and whenever something else stands on the page. */
    followSentence,
    close: () => toggle(false),
  };
}

/** The sources with these titles, in their order and each once. A sentence or a picture need not have one. */
export const sourcesNamed = (sources, titles) => [...new Set(titles)].flatMap((wanted) => sources.find(({ title }) => title && title === wanted) ?? []);
