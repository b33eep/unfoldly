# The picture

## What makes a good one

- **One picture for the whole lesson**, in a tour one for each scene. It grows. Nothing jumps to another place, and no two steps look the same.
- **Show the thing itself** where there is one: the motor, the wing, the loaf of bread. Boxes with links are for subjects that are relations.
  For an idea without a body, find the everyday thing it acts on: inflation is coins beside a loaf of bread, not an arrow going up.
- **Cut it open** where what matters is inside.
- **Exaggerate the one thing the step is about** and leave out what the text does not mention.
- **Few things, and large.** About five things at once. What a sentence speaks of is at least a fifth of the picture wide, unless it is a part of something larger. A first picture that is mostly empty is as bad as a last one that is full.
- **When it gets full, something leaves.** Plan that before you draw. What stays: the thing the opening question asks about, and what the next steps build on. What leaves: first what has been
  explained and no later step needs. Then the inside of a thing once it has been told: from there on the thing is one plain body with its name. It goes with the first
  sentence of a step, before the new thing comes, and a few words say what has become of it: "All that is now one block: the adder." What comes back later stands where it stood. Coming closer makes room, too. When something has to go in almost
  every step, the lesson has more than one topic: take steps away.
- **Show a change, not only its end.** When two things go up together, the reader has to see them low first, with a sentence of its own. When the question is why
  something has changed, show the cause as it was before, too, with its source, or say that the earlier value is not known.
- **What runs on beyond the picture fades out** on every side: a beam, a cone, a street. A straight edge looks like a mistake. The fading ends inside the `frame`, or a phone cuts it off.
- **A shadow must not look like a part.** Inside an opened housing, or across a plate behind everything, it does. Switch it off on the meshes, not on the group a block returns: `plate.traverse((thing) => { thing.receiveShadow = false; })`.
- **Round bodies need an edge or rings.** Seen from the side without perspective, a cone is a triangle and a ball a disc.
- **People are drawn as plainly as things.** Big eyes and a smile make a picture book, which puts off everybody over ten. Seen from behind or from the side, a person needs no face.
- **Colour has a meaning, and keeps it.** Two or three colours for what the lesson talks about, grey for the rest.
- **Few words in the picture:** one to three for each label, and each says by itself what it names: "as much memory", not "as much". Whole sentences
  belong into the text below.
- **A thing keeps its name** for as long as it is in the picture, unless anybody would recognise it.
- **An amount in the picture is read as a number.** Five of six fields in orange say "five sixths", whatever the note says. Draw the share or the size a source
  gives, and say it. For "more than half" draw just over half. When there is no source, show the thing without an amount. When the source counts something else
  than the picture shows (bits, not surface), say so in the `note`.
- **Let it move only where movement explains something:** a current that flows, a wheel that turns, a value that changes.

## Flat or in 3D

Decide this before you draw, for the whole lesson, in a tour for each scene: it is one or the other. In a tour flat is the usual case.

| Take | When | Such as |
|---|---|---|
| **3D** | one has to see the thing in space to understand it: it turns, parts lie behind or inside each other, a direction leads towards the reader. Also when somebody shall recognise a real thing by its shape | a motor, a gear, a wing, the sun and the earth, a lever |
| **Flat** | everything that matters lies in one plane, or the subject has no body: something seen cut open from the side, a comparison, a table, a course of events, amounts, a curve, a text, a screen | a lock, layers of skin, two offers, the way of a parcel, interest over the years, how a form is filled in |

When both would do, take the one in which the reader sees more of the thing itself. Flat is quicker to draw, which is no reason to make a slide with words out of a thing one could show. For a flat scene go on with `flat.md`, and come back here for the last section, "Look at every picture". The sections between are for 3D.

## The scene file

A scene in 3D imports `three`, `unfoldly/drawing` (the blocks) and `unfoldly/scene` (what every scene has in common), and exports three things:

