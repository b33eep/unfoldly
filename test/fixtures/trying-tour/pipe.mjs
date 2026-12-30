export default {
  scenes: [
    {
      id: "width",
      title: "How wide it has to be",
      scene: "./scenes.mjs#width",
      start: { width: 1, named: 0 },
      parts: { water: "The water" },
      controls: { width: "how wide the pipe is, 1 to 4", named: "1 shows its name" },
      sentences: [
        { text: "This is a pipe.", show: { named: 1 }, focus: ["water"] },
        { text: "How wide does it have to be?", try: { control: "width", from: 1, to: 4, step: 1 } },
        { text: "Three is wide enough for all of this water.", show: { width: 3 } },
      ],
    },
    {
      id: "valve",
      title: "Two ways out",
      scene: "./scenes.mjs#valve",
      start: { way: 0 },
      controls: { way: "0 closed, 1 left, 2 right" },
      sentences: [
        { text: "Which way does it go?", try: { control: "way", choices: [{ value: 1, label: "Left" }, { value: 2, label: "Right" }] } },
        { text: "It goes right.", show: { way: 2 } },
      ],
    },
  ],
};
