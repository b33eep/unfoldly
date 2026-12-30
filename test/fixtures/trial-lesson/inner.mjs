// A sentence of it hands the size of the block to the reader.
export default {
  id: "inner",
  language: "en",
  title: "How large a block can be",
  scene: "./scene.mjs",
  start: { size: 1, named: 0 },
  words: { block: "Block" },
  parts: { block: "The block" },
  controls: { size: "how large the block is, 1 to 4", named: "1 shows its name" },
  steps: [
    [
      { text: "This is a small block with a name.", show: { named: 1 } },
      { text: "Make it larger: when does it touch its name?", try: { control: "size", from: 1, to: 4, step: 0.5 } },
    ],
    [{ text: "At four it does.", show: { size: 2, named: 0 } }],
  ],
  asides: [{ question: "And a tiny one?", beats: [{ text: "It never does.", show: { size: 0.5 } }] }],
  sources: [{ title: "A book about blocks", url: "https://example.org/blocks" }],
};
