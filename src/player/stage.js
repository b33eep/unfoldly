// The place of the picture. It holds one scene at a time, in 3D or flat, and draws it in every frame.

// What reaches the end of its frame shall not touch the edge of the page.
const FILLED = 0.97;

const light = matchMedia("(prefers-color-scheme: light)");
const theme = () => (light.matches ? "light" : "dark");

/** A browser keeps few pictures in 3D alive at once. */
function endPicture(used) {
  used.__studioStage?.dispose();
  used.getContext?.("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
}

/** Puts an empty place for the picture of a scene where the last one was: a canvas for one in 3D, and an element that takes markup for a flat one. */
function placeFor({ frame }, used) {
  const place = document.createElement(frame.isFlat ? "div" : "canvas");
  place.id = used.id;
  // A flat picture has texts and tables of its own, which an "img" would hide from who listens to the page.
  place.setAttribute("role", frame.isFlat ? "group" : "img");
  place.setAttribute("aria-label", used.getAttribute("aria-label"));
  used.replaceWith(place);
  endPicture(used);
  return place;
}

/** `room` is the element around the `picture`, which gets replaced with every scene. `controlsNow()` says how the picture stands at this moment. */
export function createStage({ room, picture, controlsNow }) {
  let place = picture;
  let drawing; // What the file of the scene exports.
  let scene = null; // None before the first one, and after one that broke while it was put here.
  let canDraw = false; // Until the scene breaks while it is drawn. The next one can again.

  function fit() {
    const { clientWidth, clientHeight } = room;
    if (!scene || !clientHeight) return;
    const { frame } = drawing;
    const visibleWidth = (frame.visibleHeight * clientWidth) / clientHeight;
    scene.setCamera("hero", FILLED * Math.min(frame.visibleHeight / frame.height, visibleWidth / frame.width));
    scene.resize();
  }

  /**
   * One loop for all scenes: a new one is drawn before anything else in its first frame, so nothing flashes up. A scene that breaks in it is not drawn again,
   * and its error is not caught here, so that the check of a lesson hears of it.
   */
  function draw(last) {
    requestAnimationFrame((now) => {
      draw(now);
      if (!canDraw) return;
      canDraw = false;
      scene.update((now - last) / 1000, controlsNow());
      canDraw = true;
    });
  }

  light.addEventListener("change", () => scene?.setTheme(theme()));
  new ResizeObserver(fit).observe(room);
  draw(performance.now());

  return {
    fit,
    /** Puts a scene in place of the last one. `next` is what its file exports. When it breaks, there is no picture until the next one. */
    show(next, words) {
      scene = null;
      canDraw = false;
      place = placeFor(next, place);
      drawing = next;
      scene = drawing.mount(place, { theme: theme(), words });
      canDraw = true;
    },
    setFocus: (parts) => scene?.setFocus(parts),
    scene: () => scene,
  };
}
