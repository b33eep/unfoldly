# The picture

## What makes a good one

- **One picture for the whole lesson.** It grows. Nothing jumps to another place, and no two steps look the same.
- **Show the thing itself** where there is one: the motor, the wing, the loaf of bread. Boxes with links are for subjects that are relations.
  For an idea without a body, find the everyday thing it acts on: inflation is coins beside a loaf of bread, not an arrow going up.
- **Cut it open** where what matters is inside.
- **Exaggerate the one thing the step is about** and leave out what the text does not mention.
- **Colour has a meaning, and keeps it.** Two or three colours for what the lesson talks about, grey for the rest.
- **Few words in the picture:** one to three for each label. Whole sentences belong into the text below.
- **Let it move only where movement explains something:** a current that flows, a wheel that turns, a value that changes.

## The scene file

A scene imports `three`, `unfoldly/drawing` (the blocks) and `unfoldly/scene` (what every scene has in common), and exports three things:

| Export | What it is |
|---|---|
| `controls` | a list of the names a lesson can change, such as `["view", "speed"]`. `view` is the usual name for "how far the picture has grown" |
| `frame` | `{ visibleHeight, width, height }` in world units: how much is visible at zoom 1, and the size of what is drawn around the target of the camera. The page zooms so that `width` times `height` always fits, on a phone too |
| `mount` | `defineScene({ frame, camera, parts }, draw)` |

`draw({ parts, words, label, show, ease, turn, closer })` builds everything once and returns `(controls, seconds, theme) => { … }`, which is called for every
frame and puts the picture into the state the controls ask for:

| Tool | What it does |
|---|---|
| `parts.wheel` | the group of a part. Add everything that belongs to it, also its label. Do not move or turn this group itself, or the label goes along: put what moves into a group of its own inside. The names and their colours for pointing out come from `parts: { wheel: "orange" }`: `orange`, `cobalt`, `ember`, `teal`, `gold` |
| `label("wheel", words.wheel, { at, to, width, letters, ink })` | writes a text with its middle `at` that place. With `to` a thin line leads from it to that point: use it whenever a label cannot stand right beside its thing. It returns `write(text)`, `place(at, to)` (without `to` the line keeps its end) and `show(on)`. A letter is about 0.56 of its height wide, and long texts shrink to `width` |
| `show("wheel", view >= 2)` | shows or hides a whole part. A single object: `object.visible = …`. Never hide with `opacity: 0` |
| `ease("speed", target, 5)` | moves a value towards the target over about a second, so that the reader sees the change. Every name is used once for each frame |
| `turn("wheel", { speed: 0.3 })`, `turn("wheel", { to: 0 })` | an angle for `rotation`: it goes on turning, in turns for each second, or moves to an angle the short way and stays. Use it for angles instead of `ease` |
| `closer(view === 3 && { at: [x, y], factor: 2 })` | moves towards a place until it is in the middle and twice as large, and back when the condition no longer holds. For a detail that would be too small, and for a picture that starts small and grows a lot |

The picture has to follow from the controls alone. It can be opened at any step, in any order, and has to show the same state then. What goes on
moving (turning, flowing) may stand at any point of its movement, and every point has to be right, also after an hour.

**World and camera.** x runs to the right, y up, z towards the reader. The view is parallel, so things do not get smaller with distance. A camera at
`[-2, 3, 15]` with target `[0, 0, 0]` looks from the front, slightly from above. Keep everything within `width / 2` and `height / 2` of the target,
in every state, also when it moves. Texts face the front: from far aside they get narrow. With a `frame` of 12 by 6.4, letters of 0.4 can be read.

**Leave the middle for the thing.** Decide first where the labels go: a column at one side, each with its line, is calmer than labels all around.

**Colours.** The background is almost black in the dark theme (`#030407`) and light grey in the light one (`#e2e1e0`). Everything has to be visible on both.
Texts from `label` follow the theme. Pointing a part out tints it and lets it glow. A colour that means something is protected from that: `lockColor: true`
for the blocks that take it, and for a material of your own two marks. `lockColor` keeps its colour, `glows` keeps its own light (`emissive`):

```js
const copper = new THREE.MeshStandardMaterial({ color: 0xb8703a, metalness: 0.4, roughness: 0.4 });
copper.userData.lockColor = copper.userData.glows = true;
```

