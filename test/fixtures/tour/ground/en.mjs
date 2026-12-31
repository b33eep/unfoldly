export default {
  scenes: [
    {
      id: "stone",
      title: "Between the stones",
      scene: "../../deep-lesson/block/scene.mjs",
      start: { near: 0 },
      controls: { near: "1 shows the stone from close by" },
      words: { block: "Stone" },
      sentences: [{ text: "Here is a stone." }, { text: "Water flows around it.", show: { near: 1 } }],
    },
    {
      id: "clay",
      title: "Where it stops",
      scene: "./scenes.mjs#clay",
      sentences: [{ text: "Clay holds it back." }],
    },
  ],
  sources: [{ title: "A book about stones", url: "https://example.org/stones", note: "Read in 2026" }],
  note: "The stone is drawn much too large.",
};
