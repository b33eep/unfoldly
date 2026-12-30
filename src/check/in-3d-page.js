// How the check looks at a picture in 3D, inside the page. in-flat-page.js has functions with the same names for a flat one.
// Chrome gets each function as text, so none of them can use another.

/**
 * Shows a step or an aside standing still. `place` says which, and at which sentence. Returns the edges at which the picture is cut off:
 * where something ends hard at the edge, or stands beyond it. Both in one, because the picture can be read only in the task that has drawn it.
 * How large the letters of its texts are and whether two of them overlap cannot be read from it.
 */
export function showStillAndFindFaults(place, frames, ms) {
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
  return { edges: Object.keys(hard).filter((edge) => hard[edge] || beyond[edge] > FEW_PIXELS), small: [], overlapping: [] };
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
