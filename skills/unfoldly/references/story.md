# The story

For a page with one picture. How a tour is told stands in `tour-chapter.md`.

## What holds for every lesson

- **It opens with a concrete question from everyday life, and the end answers that question** in the same words. Which question suits the kind of
  lesson stands in the table of `SKILL.md`.
- **From what the reader knows to what is new.** Each step uses only what came before it.
- **One idea for each step**, and each step follows from the one before. An insight has room for one cause: take the main one, and give the others to
  the prepared questions.
- **Say how one thing leads to the next.** "The data centres take three. So fewer are left for your computer, and those cost more." Short sentences that
  only stand beside each other ("New factories take years.") leave the thinking to the reader.
- **A step is told** in two or three short sentences, counted by their full stops. A sentence has 25 words at most, better 12.
- **At most 160 letters for a step**, spaces included. That is three lines. A longer text takes the room from the picture, so the picture shrinks just where it has most
  to show. The last step also carries the prepared questions: keep it short, two sentences if you can.
- **Every step changes the picture.** The sentence says what the reader sees at that moment.
- **Every abbreviation, symbol and technical word is explained in the sentence it first appears in, or left out.** Readers stop at the
  first code they do not understand. This holds for texts in the picture as well.
- **Name what a colour means** the first time it matters: "The red end is its north pole." People ask about it otherwise.
- **Another purpose tells other things.** What a lesson for an exam, for work or for somebody else needs stands in `SKILL.md`. The picture can stay the same, the sentences and the prepared questions
  cannot.
- **A reader of a certain age gets the same facts**, with another opening and other words. No baby talk and no slang that tries to please: young people notice at once.
- **Speak to one curious person.** Say "you" where it helps. No announcements ("Let us look at …"), no praise ("fascinating"), no rhetorical
  build-up ("But here is the twist"), no summary that repeats.
- **Say what is simplified**, in the `note`, or in the text when it matters for the understanding.
- Say the thing itself before its name: "The stick can now turn on the block. That is a lever."
- Short forms are often spoken wrongly, above all in German ("PC", "KI-Speicher"). Use the word ("Computer"), or give the sentence its `spoken`.
- Between a number and its unit goes a space that does not break ("120\u00a0°C"), or the two end up on different lines. Not after an ordinal ("im 40. Jahr"): the voice would misread it.
- Money is in the currency of the reader's country when the request shows it, otherwise in euros for a German page and in dollars for an English one.
- A comparison helps once. Drop it when the picture shows the thing itself.

## Prepared questions

`asides` hold two or three questions a reader will have at the end: "What if …?", "Why not …?", for an exam the
questions an exam asks. Each has two or three sentences and changes the
picture. Give every control in the `show` of its first sentence: a reader who has asked something before can open it from
any step. A number in the question itself has to be said with its source in one of its sentences. What it changes is gone when the reader goes back. Take one that shows the idea from its other side, best with a control the steps have not used yet, and the "why" the lesson left out: after
"what is inflation?" people ask why prices rise.

## Let them try it, where trying shows more than watching

A sentence can hand one control of the picture to the reader. A slider then stands below the text, and the picture follows. **Most lessons have none, and hardly one has two.** It is there for the understanding, never to
have something to play with. It helps when all of this is true:

- The answer lies in **how one thing depends on another**, and somewhere along the way something happens: a balance tips, two effects trade places, a limit is reached, a little more suddenly does a lot.
- The reader can guess first, and many guess wrong.
- They see the answer in the picture itself, without a number they would have to read off.

Leave it out for a course of events, for the parts of a thing, for on and off (two pictures show that), for "more gives more", and for a value whose effect the picture only claims. When in doubt, leave it out: a sentence with its
picture is quicker.

```js
{ text: "Move the block yourself: where can a small push lift the stone?", try: { control: "block", from: -3, to: 3 } }
```

- **The sentence says what to move and asks one question**, which the trying answers. It is the last one of its step.
- **The next step begins with the answer**, in words and in the picture, for everybody who has not tried. That sentence also has the source of the rule behind it. So trying never stands in the last step, and a prepared question answers by itself instead.
  A short lesson may get one step more for it, so that its end stays short.
- `from` and `to` are the ends of what makes sense. The slider goes from left to right, so what it moves in the picture goes to the right as well, or gets more. The picture begins with one of them or a value in between that the slider can stand at, never with the answer. `step` is only for what comes in whole pieces, such as three gears, and has to lead from one end to the other.
- When the reader goes on, the picture is the one of the lesson again.
- How the scene draws it stands in `picture.md`.

## The lesson file

```js
export default {
  id: "lever", language: "en", title: "Why a stick can lift a stone", scene: "./scene.mjs",
  start: { view: 0, pressed: 0 },            // every control, as the picture begins
  words: { stone: "Stone" },                 // every text in the picture, handed to the scene. "+" and "–" can stay there
  parts: { stone: "The stone" },             // what can be pointed out, explained for whoever answers questions
  controls: { view: "0 stone alone, 1 …" },  // what can be changed, with the meaning of each value, and in which views it shows
  // Short forms and symbols, each with the words that explain it, exactly as a sentence says them:
  // "Red is a north pole (N)." explains the N in the picture.
  abbreviations: { N: "north pole" },
  steps: [[{ text, spoken, show, focus, source }]],
  asides: [{ question, beats: [{ text, show, focus }] }],
  sources: [], invented: [], names: [], note: "",
  pictureSource: "",                         // only when the picture has numbers that no sentence says with its source
  deeper: [{ question, step, lesson }],      // only when it has chapters, see chapters.md
};
```

A sentence (`{ text, … }`) can have:

- `show`: controls that change with this sentence. They stay until another sentence changes them, also into the next step.
- `focus`: parts that are pointed out while it is spoken. The rest steps back. `null` ends it. Without `focus` the last one stays,
  within a step.
- `try`: a control the reader can change, see above. Only for the last sentence of a step.
- `spoken`: how the voice says it, only when the text alone is spoken wrongly.
- `source`: see `facts.md`.
