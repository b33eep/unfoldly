# The story

## What holds for every lesson

- **It opens with a concrete question from everyday life, and the end answers that question** in the same words. Which question suits the kind of
  lesson stands in the table of `SKILL.md`.
- **From what the reader knows to what is new.** Each step uses only what came before it.
- **One idea for each step**, in two or three short sentences, counted by their full stops. A sentence has 25 words at most, better 12.
- **At most 160 letters for a step.** That is three lines. A longer text takes the room from the picture, so the picture shrinks just where it has most
  to show. The last step also carries the prepared questions: keep it the shortest.
- **Every step changes the picture.** The sentence says what the reader sees at that moment.
- **Every abbreviation, symbol and technical word is explained in the sentence it first appears in, or left out.** Readers stop at the
  first code they do not understand. This holds for texts in the picture as well.
- **Name what a colour means** the first time it matters: "The red end is its north pole." People ask about it otherwise.
- **Speak to one curious person.** Say "you" where it helps. No announcements ("Let us look at …"), no praise ("fascinating"), no rhetorical
  build-up ("But here is the twist"), no summary that repeats.
- **Say what is simplified**, in the `note`, or in the text when it matters for the understanding.
- Say the thing itself before its name: "The stick can now turn on the block. That is a lever."
- A comparison helps once. Drop it when the picture shows the thing itself.

## Prepared questions

`asides` hold two or three questions a reader will have at the end: "What if …?", "Why not …?". Each has two or three sentences and changes the
picture. Take one that shows the idea from its other side, best with a control the steps have not used yet, and the "why" the lesson left out: after
"what is inflation?" people ask why prices rise.

## The lesson file

```js
export default {
  id: "lever", language: "en", title: "Why a stick can lift a stone", scene: "./scene.mjs",
  start: { view: 0, pressed: 0 },            // every control, as the picture begins
  words: { stone: "Stone" },                 // every text in the picture, handed to the scene. "+" and "–" can stay there
  parts: { stone: "The stone" },             // what can be pointed out, explained for whoever answers questions
  controls: { view: "0 stone alone, 1 …" },  // what can be changed, with the meaning of each value
  // Short forms and symbols, each with the words that explain it, exactly as a sentence says them:
  // "Red is a north pole (N)." explains the N in the picture.
  abbreviations: { N: "north pole" },
  steps: [[{ text, spoken, show, focus, source }]],
  asides: [{ question, beats: [{ text, show, focus }] }],
  sources: [], invented: [], names: [], note: "",
};
```

A sentence (`{ text, … }`) can have:

- `show`: controls that change with this sentence. They stay until another sentence changes them, also into the next step.
- `focus`: parts that are pointed out while it is spoken. The rest steps back. `null` ends it. Without `focus` the last one stays,
  within a step.
- `spoken`: how the voice says it, only when the text alone is spoken wrongly.
- `source`: see `facts.md`.
