// The drawing engine as scenes get it: vendored and unedited, with one limit moved.
import { createStudioStage as createStage } from "unfoldly/vendored-engine";

export * from "unfoldly/vendored-engine";

// The engine stops moving away at 0.45. A wide picture on a narrow phone needs less, or its sides are cut off.
const FURTHEST_ZOOM = 0.1;

export function createStudioStage(canvas, options) {
  const stage = createStage(canvas, options);
  stage.controls.minZoom = FURTHEST_ZOOM;
  return stage;
}
