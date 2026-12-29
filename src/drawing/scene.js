// What every scene of a lesson has in common, so that a new one only draws its subject.
import * as THREE from "three";
import { createStudioStage, createSurfaceMaterial, lettering, linkArc } from "unfoldly/drawing";

const INK = { dark: 0xe8ebf0, light: 0x252b34 };
const LONGEST_STEP = 0.1; // Seconds. After a pause in a hidden tab the picture must not jump.
const ALMOST_THERE = 1e-3;
const FULL_TURN = 2 * Math.PI;
const LETTER_WIDTH = 0.56; // Of its height, on average.
const POINTER = { radius: 0.018, dot: 0.055 };
const HEAD = { radius: 2.8, length: 6.5 }; // Of an arrow, in widths of its line.
const SHORTEST_IN_HEADS = 1.5; // How long an arrow has to be for a head of the usual size.

/** A thin line with a dot at its end, from beside a text to the thing it names. */
function createPointer(ink) {
  const material = new THREE.MeshBasicMaterial({ color: ink, toneMapped: false });
  const line = new THREE.Mesh(new THREE.CylinderGeometry(POINTER.radius, POINTER.radius, 1, 8), material);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(POINTER.dot, 16, 12), material);
  const group = new THREE.Group();
  group.add(line, dot);
  const up = new THREE.Vector3(0, 1, 0);
  return {
    group,
    paint(color) { material.color.set(color); },
    /** `half` is half the size of the text, which the line must not touch. `thickness` is 1 for the usual one. */
    lay(from, to, half, thickness) {
      const start = new THREE.Vector3(...from), end = new THREE.Vector3(...to);
      const way = end.clone().sub(start);
      const outOfText = Math.min(half.width / Math.max(Math.abs(way.x), 1e-6), half.height / Math.max(Math.abs(way.y), 1e-6));
      start.addScaledVector(way, Math.min(outOfText, 1));
      way.subVectors(end, start);
      line.scale.set(thickness, Math.max(way.length(), 1e-6), thickness);
      line.position.copy(start).addScaledVector(way, 0.5);
      line.quaternion.setFromUnitVectors(up, way.normalize());
      dot.position.copy(end);
      dot.scale.setScalar(thickness);
    },
  };
}

/** A line with a head at its end. White beads run along it. */
function createArrow({ color, beads = 4 }) {
  const line = linkArc({ color, beads });
  const material = createSurfaceMaterial("clayMid", { tintHex: color, lockColor: true, roughness: 0.4 });
  // As bright as the line.
  material.emissive.set(color);
  material.emissiveIntensity = 0.35;
  material.userData.glows = true;
  const head = new THREE.Mesh(new THREE.ConeGeometry(HEAD.radius, HEAD.length, 24).translate(0, -HEAD.length / 2, 0), material);
  const group = new THREE.Group();
  group.add(line.group, head);
  head.visible = false;
  const up = new THREE.Vector3(0, 1, 0), start = new THREE.Vector3(), end = new THREE.Vector3(), way = new THREE.Vector3();
  return {
    group,
    run: line.update,
    set({ from, to, lift = 0, width = 0.05 }) {
      start.set(...from);
      end.set(...to);
      // An arrow shorter than its head would point backwards, so a short one is small as a whole.
      const size = Math.min(width, (start.distanceTo(end) + Math.abs(lift)) / (HEAD.length * SHORTEST_IN_HEADS));
      // The head lies on the last piece of the curve that is as long as itself. At its very end a curve stands upright.
      way.set(0, 0, 0);
      for (let u = 1; u > 0.5 && way.length() < HEAD.length * size; u -= 0.01) {
        way.subVectors(end, start).multiplyScalar((1 + Math.cos(Math.PI * u)) / 2);
        way.y -= lift * Math.sin(Math.PI * u);
      }
      way.normalize();
      head.position.copy(end);
      head.quaternion.setFromUnitVectors(up, way);
      head.scale.setScalar(Math.max(size, 1e-6));
      head.visible = size > 0.001;
      line.set({ from, to: end.addScaledVector(way, -HEAD.length * size * 0.9).toArray(), lift, width: size });
    },
  };
}

/**
 * Returns the `mount` a lesson needs. `draw` builds the picture once and returns a function that is called for every
 * frame with the controls of the lesson, the seconds that have passed and the theme.
 *
 * - `frame`: how much of the world is visible at zoom 1, and the size of what is drawn around the target of the camera
 * - `parts`: the names a lesson can focus on, each with the colour that points it out
 */