| Export | What it is |
|---|---|
| `controls` | a list of the names a lesson can change, such as `["view", "speed"]`. `view` is the usual name for "how far the picture has grown" |
| `frame` | `{ visibleHeight, width, height }` in world units: how much is visible at zoom 1, and the size of what is drawn around the target of the camera. The page zooms so that `width` times `height` always fits, on a phone too. What lies outside is cut off there: `check` names what ends hard at an edge of the page or lies beyond it, in a wide window and on a phone. It looks at one moment of each sentence, so work out yourself where a moving thing gets to. A sentence that is cut off on a phone leaves its picture, such as `step-2.sentence-1.phone.png` |
| `mount` | `defineScene({ frame, camera, parts }, draw)` |

`draw({ parts, words, label, arrow, show, ease, turn, closer })` builds everything once and returns `(controls, seconds, theme) => { … }`, which is called for every
frame and puts the picture into the state the controls ask for. `seconds` is the time since the frame before, which the blocks take in `update`. `theme` is `"dark"` or `"light"`: a transparent surface needs two to three times the opacity in light. Begin with 0.1 to 0.2 in dark, and with half of that for `THREE.DoubleSide`, where the back counts as well.

| Tool | What it does |
|---|---|
| `parts.wheel` | the group of a part. Add everything that belongs to it, also its label. Do not move or turn this group itself, or the label goes along: put what moves into a group of its own inside. The names and their colours for pointing out come from `parts: { wheel: "orange" }`: `orange`, `cobalt`, `ember`, `teal`, `gold` |
| `label("wheel", words.wheel, { at, to, width, letters, ink })` | writes a text with its middle `at` that place. With `to` a thin line leads from it to that point: use it whenever a label cannot stand right beside its thing. `ink` is a colour such as `0xffffff`, for a text that stands on a thing: without it the text follows the theme. It returns `write(text)`, `place(at, to)` (without `to` the line keeps its end; for a name that has a line only sometimes write two) and `show(on)`. When its thing moves or changes its size, call `place` for every frame. A letter is about 0.56 of its height wide, and long texts shrink to `width` |
| `arrow("pull", { color, beads, speed })` | an arrow whose beads run by themselves. `set({ from, to, lift, width })` lays it, for every frame: its tip ends at `to`, `lift` bends it upwards, and with `width: 0` it is gone. Shorter than about 10 times its width it shrinks as a whole, so leave at least 1 unit of room for it. Take it whenever a direction matters: a line without a head does not show one, least of all in a still picture |
| `show("wheel", view >= 2)` | shows or hides a whole part. A single object: `object.visible = …`. Never hide with `opacity: 0` |
| `ease("speed", target, 5)` | moves a value towards the target over about a second, so that the reader sees the change. Every name is used once for each frame |
| `turn("wheel", { speed: 0.3 })`, `turn("wheel", { to: 0 })` | an angle for `rotation`: it goes on turning, in turns for each second, or moves to an angle the short way and stays. Use it for angles instead of `ease` |
| `closer(view === 3 && { at: [x, y], factor: 2 })` | moves towards a place until it is in the middle and twice as large, and back when the condition no longer holds. For a detail that would be too small, and for a picture that starts small and grows a lot. Labels and their lines keep their size, so in a scene that is 3 times as large place them 3 times nearer to their thing (divide the distance by `ease("near", factor)`, which moves along with it). Visible is then only `width / factor` by `height / factor` around `at`. A wide window shows more and hides the mistake, a phone cuts it off. What would be cut at the edge, such as the ground or a neighbour, is hidden or shortened for as long |

The picture has to follow from the controls alone. It can be opened at any step, in any order, and has to show the same state then. What goes on
moving (turning, flowing) may stand at any point of its movement, and every point has to be right, also after an hour.

**A control the reader can move** (`try` in the lesson, see `story.md`) needs a right picture at every value from one end to the other, not only at the ones the sentences use. Calculate what depends on it from the control, by the
rule the topic really has, and give that rule a source. Let it follow the hand: `ease(name, control, 12)`. The thing it moves and the thing that answers the question both have to be in the picture and large, on a phone too, and nothing else moves with it.

