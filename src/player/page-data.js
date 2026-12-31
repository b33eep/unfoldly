/** Runs the scenes of a page that is newer than the open one, so that its lessons can be drawn here. Returns whether they load. */
export function runScenesOf(newerPage) {
  // A scene that breaks leaves the global as it is. The new lessons would get the pictures of the old ones.
  globalThis.unfoldlyScenes = undefined;
  const script = document.createElement("script");
  script.textContent = newerPage.getElementById("scenes").textContent;
  document.head.append(script);
  script.remove();
  return Boolean(globalThis.unfoldlyScenes);
}

/** Reads a tour from a page whose scenes have run. Each scene comes with its `drawing`. */
export function readTour(page) {
  const { scenes: drawings } = globalThis.unfoldlyScenes;
  const { chapters, ...tour } = JSON.parse(page.getElementById("tour").textContent);
  return { ...tour, chapters: chapters.map((chapter) => ({ ...chapter, scenes: chapter.scenes.map((scene) => ({ ...scene, drawing: drawings[scene.scene] })) })) };
}

/** Reads the overview with its chapters from a page whose scenes have run. Each comes with its own scene. */
export function readOverview(page) {
  const { scenes } = globalThis.unfoldlyScenes;
  const withScene = (lesson) => ({ ...lesson, scene: scenes[lesson.scene] });
  const overview = JSON.parse(page.getElementById("lesson").textContent);
  return { ...withScene(overview), chapters: overview.chapters.map(withScene) };
}
