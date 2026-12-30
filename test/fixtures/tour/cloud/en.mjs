export default {
  scenes: [
    {
      id: "drops",
      title: "A cloud over a hill",
      scene: "./scenes.mjs#drops",
      start: { view: 0 },
      parts: { cloud: "The cloud", hill: "The hill under it" },
      controls: { view: "1 lets it rain" },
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
      start: { view: 0 },
      controls: { view: "how many ways are listed: 0 one, 1 two, 2 three" },
      words: { away: "It runs away" },
      sentences: [{ text: "One drop runs away.", show: { view: 1 } }, { text: "One goes down.", show: { view: 2 } }],
    },
  ],
  sources: [{ title: "A book about rain", url: "https://example.org/rain" }],
};
