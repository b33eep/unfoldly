// A short overview with two chapters. Each of the three has a scene of its own.
import lever from "../../../skills/unfoldly/example/en.mjs";

export default {
  ...lever,
  id: "deep",
  scene: new URL("../../../skills/unfoldly/example/scene.mjs", import.meta.url),
  steps: lever.steps.slice(0, 2),
  asides: lever.asides.slice(0, 1),
  deeper: [
    { question: "How does a program find an answer?", step: 2, lesson: "../../../lessons/ontology/en.mjs" },
    { question: "What does the block do?", step: 1, lesson: "./block/en.mjs" },
  ],
};
