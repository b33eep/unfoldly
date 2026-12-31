export default {
  scenes: [
    {
      id: "glass",
      title: "A glass of water",
      scene: "./scenes.mjs#glass",
      start: { level: 1 },
      controls: { level: "how full the glass is, 1 to 3" },
      sentences: [{ text: "Here it comes out." }, { text: "The glass is full.", show: { level: 3 } }],
    },
  ],
};
