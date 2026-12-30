/** Lists where the facts of a lesson come from, and whose voices and tools it uses. */
export function fillSourcesPanel(panel, { sources, note, credits }) {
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
  const paragraphs = [note, credits].filter(Boolean).map((text) => {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    return paragraph;
  });
  panel.replaceChildren(list, ...paragraphs);
}
