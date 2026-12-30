// The drawing engine as scenes get it: vendored and unedited, with one limit moved and a camera that starts in its place.
import { createStudioStage as createStage } from "unfoldly/vendored-engine";

export * from "unfoldly/vendored-engine";

// The engine stops moving away at 0.45. A wide picture on a narrow phone needs less, or its sides are cut off.
const FURTHEST_ZOOM = 0.1;

export function createStudioStage(canvas, options) {
  const stage = createStage(canvas, options);
  stage.controls.minZoom = FURTHEST_ZOOM;

  const { goToCamera, render } = stage;
  let isDrawn = false;
  // Before anything can be seen there is no way to show. Otherwise a picture begins too large and shrinks.
  stage.goToCamera = (preset, zoom) => {
    goToCamera(preset, zoom);
    if (isDrawn || zoom === undefined) return;
    stage.camera.zoom = zoom;
    stage.camera.updateProjectionMatrix();
  };
  stage.render = (seconds) => {
    isDrawn = true;
    render(seconds);
  };
  return stage;
}
