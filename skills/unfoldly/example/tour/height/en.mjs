const TRINITY = "Trinity House · Why are lighthouses different colours and heights?";
const NASA = "NASA · Earth Fact Sheet";

export default {
  scenes: [
    {
      id: "curve",
      title: "The sea is in the way",
      scene: "./scenes.mjs#curve",
      start: { view: 0, height: 20 },
      words: { sea: "the sea, seen from far away" },
      parts: { sea: "The curved sea", tower: "The tower", light: "The line of light that just passes over the sea", ship: "The ship" },
      controls: { view: "0 without the light, 1 with it", height: "how high the lamp is, 20 low to 150 high. From about 111 on the ship sees it" },
      sentences: [
        { text: "Before a light can say anything, it has to reach the ship, and the sea itself is in the way.", focus: ["tower", "sea", "ship"] },
        { text: "The earth is round, so between the tower and the ship the water rises like a low hill.", focus: ["sea"], source: TRINITY },
        { text: "Light goes straight on. From a low tower it passes high above the ship, and the crew sees nothing.", show: { view: 1 }, focus: ["light", "ship"] },
        { text: "Make the tower higher yourself: when does its light meet the ship?", focus: ["tower", "light", "ship"], try: { control: "height", from: 20, to: 150 } },
        { text: "Once the lamp can look over the hill of water, its light meets the ship.", show: { height: 130 }, focus: ["tower", "light", "ship"], source: TRINITY },
      ],
    },
    {
      id: "reach",
      title: "Four times as high, twice as far",
      scene: "./scenes.mjs#reach",
      pictureSource: NASA,
      start: { view: 0 },
      words: { low: "5\u00a0metres high", high: "20\u00a0metres high", beach: "beach", cliff: "cliff" },
      parts: { low: "How far a lamp 5 metres above the sea reaches", high: "How far one 20 metres above the sea reaches", beach: "A tall tower on the beach", cliff: "A short tower on a cliff, its lamp as high as that on the beach" },
      controls: { view: "0 the low lamp, 1 the high one as well, 2 in their place a tower on the beach and one on a cliff" },
      sentences: [
        { text: "Five metres above the sea, a lamp reaches about 8\u00a0kilometres before the water hides it.", focus: ["low"], source: NASA },
        { text: "To reach twice as far it has to be four times as high, because the sea falls away faster and faster.", show: { view: 1 }, focus: ["high"], source: NASA },
        { text: "What counts is the height above the sea. So a tower on the beach has to be tall, and one on a cliff can be short.", show: { view: 2 }, focus: ["beach", "cliff"], source: TRINITY },
      ],
    },
  ],
  sources: [
    { title: TRINITY, url: "https://www.trinityhouse.co.uk/about-us/trinity-house-faq/why-are-lighthouses-different-colours-and-heights", note: "The height takes the curvature of the earth into account. Towers on cliffs are often shorter" },
    { title: NASA, url: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html", note: "The mean radius of the earth, 6371\u00a0km. The 8 and 16\u00a0kilometres are our own calculation from it: the root of 2 × 6371\u00a0km × the height, for eyes right at the water" },
  ],
  note: "The sea is drawn far too curved. In truth air bends light a little, so it reaches somewhat further.",
};
