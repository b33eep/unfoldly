// How the check looks at a flat picture, inside the page. in-3d-page.js has functions with the same names for one in 3D.
// Chrome gets each function as text, so none of them can use another.

/** Shows a step, an aside or a scene standing still. Returns the edges at which something is cut off, the texts with letters below `leastLetters` pixels, and the pairs of texts that lie on each other. */
export function showStillAndFindFaults(place, frames, ms, leastLetters) {
  const TOLERANCE = 2; // Pixels. The end of a line may stand on the edge.
  globalThis.unfoldly.showStill(place);
  globalThis.passTime(frames, ms);

  const picture = document.getElementById("picture");
  const sheet = picture.querySelector(".sheet");
  const isSeen = (element) => !element.closest(".away, defs, clipPath, mask, marker, pattern, symbol") && element.getClientRects().length > 0;
  const seen = [...sheet.querySelectorAll("*")].filter(isSeen);
  // Of a group only what is in it counts, for that may be hidden. What is clipped shall end there.
  const drawn = seen.filter((element) => !element.matches("svg, g") && !element.closest("[clip-path]"));

  const page = picture.getBoundingClientRect();
  const edges = new Set();
  for (const element of drawn) {
    const box = element.getBoundingClientRect();
    const drawing = element.closest("svg")?.getBoundingClientRect() ?? page;
    if (box.left < Math.max(page.left, drawing.left) - TOLERANCE) edges.add("left");
    if (box.right > Math.min(page.right, drawing.right) + TOLERANCE) edges.add("right");
    if (box.top < Math.max(page.top, drawing.top) - TOLERANCE) edges.add("top");
    if (box.bottom > Math.min(page.bottom, drawing.bottom) + TOLERANCE) edges.add("bottom");
  }

  const sizeOfSheet = sheet.getBoundingClientRect().width / sheet.offsetWidth;
  /** How many pixels of the page one unit of an element is. */
  const scaleOf = (element) => {
    const matrix = element.getScreenCTM?.();
    return matrix ? Math.hypot(matrix.c, matrix.d) : sizeOfSheet;
  };
  const hasOwnText = (element) => [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.data.trim());
  const small = seen.filter(hasOwnText)
    .map((element) => ({ text: element.textContent.replace(/\s+/g, " ").trim(), letters: Number.parseFloat(getComputedStyle(element).fontSize) * scaleOf(element) }))
    .filter(({ letters }) => letters < leastLetters)
    .map(({ text, letters }) => ({ text, letters: Math.floor(letters) }));

  // Above and below the letters a line has room, where another may begin.
  const ROOM_ABOVE = 0.22, ROOM_BELOW = 0.2, TOUCHING = 1;
  const isInline = (element) => (element.matches("tspan") ? !element.matches("[x], [y], [dy]") : getComputedStyle(element).display.startsWith("inline"));
  /** The corners of the letters in a box around a line, in order. A slanted line keeps its slant. */
  const cornersOf = ({ left, right, top, bottom }, matrix = new DOMMatrix()) => {
    const upper = top + (bottom - top) * ROOM_ABOVE, lower = bottom - (bottom - top) * ROOM_BELOW;
    return [[left, upper], [right, upper], [right, lower], [left, lower]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(matrix));
  };
  const linesOf = (element) => {
    const matrix = element.getScreenCTM?.();
    if (matrix && (Math.abs(matrix.b) > 0.01 || matrix.a < 0)) {
      // Lines with a place of their own are measured by themselves. While they are away, the box is only that of the first one.
      const others = [...element.querySelectorAll("tspan")].filter((line) => !isInline(line)).map(({ style }) => ({ style, display: style.display }));
      others.forEach(({ style }) => { style.display = "none"; });
      const { x, y, width, height } = element.getBBox();
      others.forEach(({ style, display }) => { style.display = display; });
      return [cornersOf({ left: x, right: x + width, top: y, bottom: y + height }, matrix)];
    }
    const range = document.createRange();
    return [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.data.trim()).flatMap((node) => {
      range.selectNodeContents(node);
      return [...range.getClientRects()].map((box) => cornersOf(box));
    });
  };
  const lines = seen.filter((element) => hasOwnText(element) && element.checkVisibility({ opacityProperty: true, visibilityProperty: true })).flatMap((element) => {
    let block = element;
    while (isInline(block)) block = block.parentElement;
    return linesOf(element).map((corners) => ({ block, text: block.textContent.replace(/\s+/g, " ").trim(), corners }));
  });
  /** How far two boxes reach into each other, seen along the sides of the first. Where a gap can be seen between them it is negative. */
  const depthAlong = (one, other) => Math.min(...[[0, 1], [1, 2]].map(([from, to]) => {
    const x = one[to].x - one[from].x, y = one[to].y - one[from].y, length = Math.hypot(x, y);
    const [first, second] = [one, other].map((corners) => corners.map((corner) => (corner.x * x + corner.y * y) / length));
    return Math.min(Math.max(...first), Math.max(...second)) - Math.max(Math.min(...first), Math.min(...second));
  }));
  const areOnEachOther = ({ corners: one }, { corners: other }) => Math.min(depthAlong(one, other), depthAlong(other, one)) > TOUCHING;
  // Somebody draws a text over itself to give it an edge.
  const isSameTwice = (one, other) => one.text === other.text && one.corners.every(({ x, y }, i) => Math.hypot(x - other.corners[i].x, y - other.corners[i].y) < TOLERANCE);
  const pairs = lines.flatMap((one, i) => lines.slice(i + 1).filter((other) => other.block !== one.block && !isSameTwice(one, other) && areOnEachOther(one, other)).map((other) => [one.text, other.text]));
  const overlapping = [...new Set(pairs.map((pair) => JSON.stringify(pair)))].map((pair) => JSON.parse(pair));
  return { edges: [...edges], small, overlapping };
}

/** Draws the picture alone: beside a text its size would depend on the length of that text. What it looks like only a photo of it can say, so nothing may hide it. */
export function drawPicture(controls, frames, ms) {
  document.getElementById("intro")?.remove();
  document.body.classList.remove("waiting");
  globalThis.unfoldly.scene.update((frames * ms) / 1000, controls);
}

/** Draws one picture after another, and returns for each the texts that were not there before. */
export function drawAndCollectNewTexts(pictures, frames, ms) {
  const known = new Set();
  // A word in bold belongs to the sentence around it. A `tspan` with a place of its own begins a line.
  const isInline = (element) => (element.matches("tspan") ? !element.matches("[x], [y], [dy]") : getComputedStyle(element).display.startsWith("inline"));
  const blockAround = (node) => {
    let element = node.parentElement;
    while (isInline(element)) element = element.parentElement;
    return element;
  };
  const visibleTexts = () => {
    const nodes = document.createTreeWalker(document.querySelector("#picture .sheet"), NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    const texts = new Map();
    while (nodes.nextNode()) {
      const node = nodes.currentNode;
      const isBreak = node.nodeName === "BR";
      if ((node.nodeType !== Node.TEXT_NODE && !isBreak) || node.parentElement.closest(".away, style, title, desc")) continue;
      const block = blockAround(node);
      texts.set(block, (texts.get(block) ?? "") + (isBreak ? " " : node.data));
    }
    return new Set(texts.values().map((text) => text.replace(/\s+/g, " ").trim()).filter(Boolean));
  };
  return pictures.map((controls) => {
    globalThis.unfoldly.scene.update((frames * ms) / 1000, controls);
    const unknown = [...visibleTexts()].filter((text) => !known.has(text));
    unknown.forEach((text) => known.add(text));
    return unknown;
  });
}
