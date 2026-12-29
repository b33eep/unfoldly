---
name: unfoldly
description: Turns any topic into a calm page that explains it in one growing picture, sentence by sentence, with a voice and a place to ask. Use when the user types /unfoldly, or asks to have something explained, shown or taught as a page, a lesson, a picture or a visual introduction ("explain how a heat pump works as a page", "make me a lesson about inflation", "erkläre mir das mit Bildern", "mach mir eine Einführung zu …", "ich verstehe nicht, warum …, zeig es mir"). Not for slides, documents or videos.
argument-hint: <topic, and if you like: for whom, how deep, in which language>
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/src/start.js" *)
---

# unfoldly: a topic explained in one growing picture

The request: $ARGUMENTS

You research the topic, write a short lesson, draw one picture that grows with it, check both, open the page, and then
answer what the reader asks there. The reader sees only the page. They want to understand something, not to watch you work.

**The command.** `unfoldly` in these instructions stands for:

```bash
node "${CLAUDE_PLUGIN_ROOT}/src/start.js"
```

Write it out in every command. A shell variable for it breaks in zsh. The first run installs what is missing. If it says that it needs a
newer Node, look for one on this machine (`fnm list`, `volta list`, Homebrew) and use its full path. If there is none, tell the reader what to
install and stop.

**The files.** Work in `~/unfoldly/<name>/`, with a short English name for the topic. It holds `scene.mjs`, one lesson file named
after its language such as `en.mjs`, and what the commands write. Say at the end where it is. Never write into the plugin's folder.

## 1. Understand the request

Take the kind from the request. Do not ask for it.

Every kind opens with a question from everyday life, and the end answers it. The kind says which question.

| Kind | The request sounds like | Steps | Its opening question |
|---|---|---|---|
| Clearing up | "isn't it that …?", "but then … should …": the reader claims something that is not so | 2 to 3 | an everyday case in which that would lead to something nobody sees: "If the summer came from being closer to the sun, why is it winter in Australia then?" |
| Insight | "What is …?", "why is …?", "why doesn't …?", "I don't get why …", a moment of curiosity | 3 | something everybody has noticed and that asks for the topic: "Why do ten dollars buy half as much bread as in 2000?", not "What is inflation?". The last sentence gives it its name |
| Introduction | a bare topic, "introduce me to …", "how does … work?". **Take this when nothing points elsewhere** | 4 to 5 | what somebody asks who sees the thing at work: "Only current comes out of the battery, so why does the fan turn?" |
| Lesson | "teach me …", "how exactly does … work?" | 6 to 7 | a task from everyday life the reader cannot solve yet, and can at the end |
| Deep dive | "in depth", "in detail", a reader who knows the field | 8 to 10 | something everyday that somebody who knows the basics still cannot explain. The second sentence says what the lesson takes for granted |

- **The steps answer what was asked**, and the opening question leads there. Who asks how a supersonic aircraft works wants to know how it flies faster
  than sound. "Why does it bang only after it has passed?" is a good opening when the way to its answer explains the flying, and a wrong one when the
  lesson ends up explaining the bang. Never leave the heart of the request to a prepared question.
- **Language:** the one the reader writes in, with their spelling (a Swiss reader writes "ss" where a German one writes "ß"; when nothing shows it, write "ß"). The folder `${CLAUDE_PLUGIN_ROOT}/languages` lists the ones with a voice. If theirs is
  missing, make the lesson in English and say so.
- **For whom:** when the request names a reader ("for a 15-year-old", "for my grandmother"), begin with a situation from their life, use the words they use themselves, and
  explain what they have not met yet. Never name their age or their kind on the page. When nobody is named, write for a curious adult who does not know the field.
- **One question at most**, and only when two readings of the request would give two different lessons ("Mercury": the planet or
  the metal?). When the request is clear, ask nothing and begin.
- Tell the reader in one sentence what you are making.

## 2. Find the facts

Read `${CLAUDE_SKILL_DIR}/references/facts.md`. Research before you write. Every number and every claim somebody could doubt comes
from a primary source you have opened yourself.

## 3. Write the story, then draw it

Read `${CLAUDE_SKILL_DIR}/references/story.md` and `${CLAUDE_SKILL_DIR}/references/picture.md`, then the example in
`${CLAUDE_SKILL_DIR}/example`: a scene and its lesson, complete and small.

1. Decide what the **one picture** shows and what each step adds to it. Write that down as a list before any code, one line for each step: its one idea,
   and what is new to see. If a step adds nothing to see, it is not a step. If its idea needs an "and", it is two: leave one out, or give it to a
   prepared question.
2. Write the lesson file, and let it be spoken at once (`listen`, see below). That needs no picture, and rewording is cheap now.
3. Draw the scene. Begin with everything in place at the last step, then hide what comes later.

## 4. Check until nothing is left

```bash
unfoldly check ~/unfoldly/<name>/<language>.mjs --out ~/unfoldly/<name>
```

- **Problems** have to go. Fix the cause in the lesson or the scene. Do not silence one with a wrong `source`, `invented` or `names`.
- **Questions** are yours to answer, honestly, one after the other. When the answer is not a clear yes, change the lesson. The ones you have
  answered come again in every round.
- **Look at the pictures** on the four sheets it writes, with the list at the end of `picture.md`. "No problems" says nothing about them: in the first round
  it is the usual result, and the pictures still have five faults. Expect two or three rounds.
  `overview.dark.png`, `overview.light.png` and `overview.phone.png` show how each step ends, `sentences.dark.png` every sentence while it is being spoken, with the parts that
  are pointed out. Things that come a sentence too early or too late are to be seen only there.

Let the lesson be spoken when its text is written, and again whenever it has changed:

```bash
unfoldly listen ~/unfoldly/<name>/<language>.mjs
```

It speaks every sentence, turns it back into text, and names those that come back different. Reword them until only
differences are left that can stay. A sentence with an unusual notation (a formula, a fraction, a product code) gets its own wording for the voice in `spoken`. Sometimes it is
the hearing that errs, not the voice: a difference in spelling, or in how an amount is written ("\$10" for "ten dollars"), can stay, and the command then still ends with an error. The first run
downloads the voice, about 200 MB, once.
After the last change to the text, run `check` once more: it reads the text as well.

## 5. Open the page and answer

```bash
unfoldly build ~/unfoldly/<name>/<language>.mjs --out ~/unfoldly/<name>
unfoldly open ~/unfoldly/<name>/<id>.<language>.html
```

`open` runs for as long as the page is open, so start it in the background. Then read `${CLAUDE_SKILL_DIR}/references/answering.md` and wait
for questions the way it says. Tell the reader in two or three sentences that the page is open, that they can ask there by typing or
speaking, and that the file also works later without you.
