// Shows how far the tour is and how long it takes: a bar with a part for each chapter, the time, and beside it that of an extra.
import { lengthOf, lengthOfAll } from "./route.js";
import { secondsOf } from "./telling.js";
import { fill } from "./wording.js";

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** Seconds at the usual speed until a place among these scenes, or all of them without a place. `seconds` of its sentence may be over. */
function secondsUntil(place, scenes, voice) {
  if (!place) return lengthOfAll(scenes, voice);
  const { scene: { beats }, sentence, seconds = 0 } = place;
  return lengthOfAll(scenes.slice(0, scenes.indexOf(place.scene)), voice) + lengthOf(beats.slice(0, sentence), voice) + Math.min(seconds, secondsOf(beats[sentence], voice));
}

/**
 * `now()` returns the `route`, the `place` that is told, or none when all is over, the `voice` and the `speed`. It is asked in every frame, because each of them can
 * change at any moment. `onChoose(scene)` is called with the first scene of a chapter in the bar.
 */
export function showProgress({ bar, time, extra, way, texts, now, onChoose }) {
  const parts = [...Map.groupBy(way, ({ chapter }) => chapter)].map(([chapter, scenes]) => {
    const element = document.createElement("div");
    element.title = chapter.title;
    element.onclick = () => onChoose(scenes[0]);
    element.append(document.createElement("i"));
    return { element, scenes };
  });
  bar.replaceChildren(...parts.map(({ element }) => element));

  function draw() {
    const { route, place, voice, speed } = now();
    const timeOf = (gone, scenes) => fill(texts.time, { gone: clock(gone / speed), all: clock(lengthOfAll(scenes, voice) / speed) });
    const write = (element, text) => { if (element.textContent !== text) element.textContent = text; };

    const gone = secondsUntil(route.isExtra() ? route.left() : place, way, voice);
    write(time, timeOf(gone, way));
    extra.hidden = !route.isExtra();
    if (route.isExtra()) write(extra, `${texts.extra} ${timeOf(secondsUntil(place, route.around(), voice), route.around())}`);

    let rest = gone;
    for (const { element, scenes } of parts) {
      const length = lengthOfAll(scenes, voice);
      element.style.flexGrow = length;
      element.style.setProperty("--past", `${Math.max(0, Math.min(1, rest / length)) * 100}%`);
      rest -= length;
    }
    requestAnimationFrame(draw);
  }
  draw();
}
