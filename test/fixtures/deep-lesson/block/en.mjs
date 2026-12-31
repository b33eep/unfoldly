export default {
  id: "block",
  language: "en",
  title: "What the block does",
  scene: "./scene.mjs",
  start: { near: 0 },
  words: { block: "Turning point" },
  parts: { block: "The block" },
  controls: { near: "1 shows the block from close by" },
  steps: [
    [{ text: "This is the block." }],
    [{ text: "The stick turns on it.", show: { near: 1 }, source: "A book about blocks" }],
  ],
  asides: [{ question: "Is it heavy?", beats: [{ text: "No.", show: { near: 0 } }] }],
  sources: [{ title: "A book about blocks", url: "https://example.org/blocks" }],
};
