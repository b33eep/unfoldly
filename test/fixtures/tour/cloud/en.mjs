export default {
  scenes: [
    {
      id: "drops",
      title: "A cloud over a hill",
      scene: "./scenes.mjs#drops",
      sentences: [
        { text: "It rains.", focus: ["cloud"] },
        { text: "Drops fall on a hill.", show: { view: 1 }, focus: ["hill"] },
        { text: "Most of them stay there." },
      ],
    },
    {
      id: "ways",
      title: "Three ways for a drop",
      scene: "./scenes.mjs#ways",
      words: { away: "It runs away" },
      sentences: [{ text: "One drop runs away.", show: { view: 1 } }, { text: "One goes down.", show: { view: 2 } }],
    },
  ],
  sources: [{ title: "A book about rain", url: "https://example.org/rain" }],
};
