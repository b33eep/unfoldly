export default {
  id: "flat",
  language: "en",
  title: "How water rises in a canal",
  scene: "./scene.mjs",
  start: { view: 0, level: 2 },
  words: { canal: "Canal", when: "When", height: "Height", before: "Before", after: "After" },
  parts: { water: "The water", table: "The heights", first: "The first height" },
  controls: { view: "0 water, 1 with names and the first height, 2 with both heights", level: "how high the water stands, 0 to 6" },
  steps: [
    [{ text: "Water stands low in a canal.", focus: ["water"] }, { text: "It is 1 m deep.", show: { view: 1 }, focus: ["table"], source: "A book about canals" }],
    [{ text: "Then it rises to 3 m.", show: { view: 2, level: 6 }, focus: null, source: "A book about canals" }],
  ],
  sources: [{ title: "A book about canals", url: "https://example.org/canals" }],
};
