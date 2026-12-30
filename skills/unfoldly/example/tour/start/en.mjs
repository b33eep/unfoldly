export default {
  scenes: [
    {
      id: "coast",
      title: "Which coast is this?",
      scene: "./scenes.mjs#coast",
      start: { view: 0 },
      words: { question: "?" },
      parts: { sea: "The sea", ship: "The ship", light: "The light, and its way to the ship", tower: "The tower on the coast" },
      controls: { view: "0 the ship alone, 1 a light appears, 2 its tower is to be seen as well, 3 the question of the crew" },
      sentences: [
        { text: "A ship sails through the night, and nobody on board can see the coast.", focus: ["ship"] },
        { text: "Then, far away, a light appears.", show: { view: 1 }, focus: ["light"] },
        { text: "It is only a lamp on a tower, and yet the crew now knows exactly which coast this is.", show: { view: 2 }, focus: ["tower", "light"] },
        { text: "How can one light say where you are?", show: { view: 3 }, focus: null },
      ],
    },
  ],
};