Use `MeshStandardMaterial` (or the blocks) for everything that is pointed out or changes its colour. **The engine sets the colour and the opacity of these
materials anew for each frame**, from what they were when `draw` ended. So build everything in `draw`, nothing later. Other materials, such as
`MeshBasicMaterial`, it leaves alone: they are not tinted, do not step back, and change through `material.color`. To change a colour of a `MeshStandardMaterial` while the page runs, give it `userData.liveColor = new THREE.Color(…)` and change that one. A `tile`
has `paint(color)` for it, a `linkArc` takes `color` in `set`. A material that is half transparent from the start (`transparent: true, opacity: 0.3`) stays so.

## The blocks of `unfoldly/drawing`

The four most common ones:

```js
boxPlate({ w, h, d, tone: "clayLight" | "clayMid" | "clayDark" | "graphite", tintHex: 0xb9743a, lockColor: true, bevel })  // a group
createSurfaceMaterial("clayDark", { tintHex, lockColor, finish: "woodGrain" | "brushed" | "felt" | …, roughness, metalness })  // a material
tile({ text, width, height, depth, color, ink, letters })  // { group, write(text, ink), paint(color) }
linkArc({ color, beads })  // { group, set({ from, to, lift, width, color }), update(seconds, speed) }: call both for every frame
```

The options of the others, with their defaults, are in `vendor/visualize/src/engines/spatial/<file>.ts` of the plugin. **Read them there before you use a
block.** For everyday things (bread, coins, a battery, a magnet, a house) there is no block. Three.js has what it takes: `LatheGeometry` for round bodies,
`ExtrudeGeometry` for an outline with depth, `TubeGeometry` for wires, `CylinderGeometry`, and `InstancedMesh` for many equal things. Two or three
characteristic features are enough to recognise a thing. Spend your effort here: this is what the reader remembers.

| To show | Block | File |
|---|---|---|
| Named blocks, texts, links with beads that run | `tile`, `lettering`, `linkArc` | `links` |
| Plates, housings, blocks | `boxPlate` | `mechanics` |
| Shafts, tubes, springs, gears | `shaft`, `pipe`, `spring`, `gear` | `mechanics` |
| Rods, frames, screws, fins, wheels | `strut`, `strutBatch`, `fastenerRing`, `finArray`, `forgedWheel` | `hardware` |
| Cylinders cut open, blade wheels | `cutawayCylinder`, `bladeRing` | `rotors` |
| Bodies with curves (aircraft, ships, animals), wings, round bodies cut open | `loftedShell`, `airfoilWing`, `cutRevolve` | `shells` |
| Glass and what is in it | `glassVessel`, `liquidVolume` | `vessels` |
| Gas under pressure, pistons, spray | `gasVolume`, `pistonPlunger`, `mistCone` | `gas`, `piston`, `mist` |
| Air, jets, flames, streams | `airVolume`, `jetPlume`, `combustorRing`, `flowRibbon` | `air`, `plume`, `combustor`, `ribbons` |
| Electric current: wires, charges that move, the inside of a wire | `wirePath`, `chargeFlow`, `conductor` | `currents` |
| Waves and the medium they run through, a curve that is being drawn | `waveSource`, `medium`, `liveCurve` | `waves` |
| The earth, places, routes | `globe`, `route`, `toward`, `along`, `groundKm` | `globe` |
| Organs, blood cells | `buildTissue`, `ellipsoidField`, `tubeField`, `blendFields`, `cellStream` | `tissue`, `cells` |
| Strings, curved rims, cloth | `tunedStrings`, `curvedRim`, `cloth` | `instruments`, `cloth` |
| Light near a black hole | `blackHole`, `lightPath`, `lightBeam` | `lensing` |
| Surfaces: wood, brushed metal, rubber, tinted | `createSurfaceMaterial` | `surfaces` |

Some blocks return a group, others an object with a `group` or `mesh` and an `update`. The file says which. `chargeFlow` also runs along an open
wire when both ends are hidden in something.

## Look at every picture

Open `overview.dark.png` and `overview.light.png`, then the single pictures with small labels, and answer each question with yes:

1. Would somebody recognise the thing without the text?
2. Is everything inside the picture, nothing cut off at an edge, and does it fill the space?
3. Can every label be read, and does it stand beside its thing: not on it, not across a line, not over another label?
4. Does each thing stand on something or hang from something, unless it flies? Does no wire, pipe or line end in the air?
5. Do you see at once what is new since the step before?
6. Does the picture show what the sentences of this step say, and nothing they contradict?
7. Is it as clear in light as in dark? Pale things disappear in the light one.
8. Do two things of the same colour touch, so that they look like one?
9. Is the picture about the same size in every step?
10. Do the prepared questions (`aside-1`, …) show what they say?

A picture that stands still cannot show whether a movement is right. Work out directions on paper: which way does it turn, where does the current
flow, which pole pulls which? One "no" means: change the scene and check again.
