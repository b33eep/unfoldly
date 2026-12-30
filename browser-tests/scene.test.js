// What `unfoldly/scene` draws. Each scene measures itself and throws when something is wrong, and the check names that.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { problemsOfScene } from "./small-scene.js";

describe("the scene helper", { concurrency: 3, timeout: 60000 }, () => {
  test("a frame that is much wider than a phone fits on one", async () => {
    assert.deepEqual(await problemsOfScene(`({ parts }) => {
      parts.thing.add(...[-9.4, 9.4].map((x) => { const thing = cube(); thing.position.x = x; return thing; }));
      return ({ view }) => { parts.thing.scale.y = 1 + view; };
    }`, { frame: { visibleHeight: 8, width: 20, height: 4 } }), []);
  });

  test("coming closer makes the thing larger, but not its name and the line that leads to it", async () => {
    assert.deepEqual(await problemsOfScene(`({ parts, label, closer }) => {
      const thing = cube();
      const name = label("thing", "Thing", { at: [0, 1, 0], to: [0, 0.5, 0] });
      const line = meshesIn(parts.thing).find(({ geometry }) => geometry.type === "CylinderGeometry");
      parts.thing.add(thing);
      const widthOf = (mesh) => mesh.getWorldScale(new THREE.Vector3()).x;
      let near = 0;
      return ({ view }, passed) => {
        closer(view === 1 && { at: [0, 0], factor: 3 });
        near = view === 1 ? near + passed : 0;
        if (Math.abs(widthOf(name.mesh) - 1) > 0.01) throw new Error("The letters have grown.");
        if (Math.abs(widthOf(line) - 1) > 0.01) throw new Error("The line has grown.");
        if (near > 2.5 && Math.abs(widthOf(thing) - 3) > 0.01) throw new Error("The thing has not grown.");
      };
    }`), []);
  });

  test("an arrow ends with its tip at the place it leads to, straight or curved, and its beads run along it", async () => {
    assert.deepEqual(await problemsOfScene(`({ parts, arrow }) => {
      const way = arrow("thing", { color: 0xf5a80c });
      const beads = meshesIn(parts.thing).find((piece) => piece.isInstancedMesh);
      const first = new THREE.Matrix4(), place = new THREE.Vector3();
      let frames = 0, before;
      return ({ view }) => {
        if (view === 0) way.set({ from: [-2, 0, 0], to: [3, 0, 0] });
        else way.set({ from: [-2, 0, 0], to: [3, -2, 0], lift: 1 });
        const { min, max } = new THREE.Box3().setFromObject(parts.thing, true);
        const tip = view === 0 ? max.x - 3 : min.y + 2;
        if (Math.abs(tip) > 0.01) throw new Error("The tip is " + tip.toFixed(2) + " beside its place.");
        beads.getMatrixAt(0, first);
        const now = place.setFromMatrixPosition(first).x;
        if (++frames > 2 && now === before) throw new Error("The beads stand still.");
        if (frames > 2 && first.getMaxScaleOnAxis() > 0.1) throw new Error("The beads are too large.");
        before = now;
      };
    }`), []);
  });

  test("an arrow never shows a wrong direction: slightly bent, short, without a length, or not laid yet", async () => {
    assert.deepEqual(await problemsOfScene(`({ parts, arrow }) => {
      const way = arrow("thing", { color: 0xf5a80c });
      const pieces = meshesIn(parts.thing).filter((piece) => !piece.isInstancedMesh);
      const head = pieces.find(({ geometry }) => geometry.type === "ConeGeometry");
      const isSeen = () => head.visible && head.parent.visible;
      if (isSeen()) throw new Error("It is there before it is laid.");
      const extra = cube();
      parts.thing.add(extra);
      return ({ view }) => {
        extra.visible = view === 1;
        for (const [length, lift] of [[5, 0.3], [1, 0.1], [0.5, 0.1]]) {
          way.set({ from: [0, 0, 0], to: [length, 0, 0], lift });
          const points = new THREE.Vector3(0, 1, 0).applyQuaternion(head.quaternion);
          const degrees = THREE.MathUtils.radToDeg(Math.atan2(-points.y, points.x));
          if (degrees < 0 || degrees > 35) throw new Error("With length " + length + " and lift " + lift + " it points down by " + degrees.toFixed(0));
        }
        way.set({ from: [0, 0, 0], to: [0.2, 0, 0] });
        for (const piece of pieces) {
          const { min } = new THREE.Box3().setFromObject(piece, true);
          if (min.x < -0.01) throw new Error("Short, it runs backwards to " + min.x.toFixed(2));
        }
        way.set({ from: [1, 0, 0], to: [1, 0, 0] });
        if (isSeen()) throw new Error("Without a length it still points somewhere.");
      };
    }`), []);
  });
});
