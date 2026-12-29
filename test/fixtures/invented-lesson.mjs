import english from "../../lessons/ontology/en.mjs";

const { scene, words, start } = english;

export default {
  id: "invented",
  language: "qaa",
  title: "Zup",
  scene: new URL(scene, new URL("../../lessons/ontology/", import.meta.url)),
  words: { ...words, machine: "Enihcam" },
  parts: {},
  controls: {},
  start,
  steps: [[{ text: "Zup 7 lok.", show: { view: 1 } }]],
  asides: [],
  sources: [],
  note: "",
};
