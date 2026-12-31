// A small lesson with a flat picture. Copy its shape, not its picture.
const CANAL = "Panama Canal Authority · Design of the locks";

export default {
  id: "lock",
  language: "en",
  title: "How a ship climbs a hill",
  scene: "./scene.mjs",
  start: { view: 0, level: 0 },
  words: { lower: "lower canal", upper: "upper canal", chamber: "chamber", filling: "Water runs in from above, by itself.", level: "Both sides stand equally high." },
  parts: { ship: "The ship", gates: "The two gates", lower: "The water of the lower canal", chamber: "The water in the chamber between the gates", upper: "The water of the upper canal", pipe: "The pipe that lets water in from above" },
  controls: { view: "0 the ship waits below, 1 it is in the chamber and both gates are shut, 2 water runs in, 3 the chamber is full, 4 the upper gate is open and the ship is through", level: "how full the chamber is, 0 as low as the lower canal, 1 as high as the upper one" },
  steps: [
    [
      { text: "This ship has to go on up there. How does it climb, with water all the way?", focus: ["ship", "upper"] },
    ],
    [
      { text: "It sails between two gates, and the lower one closes behind it.", show: { view: 1 }, focus: ["ship", "gates"] },
      { text: "The space between them is called a chamber.", focus: ["chamber", "gates"] },
    ],
    [
      { text: "Now a pipe opens, and water runs in from the upper canal.", show: { view: 2, level: 0.5 }, focus: ["pipe", "chamber"], source: CANAL },
      { text: "No pump is needed, because water flows down by itself.", source: CANAL },
    ],
    [
      { text: "The ship floats, so it rises with the water.", show: { view: 3, level: 1 }, focus: ["ship", "chamber"], source: CANAL },
      { text: "The upper gate opens, and the ship sails on. That is how it climbs: it floats.", show: { view: 4 }, focus: ["ship", "gates"] },
    ],
  ],
  asides: [
    {
      question: "And on the way down?",
      beats: [
        { text: "Then it goes the other way round. The ship enters above, into a full chamber.", show: { view: 3, level: 1 }, focus: ["ship"] },
        { text: "Water runs out below, and the ship sinks with it.", show: { view: 1, level: 0 }, focus: ["ship", "chamber"], source: CANAL },
      ],
    },
  ],
  sources: [
    { title: CANAL, url: "https://pancanal.com/en/design-of-the-locks/", note: "Water fills and empties the chambers by gravity alone, without pumps" },
  ],
  note: "The gates swing like doors. Where one is open, the picture has a dashed line.",
};
