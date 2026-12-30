// What the check does inside the page of a lesson, whatever its scene is. Chrome gets each function as text, so none of them can use another.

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

/** What the scene says about itself. */
export function describeScene() {
  const { scene, controls, isFlat } = globalThis.unfoldly;
  return { parts: scene.getRegisteredIds(), controls, isFlat };
}
