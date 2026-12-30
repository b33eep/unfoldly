# Making a chapter of a tour

A chapter has 2 to 4 scenes. A scene has a title, one picture and usually 4 to 7 sentences. The voice reads them one after the other, and the picture changes with them. The plan says what each scene is about. When you see a better way to show it, take it, as long
as the chapter does the same job for the others.

Read `plan.md` and `shapes.mjs` of the tour first, then the example: the folder `${CLAUDE_SKILL_DIR}/example/tour/height` with the `shapes.mjs` beside it. For the pictures read `${CLAUDE_SKILL_DIR}/references/flat.md`, and of `${CLAUDE_SKILL_DIR}/references/picture.md` the first section and the last. The sections between are only for a scene
in 3D. Then:

1. **Facts.** `${CLAUDE_SKILL_DIR}/references/facts.md` says what a source is. One to three for a chapter are enough. **A figure from the plan is taken as it stands there**, with its source, and so are its days and its order. When your source says something else, keep the plan and say so when you are done.
   **When the plan has a section "Material"**, read `${CLAUDE_SKILL_DIR}/references/own-material.md`: your sources are the files it names for your chapter, and you make no search and open no address.
2. **Text**, all scenes in one go. Read it aloud in your head, then let it be spoken (`listen`), and reword what the voice says wrong.
3. **Pictures.**
4. `check`, look at every sheet, correct, again. Two or three rounds.

```bash
unfoldly listen <tour file> --chapter <id>
unfoldly check <tour file> --chapter <id> --out <folder of the tour>
```

`unfoldly` stands for `node "${CLAUDE_PLUGIN_ROOT}/src/start.js"`, written out each time, never put into a shell variable: that breaks in zsh, and then the command waits for ever. Both take less than a minute, also while other agents work. Both look at your chapter alone, whatever the others are like. A problem is solved at its cause, never silenced with a wrong `source`, `invented` or `names`. `listen` ends with an error also when only differences are left that can stay, in spelling or in how an
amount is written.

## The text

It is **heard**, not read. Somebody listens for twenty minutes, perhaps while doing the dishes, and looks up now and then.

- **Begin where the chapter before ended**, in one sentence, and lead to the question of this one. Not with "In this chapter", and not every time with a question.
- **One thought for each sentence, 8 to 20 words**, 25 at most. Say how one thing leads to the next: "so", "but", "that is why". Sentences that only stand beside each other leave the thinking to the listener.
- **Something concrete before something general.** First the bicycle that gets heavy uphill, then the word gear ratio.
- **Take the time to explain.** The 160 letters and seven steps of a short lesson do not hold here. When something is hard, say it with an example, and then say what follows from it. Leave out what nobody needs, not what makes it understandable.
- **Every technical word is explained in the sentence it first comes in.** When an earlier chapter has done it, remind in half a sentence: a listener can begin here, and the short way leaves chapters out. A short form is explained in every chapter that uses it, and `check` insists on that.
- **The sentence says what is to be seen at that moment**, and the picture is never behind it or ahead of it. A listener who looks up finds at once what the voice speaks of.
- Speak to one curious person. No praise ("fascinating"), no announcement ("let us look at"), no summary at the end of a chapter, no build-up ("but here is the twist"). Its last sentence is a result or opens the next chapter.
- Numbers with something to compare them to, and never more than two in a sentence. Each sentence with one names its `source`. "About" stands before what is not exact, each time.
- Short forms are often spoken wrongly, above all in German. Use the word, or give the sentence a `spoken`.
- A space that does not break stands between a number and its unit ("120\u00a0°C"), not after an ordinal ("im 40. Jahr").

## The chapter file

```js
const LOCKS = "Panama Canal Authority · Design of the locks";

export default {
  scenes: [
    {
      id: "fills",                             // no other scene of this chapter has it
      title: "Water lifts the ship",           // short, it stands in the list. Says what one learns
      scene: "./scenes.mjs#fills",             // the file that draws it, and its name in there
      start: { view: 0 },                      // every control, as the picture begins
      words: { gate: "gate" },                 // every text in the picture, handed to the scene
      parts: { ship: "The ship" },             // what can be pointed out, explained for whoever answers questions
      controls: { view: "0 it waits, 1 …" },   // what can be changed, with the meaning of each value
      pictureSource: LOCKS,                    // only when the picture has numbers that no sentence says with its source
      sentences: [
        { text: "The ship enters.", show: { view: 1 }, focus: ["ship"] },
        { text: "Water runs in by itself.", show: { view: 2 }, source: LOCKS },
      ],
    },
  ],
  sources: [{ title: LOCKS, url: "https://…", note: "What stands there, in the language of the tour" }],   // file: "offer.pdf" in place of url for the reader's own
  abbreviations: {},                           // short forms, each with the words of a sentence that explain it: { N: "north pole" }
  invented: [], names: [],                     // see facts.md
  note: "What this chapter simplifies, and what is invented in it.",
};
```

A sentence can have `show`, `focus`, `source`, `spoken` and `try`. `show` and `focus` stay until another sentence of the scene changes them, and `focus: null` ends it. **Each sentence changes something**: something comes, moves, is marked or is pointed out.

## The pictures

Each scene has a picture of its own. All flat ones of a chapter are in its `scenes.mjs`, each with a name:

```js
import { defineFlatScene } from "unfoldly/flat";
import { ship } from "../shapes.mjs";

export const fills = defineFlatScene({ controls: ["view"], picture: ({ words }) => `<svg viewBox="0 0 640 400">…</svg>` });
```

- **What `shapes.mjs` has is taken from there**, never drawn anew. The colours mean what the plan says.
- **Draw the thing, not a word in a box.** Four cards with text are a slide, and a listener learns nothing from looking at them.
- The plan says when a scene is in 3D. It is a file of its own then, made as `picture.md` says, and named without `#`: `scene: "./gear.mjs"`.

**Trying it out**, at most once in a chapter and mostly never. When it helps stands in `story.md`, "Let them try it". Here any sentence can do it, and the voice waits there until the listener goes on. So it says what to move and asks one question: somebody who only listens has to notice that it is their turn. The next sentence of the scene gives the answer, for everybody who has not tried.
Either a slider, or two to four buttons for a choice or for a process one goes through step by step:

```js
{ text: "Let the water in yourself: when can the gate open?", try: { control: "level", from: 0, to: 5 } }
{ text: "Open one of the gates: which has to be the first?", try: { control: "gate", choices: [{ value: 1, label: "The lower one" }, { value: 2, label: "The upper one" }] } }
```

The picture has to be right at every value.

## Look at every sheet

`check` names the folder of the chapter. `sentences.dark.png` has every sentence, `overview.dark.png`, `overview.light.png` and `overview.phone.png` the end of every scene. Those with `-2`, `-3` continue them. Open all of them: "no problems" says nothing about whether a picture is good. Go through the list at the end of
`picture.md`, for each scene in place of each step. And ask:

- Is it a drawing, where it could be one?
- Is the space filled, or is a small thing lost in a large page?
- Does the picture show the same moment as the sentence: the same day, the same number, the same state?

One "no" means: change it and check again. `check` also asks questions. Answer them honestly, one after the other.

You are done when `check` names no problem, `listen` leaves only differences in how something is written, and you have looked at every sheet after the last change.
