function withText(name, text) {
  const element = document.createElement(name);
  element.textContent = text;
  return element;
}

function listOf(sources) {
  const list = document.createElement("ul");
  list.append(...sources.map((source) => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    const small = document.createElement("small");
    Object.assign(link, { href: source.url, textContent: source.title, target: "_blank", rel: "noreferrer" });
    small.textContent = source.note;
    item.append(link, small);
    return item;
  }));
  return list;
}

/** Lists where the facts of each part come from, a lesson or a chapter with its `title`, and whose voices and tools the page uses. */
export function fillSourcesPanel(panel, parts, credits) {
  const told = parts.filter(({ sources, note }) => sources.length || note);
  panel.replaceChildren(...told.flatMap(({ title, sources, note }) => [
    ...(title ? [withText("h2", title)] : []),
    ...(sources.length ? [listOf(sources)] : []),
    ...(note ? [withText("p", note)] : []),
  ]), withText("p", credits));
}