**World and camera.** x runs to the right, y up, z towards the reader. The view is parallel, so things do not get smaller with distance. A camera at
`[0, 3, 15]` with target `[0, 0, 0]` looks from the front, slightly from above. Take this one: from the side (`[-2, 3, 15]`) the ground, a shelf and a row of
labels stand askew. To show a thing from its side, turn the thing. Keep everything within `width / 2` and `height / 2` of the target,
in every state, also when it moves. What stands nearer to the reader appears lower, by about 0.2 for each unit of z: names in front of the ground end up below
the edge first, so leave 0.6 free there. Texts face the front: from far aside they get narrow. With a `frame` of 12 by 6.4, letters of 0.4 can
just be read on a phone. Take nothing smaller for a name: shorten the name instead.

**Leave the middle for the thing.** Decide first where the labels go, each at least the height of a letter away from its thing: a column at one side, each with its line, is calmer than labels all around.

**Lines go in front.** An arrow or a `linkArc` between two things crosses whatever lies between them. Lead it around, or place the things so that nothing does.

**Colours.** The background is almost black in the dark theme (`#030407`) and light grey in the light one (`#e2e1e0`). Everything has to be visible on both.
Texts from `label` follow the theme. Pointing a part out tints it and lets it glow, and a large thing is dyed from end to end. So protect large things and
every colour that means something: `lockColor: true` for the blocks that take it, and for a material of your own two marks. `lockColor` keeps its colour,
`glows` keeps its own light (`emissive`). Such a thing then stands out because the rest steps back, and a label or an arrow points to it.

```js
const copper = new THREE.MeshStandardMaterial({ color: 0xb8703a, metalness: 0.4, roughness: 0.4 });
copper.userData.lockColor = copper.userData.glows = true;
```

Use `MeshStandardMaterial` (or the blocks) for everything that is pointed out or changes its colour. **The engine sets the colour and the opacity of these
materials anew for each frame**, from what they were when `draw` ended. So build everything in `draw`, nothing later. Other materials, such as
`MeshBasicMaterial`, it leaves alone: they are not tinted, do not step back, and change through `material.color` and `material.opacity`. So take one of these for a
transparent surface whose opacity depends on the theme. To change a colour of a `MeshStandardMaterial` while the page runs, give it `userData.liveColor = new THREE.Color(…)` and change that one. A `tile`
has `paint(color)` for it, a `linkArc` takes `color` in `set`. A texture
(`map`) multiplies with the colour, so draw it light, or the thing gets too dark. A material that is half transparent from the start (`transparent: true, opacity: 0.3`) stays so.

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

Open `overview.dark.png`, `overview.light.png`, `overview.phone.png` and `sentences.dark.png`, and those that continue them, such as `sentences.dark-2.png`, then the single pictures with small labels, and answer each question with yes:

1. Would somebody recognise the thing without the text?
2. Is everything inside the picture, nothing cut off at an edge, and does it fill the space, also in the first step?
3. Can every label be read, and does it stand beside its thing: not on it, not across a line, not over another label?
4. Does each thing stand on something or hang from something, unless it flies? Does no wire, pipe or line end in the air?
5. Do you see at once what is new since the step before?
6. Does the picture show what the sentences of this step say, and nothing they contradict? When a sentence names a thing, is it that
   thing you see, and not a similar one that stood for something else before? A number has to fit the state it stands beside.
7. Is it as clear in light as in dark? Pale things disappear in the light one.
8. Do two things of the same colour touch, so that they look like one?
9. Is the picture about the same size in every step?
10. Do the prepared questions (`aside-1`, …) show what they say?
11. Does each thing come with the sentence that speaks of it, not before and not after? Go through the arrows one by one: each belongs to one sentence. A test shows its beginning first, and its result with the sentence that
    tells it. Is it bright while it is spoken of?
12. Is what the sentence speaks of large enough to be seen at once?
13. Is every thing named, or known to everybody? Does each name make sense to somebody who has not read the text?
14. Do ground, shelves and rows of labels lie level?
15. On the phone: is everything there, also at the left and right edge, and can every name be read?

16. Something the reader can try: is the picture right wherever they can set it (`….try-1.dark.png` and those after it, from one end to the other, among the sentences), and does it answer the question somewhere on the way?

A picture that stands still cannot show whether a movement is right. Work out directions on paper: which way does it turn, where does the current
flow, which pole pulls which? One "no" means: change the scene and check again.