export function defineScene({ frame, camera, parts: accents }, draw) {
  return function mount(canvas, { theme: firstTheme, words = {} }) {
    let theme = firstTheme === "light" ? "light" : "dark";
    let passed = 0;
    const stage = createStudioStage(canvas, {
      theme, frustumSize: frame.visibleHeight, initialCamera: "hero", pixelRatioCap: 2, cameraPresets: { hero: { zoom: 1, ...camera } },
    });
    const parts = Object.fromEntries(Object.keys(accents).map((name) => [name, new THREE.Group()]));
    const labels = [];
    const arrows = [];
    let closeness = 1; // How many times as large as usual the picture is.
    const eased = new Map();
    const turned = new Map();
    const middle = new THREE.Vector3(...(camera?.target ?? [0, 0, 0]));

    const tools = {
      parts,
      words,
      /**
       * Writes a text that belongs to a part. It faces the reader and follows the theme unless it has an `ink` of its own.
       * With `to` a thin line leads from the text to that point.
       */
      label(part, text, { at = [0, 0, 0], to, width = 3, letters = 0.4, height = letters * 1.6, ink = INK } = {}) {
        const inks = typeof ink === "number" ? { dark: ink, light: ink } : ink;
        const { mesh, write } = lettering({ text, width, height, letters, ink: inks[theme] });
        const group = new THREE.Group();
        group.add(mesh);
        parts[part].add(group);
        let current = text, position = at, target, pointer;
        const layPointer = () => pointer?.lay(position, target, {
          width: (Math.min(width, current.length * letters * LETTER_WIDTH) / 2 + letters * 0.3) / closeness, height: letters * 0.75 / closeness,
        }, 1 / closeness);
        const keepSize = () => {
          mesh.scale.setScalar(1 / closeness);
          layPointer();
        };
        const repaint = () => {
          write(current, inks[theme]);
          pointer?.paint(inks[theme]);
        };
        labels.push({ repaint, keepSize });
        const place = (nextPosition, nextTarget = target) => {
          position = nextPosition;
          target = nextTarget;
          mesh.position.set(...position);
          if (target && !pointer) {
            pointer = createPointer(inks[theme]);
            group.add(pointer.group);
          }
          layPointer();
        };
        place(at, to);
        keepSize();
        return {
          mesh,
          write(next) { current = String(next); repaint(); layPointer(); },
          place,
          show(on) { group.visible = Boolean(on); },
        };
      },
      /** Draws an arrow that belongs to a part. `set({ from, to, lift, width })` lays it, and its beads run by themselves, `speed` units a second. */
      arrow(part, { color, beads, speed = 1 }) {
        const { group, set, run } = createArrow({ color, beads });
        parts[part].add(group);
        arrows.push((seconds) => run(seconds, speed));
        return { set };
      },
      /** Shows a whole part or hides it. */
      show(part, on) { parts[part].userData.hiddenBySim = !on; },
      /** Moves a value towards another one, so that the reader sees the change. The first value is there at once. */
      ease(name, to, speed = 5) {
        const from = eased.get(name) ?? to;
        const next = Math.abs(to - from) < ALMOST_THERE ? to : from + (to - from) * (1 - Math.exp(-passed * speed));
        eased.set(name, next);
        return next;
      },
      /**
       * Returns an angle: with `speed` it goes on turning, in turns for each second, with `to` it moves to that angle
       * the short way and stays. One name can do both, one after the other.
       */
      turn(name, { speed = 0, to }) {
        const from = turned.get(name) ?? to ?? 0;
        const rest = to === undefined ? 0 : to - from - FULL_TURN * Math.round((to - from) / FULL_TURN);
        const next = to === undefined ? from + speed * FULL_TURN * passed : from + rest * (1 - Math.exp(-passed * 5));
        turned.set(name, next % FULL_TURN);
        return next;
      },
      /**
       * Moves towards the point `at` until it is in the middle and `factor` times as large. Without a place it moves back.
       * Labels and their lines keep their size, so that they can be read as well as before and hide nothing.
       */
      closer(place) {
        const factor = tools.ease("closer: factor", place ? place.factor ?? 2 : 1);
        const x = tools.ease("closer: x", place ? place.at[0] : middle.x), y = tools.ease("closer: y", place ? place.at[1] : middle.y);
        stage.root.scale.setScalar(factor);
        stage.root.position.set(middle.x - x * factor, middle.y - y * factor, 0);
        if (factor === closeness) return;
        closeness = factor;
        labels.forEach(({ keepSize }) => keepSize());
      },
    };
    const update = draw(tools);
    for (const [name, accent] of Object.entries(accents)) stage.registerPart(name, parts[name], { accent });

    return {
      getRegisteredIds: () => stage.getRegisteredIds(),
      setFocus: (names) => stage.setFocus(names ?? null),
      setCamera: (preset, zoom) => stage.goToCamera(preset, zoom),
      setTheme(next) {
        theme = next === "light" ? "light" : "dark";
        stage.setTheme(theme);
        labels.forEach(({ repaint }) => repaint());
      },
      resize: () => stage.resize(),
      update(seconds, controls = {}) {
        passed = Number.isFinite(seconds) ? Math.min(Math.max(seconds, 0), LONGEST_STEP) : 0;
        update(controls, passed, theme);
        arrows.forEach((run) => run(passed));
        stage.render(passed);
      },
    };
  };
}
