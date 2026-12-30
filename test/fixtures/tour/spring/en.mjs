export default {
  scenes: [
    {
      id: "glass",
      title: "A glass of water",
      scene: "./scenes.mjs#glass",
      start: { level: 1 },
      sentences: [{ text: "Here it comes out." }, { text: "The glass is full.", show: { level: 3 } }],
    },
  ],
};
