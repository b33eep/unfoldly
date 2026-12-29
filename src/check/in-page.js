// What the check does inside the page of a lesson. Chrome gets each function as text, so none of them can use another.

/**
 * Comes before anything else in the page. Time stands still there until `passTime` is called, and chance
 * always falls the same way (the engine shades with random noise). So equal pictures are equal to the pixel.
 */
export function holdTimeAndChance() {
  let seed = 1;
  Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let now = 0;
  let waiting = [];
  const watchers = [];
  // The browser tells a hidden tab late that a size has changed, and a new size empties the picture.
  globalThis.ResizeObserver = class {
    constructor(onResize) { watchers.push(onResize); }
    observe() {}
  };
  globalThis.requestAnimationFrame = (draw) => waiting.push(draw);
  performance.now = () => now;
  globalThis.passTime = (frames, ms) => {
    watchers.forEach((onResize) => onResize());
    for (let i = 0; i < frames; i++) {
      now += ms;
      const due = waiting;
      waiting = [];
      due.forEach((draw) => draw(now));
    }
  };
}

/** Shows a step or an aside standing still. `place` says which, and at which sentence. */
export function showStill(place, frames, ms) {
  globalThis.unfoldly.showStill(place);
  globalThis.passTime(frames, ms);
}

/** Draws the picture alone: beside a text its size would depend on the length of that text. */
export function drawPicture(controls, frames, ms) {
  for (let i = 0; i < frames; i++) globalThis.unfoldly.scene.update(ms / 1000, controls);
  return document.getElementById("picture").toDataURL();
}

/**
 * Comes before anything else in the page, and writes down which texts have been visible in the picture.
 * The engine writes a text on a canvas of its own, and the graphics card gets that canvas once it is visible.
 */
export function watchTextsInPicture() {
  const writing = CanvasRenderingContext2D.prototype;
  const painting = WebGL2RenderingContext.prototype;
  const written = new WeakMap();
  const visible = new Map();
  const { fillText, clearRect } = writing;
  writing.fillText = function (text, ...rest) {
    written.set(this.canvas, [...(written.get(this.canvas) ?? []), text]);
    fillText.call(this, text, ...rest);
  };
  writing.clearRect = function (...area) {
    written.delete(this.canvas);
    clearRect.apply(this, area);
  };
  for (const name of ["texImage2D", "texSubImage2D"]) {
    const upload = painting[name];
    painting[name] = function (...values) {
      const canvas = values.find((value) => value instanceof HTMLCanvasElement);
      if (written.has(canvas)) visible.set(canvas, written.get(canvas));
      upload.apply(this, values);
    };
  }
  globalThis.visibleTexts = () => [...visible.values()].flat();
}

/** What the scene says about itself. */
export function describeScene() {
  const { scene, controls } = globalThis.unfoldly;
  return { parts: scene.getRegisteredIds(), controls };
}

/** Draws one picture after another until it stands still, and returns for each the texts that were not there before. */
export function drawAndCollectNewTexts(pictures, frames, ms) {
  const known = new Set();
  return pictures.map((controls) => {
    for (let i = 0; i < frames; i++) globalThis.unfoldly.scene.update(ms / 1000, controls);
    const texts = [...new Set(globalThis.visibleTexts())].filter((text) => !known.has(text));
    texts.forEach((text) => known.add(text));
    return texts;
  });
}
