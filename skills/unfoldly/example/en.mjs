// A small lesson that is complete. Copy its shape, not its picture.
export default {
  id: "lever",
  language: "en",
  title: "Why a stick can lift a stone",
  scene: "./scene.mjs",
  start: { view: 0, pressed: 0 },
  words: { stone: "Stone", stick: "Stick", block: "Block", far: "long way down", near: "short way up" },
  parts: { ground: "The ground", stone: "The stone", stick: "The stick", block: "The block the stick turns on", ways: "How far each end moves" },
  controls: { view: "0 stone alone, 1 with stick and block, 2 block moved close to the stone, 3 the same without names, 4 how far each end moves", pressed: "1 means the stick is pushed down" },
  steps: [
    [
      { text: "How can you move a stone that is far too heavy to lift?", focus: ["stone"] },
      { text: "Your arms alone are not strong enough.", focus: null },
    ],
    [
      { text: "Push a stick under the stone, and lay a small block beneath the stick.", show: { view: 1 }, focus: ["stick", "block"] },
      { text: "The stick can now turn on the block. That is a lever." },
    ],
    [
      { text: "Move the block close to the stone.", show: { view: 2 }, focus: ["block"] },
      { text: "Your side of the stick is now much longer than the side of the stone.", focus: ["stick"] },
    ],
    [
      { text: "Push down, and the stone rises.", show: { view: 3, pressed: 1 }, focus: ["stick", "stone"], source: "OpenStax · College Physics, Simple Machines" },
      { text: "You need far less force than with your arms alone." },
    ],
    [
      { text: "Your hand goes a long way, and the stone a short one.", show: { view: 4 }, focus: ["ways"] },
      { text: "So a small force moves a stone that is far too heavy to lift." },
    ],
  ],
  asides: [
    {
      question: "What if the block is in the middle?",
      beats: [
        { text: "Then both sides are equally long, and the stick makes nothing easier.", show: { view: 1, pressed: 0 }, focus: ["block"] },
        { text: "You would have to push as hard as the stone is heavy." },
      ],
    },
    {
      question: "Do I get something for nothing?",
      beats: [
        { text: "No. Look at the two ways while you push.", show: { view: 4, pressed: 0 }, focus: ["ways"] },
        { text: "You need less force, but over a longer way. The work stays the same.", show: { pressed: 1 }, source: "OpenStax · College Physics, Simple Machines" },
      ],
    },
  ],
  sources: [
    { title: "OpenStax · College Physics, Simple Machines", url: "https://openstax.org/books/college-physics-2e/pages/9-5-simple-machines", note: "How a lever trades distance for force" },
  ],
  note: "The weight of the stick is left out.",
};
