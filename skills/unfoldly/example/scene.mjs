// A stone, a stick and a block. The stick turns on the block, and the stone goes with its short end.
import * as THREE from "three";
import { boxPlate, createSurfaceMaterial } from "unfoldly/drawing";
import { defineScene } from "unfoldly/scene";

const FLOOR = -1.7, BLOCK_HEIGHT = 0.7, THICK = 0.18;
const STICK = { from: -4.2, length: 8.4 }, STONE_AT = -3.6;
const MIDDLE = 0, CLOSE = -2.2;
const GROUND = { width: 11.4, underStone: 5 };
const MOVED = 0x0d9488;

/** What a lesson can change in this scene. */
export const controls = ["view", "pressed"];

/** How much of the world the camera shows at zoom 1, and the size of what is drawn in it. */
export const frame = { visibleHeight: 8, width: 12, height: 6.4 };

export const mount = defineScene({
  frame,
  camera: { position: [0, 3, 15], target: [0, 0, 0] },
  parts: { ground: "gold", stone: "gold", stick: "orange", block: "cobalt", ways: "teal" },
}, ({ parts, words, label, arrow, show, ease, closer }) => {
  const ground = boxPlate({ w: GROUND.width, h: 0.14, d: 2.6, tone: "clayMid" });
  ground.position.y = FLOOR - 0.07;
  parts.ground.add(ground);

  const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), createSurfaceMaterial("clayDark", { roughness: 0.9 }));
  stone.scale.set(1.1, 0.85, 0.9);
  stone.castShadow = stone.receiveShadow = true;
  parts.stone.add(stone);
  const stoneName = label("stone", words.stone, { width: 2, letters: 0.42 });

  const stick = boxPlate({ w: STICK.length, h: THICK, d: 0.5, tintHex: 0xb9743a, lockColor: true });
  parts.stick.add(stick);
  const stickName = label("stick", words.stick, { width: 2, letters: 0.42 });

  const block = boxPlate({ w: 0.9, h: BLOCK_HEIGHT, d: 0.9, tintHex: 0x3565c9, lockColor: true });
  parts.block.add(block);
  const blockName = label("block", words.block, { width: 2, letters: 0.42 });

  // The way each end has moved.
  const down = arrow("ways", { color: MOVED, beads: 5, speed: 1.2 }), up = arrow("ways", { color: MOVED, beads: 2, speed: 0.3 });
  const farName = label("ways", words.far, { width: 3.4, letters: 0.42 });
  label("ways", words.near, { at: [-4.5, FLOOR - 0.5, 1.4], width: 3.4, letters: 0.42 });

  const slope = (reach) => Math.asin(BLOCK_HEIGHT / reach);

  return ({ view, pressed }) => {
    // Alone, the stone fills the picture. The ground is short for as long, or it would be cut at the edge.
    closer(view === 0 && { at: [STONE_AT, FLOOR + 1], factor: 2 });
    const groundWidth = ease("ground", view === 0 ? GROUND.underStone : GROUND.width);
    ground.scale.x = groundWidth / GROUND.width;
    ground.position.x = ease("ground at", view === 0 ? STONE_AT : 0);

    const pivot = ease("pivot", view >= 2 ? CLOSE : MIDDLE);
    const shortSide = pivot - STICK.from, longSide = STICK.length - shortSide;
    // At rest the short end lies on the ground, pressed down the long one does.
    const turned = ease("turned", pressed ? -slope(longSide) : slope(shortSide));
    const top = FLOOR + BLOCK_HEIGHT + THICK / 2;
    const onStick = (x) => top + (x - pivot) * Math.tan(turned);

    block.position.set(pivot, FLOOR + BLOCK_HEIGHT / 2, 0);
    blockName.place([pivot, FLOOR - 0.5, 1.4]);
    stick.rotation.z = turned;
    const center = STICK.from + STICK.length / 2 - pivot;
    stick.position.set(pivot + center * Math.cos(turned), top + center * Math.sin(turned), 0);
    // Beside the stick, not on it, however steep it is.
    stickName.place([2.6, onStick(2.6) + 0.5 + 0.7 * Math.abs(Math.tan(turned)), 0.3]);

    const lies = view >= 1 ? onStick(STONE_AT) + THICK / 2 : FLOOR;
    stone.position.set(STONE_AT, ease("stone", lies) + 0.8, 0);
    stoneName.place([STONE_AT, stone.position.y + 1.2, 0.3]);

    const width = ease("ways", view >= 4 ? 0.05 : 0);
    const end = pivot + longSide, highest = top + longSide * Math.sin(slope(shortSide));
    farName.place([end + 0.2, highest + 0.5, 0.3]);
    down.set({ from: [end + 0.3, highest, 0], to: [end + 0.3, FLOOR + 0.1, 0], lift: 0, width });
    up.set({ from: [STICK.from - 1, FLOOR + 0.1, 0], to: [STICK.from - 1, top + shortSide * Math.sin(slope(longSide)), 0], lift: 0, width });

    show("stick", view >= 1);
    show("block", view >= 1);
    show("ways", view >= 4);
    stickName.show(view < 3);
    stoneName.show(view < 3);
  };
});
