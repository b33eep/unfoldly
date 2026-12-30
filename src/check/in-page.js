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

/**
 * Shows a step or an aside standing still. `place` says which, and at which sentence. Returns the edges at which the picture is cut off:
 * where something ends hard at the edge, or stands beyond it. Both in one, because the picture can be read only in the task that has drawn it.
 */
export function showStillAndFindCutEdges(place, frames, ms) {
  // Without a graphics card the ground of the picture differs from the one of the page by up to 20.
  const FAINT = 24, STRONG = 96;
  // What fades out is clearly stronger this far inside, as a share of the picture.
  const INSIDE = 0.05, FADING = 0.75;
  // How small the page gets in the middle of what lies around it.
  const FROM_AFAR = 0.5;
  const FEW_PIXELS = 3;
  globalThis.unfoldly.showStill(place);
  globalThis.passTime(frames, ms);

  const picture = document.getElementById("picture");
  const { width, height } = picture;
  const ground = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
  const context = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", { willReadFrequently: true });
  /** Returns how much the pixel at a place stands out from the ground. */
  const readContrasts = () => {
    context.clearRect(0, 0, width, height);
    context.drawImage(picture, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    return (x, y) => {
      const at = (y * width + x) * 4;
      return Math.max(Math.abs(data[at] - ground[0]), Math.abs(data[at + 1] - ground[1]), Math.abs(data[at + 2] - ground[2]));
    };
  };
  const count = (length, matches) => Array.from({ length }, (_, i) => i).filter(matches).length;

  const near = readContrasts();
  /** `at` gives the pixel that lies `i` along the edge and `depth` away from it. */
  const endsHard = (length, across, at) => count(length, (i) => {
    const contrast = near(...at(i, 0));
    return contrast > STRONG || (contrast > FAINT && contrast > FADING * near(...at(i, Math.round(across * INSIDE))));
  }) > FEW_PIXELS;

  const { camera, render } = picture.__studioStage;
  const lookFrom = (zoom) => {
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    render(0);
  };
  const { zoom } = camera;
  lookFrom(zoom * FROM_AFAR);
  const far = readContrasts();
  lookFrom(zoom);
  const page = { left: (width * (1 - FROM_AFAR)) / 2, right: (width * (1 + FROM_AFAR)) / 2, top: (height * (1 - FROM_AFAR)) / 2, bottom: (height * (1 + FROM_AFAR)) / 2 };
  const beyond = { left: 0, right: 0, top: 0, bottom: 0 };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isOnPage = x >= page.left - 1 && x <= page.right && y >= page.top - 1 && y <= page.bottom;
      if (isOnPage || far(x, y) <= STRONG) continue;
      if (x < page.left) beyond.left++; else if (x > page.right) beyond.right++;
      if (y < page.top) beyond.top++; else if (y > page.bottom) beyond.bottom++;
    }
  }

  const hard = {
    left: endsHard(height, width, (i, depth) => [depth, i]),
    right: endsHard(height, width, (i, depth) => [width - 1 - depth, i]),
    top: endsHard(width, height, (i, depth) => [i, depth]),
    bottom: endsHard(width, height, (i, depth) => [i, height - 1 - depth]),
  };
  return Object.keys(hard).filter((edge) => hard[edge] || beyond[edge] > FEW_PIXELS);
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
