---
name: unfoldly
description: Turns any topic into a calm page that explains it with pictures and a voice, sentence by sentence, and a place to ask. A question becomes one growing picture, a large topic in detail a guided tour. Also from a document or a folder of the reader's own. Use when the user types /unfoldly, or asks to have something explained, shown or taught as a page, a lesson, a picture or a visual introduction ("explain how a heat pump works as a page", "make me a lesson about inflation", "erkläre mir das mit Bildern", "mach mir eine Einführung zu …", "ich verstehe nicht, warum …, zeig es mir", "explain this contract to me as a page"). Not for slides, documents or videos.
argument-hint: <topic, or a document or folder, and if you like: for whom and what for, how deep, in which language>
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/src/start.js" *)
---

# unfoldly: a topic explained in pictures

The request: $ARGUMENTS

You research the topic, write a short lesson, draw one picture that grows with it, check both, open the page, and then
answer what the reader asks there. A large topic in detail becomes a **tour** instead: chapters with pictures of their own, through which the voice leads by itself. The reader sees only the page. They want to understand something, not to watch you work.

**The command.** `unfoldly` in these instructions stands for:

```bash
node "${CLAUDE_PLUGIN_ROOT}/src/start.js"
```

Write it out in every command. A shell variable for it breaks in zsh. The first run installs what is missing. If it says that it needs a
newer Node, look for one on this machine (`fnm list`, `volta list`, Homebrew) and use its full path. If there is none, tell the reader what to
install and stop.

**The files.** Work in `~/unfoldly/<name>/`, with a short English name for the topic. It holds `scene.mjs`, one lesson file named
after its language such as `en.mjs`, a folder for each chapter if there are any, and what the commands write. The files of a tour stand in `tour.md`. Say at the end where it is. Never write into the plugin's folder.

## 1. Understand the request

Take the kind from the request. It decides how long the lesson is and how it opens: with a question from everyday life, which the end answers.
Words about depth decide before all others: "How does a zip work, in detail?" is a lesson, "How does a computer work, in detail?" is a tour, because that topic is large (see below), and "briefly" or
"just the idea" makes an insight of any topic. An exam or work needs more than "how does … work?" sounds like: when the request has no word about depth, take a
lesson.

**The request names a document or a folder of the reader's own**, or has one attached or pasted in ("explain this contract to me"): read `${CLAUDE_SKILL_DIR}/references/own-material.md` now. The page is made from it, and only then may what is private in it be on the page. Everything below holds as well.

**A wish for a chapter of a page that is there already** ("add a chapter about the block to my lever lesson") makes no new page: go straight to `${CLAUDE_SKILL_DIR}/references/chapters.md`, or for a tour to the end of `${CLAUDE_SKILL_DIR}/references/tour.md`.

| Kind | The request sounds like | Steps | Its opening question |
|---|---|---|---|
| Clearing up | "isn't it that …?", "but then … should …": the reader claims something that is not so | 2 to 3 | an everyday case in which that would lead to something nobody sees: "If the summer came from being closer to the sun, why is it winter in Australia then?" |
| Insight | "What is …?", "why is …?", "why doesn't …?", "I don't get why …", a moment of curiosity | 3 | something everybody has noticed and that asks for the topic: "Why do ten dollars buy half as much bread as in 2000?", not "What is inflation?". The last sentence gives it its name |
| Introduction | a bare topic, "introduce me to …", "how does … work?". **Take this when nothing points elsewhere**, but for a bare topic or "how does … work?" about something large ask first (see below) | 4 to 5 | what somebody asks who sees the thing at work: "Only current comes out of the battery, so why does the fan turn?" |
| Lesson | "teach me …", "how exactly does … work?", "… in detail", "… in depth", about a topic that is not large | 6 to 7 | a task from everyday life the reader cannot solve yet, and can at the end |
| Tour | the same words about a large topic | none: usually 8 to 12 chapters with 2 to 4 scenes each | the one of an introduction. The last chapter answers it |

- **The steps answer what was asked**, and the opening question leads there. Who asks how a supersonic aircraft works wants to know how it flies faster
  than sound. "Why does it bang only after it has passed?" is a good opening when the way to its answer explains the flying, and a wrong one when the
  lesson ends up explaining the bang. Never leave the heart of the request to a prepared question.
- **Seven steps are the limit**, also for "in detail". More steps bring more topics and not more depth, and the picture is full halfway. A large topic in detail is a **tour**, which has other rules.
  Go beyond seven only when the picture
  gets no fuller, as on a way with many stations of the same kind. Follow the main line of the topic
  exactly, from its beginning to its end, and leave out what lies beside it. The prepared questions can take some of that, and the reader can ask on the page.
- **Language:** the one the reader writes in, with their spelling (a Swiss reader writes "ss" where a German one writes "ß"; when nothing shows it, write "ß"). The folder `${CLAUDE_PLUGIN_ROOT}/languages` lists the ones with a voice. If theirs is
  missing, make the lesson in English and say so.

### Who it is for, and what for

The purpose changes a lesson more than anything else. Take purpose and person from the request and from what you already know in this session.

| What for | What it changes |
|---|---|
| Curiosity. **Take this when nothing says otherwise**, but for a large topic ask first (see below) | a situation from everyday life, as few technical terms as possible |
| School, an exam | the terms one has to know there, each explained first and then used by its proper name. As deep as that level goes, and no simplification an examiner would call wrong. The prepared questions are the ones an exam asks, and their answers show how one gets there |
| Work | a case many people in that kind of work know, never the reader's own, except from material they have named (`own-material.md`). Figures with their source, and an end that is of use there. **For a decision** also what speaks for it and against it: the last two steps say what the decision depends on and which way each case points, a prepared question says what to find out next. Do not decide for them. **For a talk or a class** the terms the listeners need, and the misunderstanding they usually bring along. What differs from place to place, such as prices, subsidies and rules, is left out and the `note` says so in general words, unless the request names the place or is about just that: then with place and date, see `facts.md` |

**For somebody else** (a child, a customer, a neighbour), take a situation from the life of such a person, the words they use themselves, and explain whatever they have not met yet. Never name their age or
their kind on the page. When there is a purpose as well ("for my daughter's biology exam"), the purpose decides what is told, and the person decides the opening and the words.

- **What the reader knows already** has nothing to do with how long the lesson is. "In detail" says how much they want to know, not how much they know: explain the basics
  there, too. Begin further on only when the request says what they know ("I am an electrician", "I know what a token is"), or when the lesson is for the reader themselves and you know
  it from this session. Then open with something everyday that somebody who knows this still cannot explain, and let the second sentence name the knowledge, not the person: "How a fuse works is
  taken as known here." Of a neighbouring field, take only that part as known. When nobody is named and nothing is known, write for a curious adult who does not know the field.
- **What you know about the reader, or about the person it is for, stays in this session.** It decides where you begin and which comparison helps. It goes into nothing that leaves: not into the lesson or the
  scene (the page file carries all of it, also `parts` and `controls` that nobody sees), not into an answer on the page, not into a search on the web. No name, no employer, no project, no customer, no job, no illness,
  no family. What fits many people, such as old radiators or a sore arm after a jab, can be in the lesson as a general case, never as theirs. When in doubt, leave it out. The names in an example are invented.
  **There is one exception:** what stands in a document or a folder the request names or brings along, and only as far as the request is about it. It may be on the page and in an answer there, and never in a search. `own-material.md` says how.

### Ask once, or not at all

Ask before you research, because the reader waits minutes for the page. There is **one round of questions at most**, with only what is still open. The request answers a question, and so does this session, but 2 only when the reader has said what they need this lesson for:

1. **What is meant**, when two readings would give two different lessons ("Mercury": the planet or the metal?).
2. **For whom and what for**, when the topic is large.
3. **How deep**, when the topic is large.

**A topic is large** when it has several parts and each of them would need a picture of its own: "How does a language model work?", "the immune system", "how the internet works".
It is not when it is one mechanism, even one with several parts ("How does a zip work?", "How does a heat pump work?"): that comes first. When still in doubt: could somebody well want only one of its parts explained?
Then it is large.

**Apart from 1, ask nothing** about a topic that is not large, and nothing when the request wants something short: one thing answered ("Why is the sky blue?"), "What is …?" about any topic
("What is the internet?" is an insight), "briefly", "just the idea". For a large topic, "in detail", "in depth", "teach me" and "how exactly" ask for a tour, and "introduce me to" for an overview: they answer 3, so only 2 is open. "For my exam", "for a talk at work" and
"for my daughter, 14" answer 2, so only 3 is open.

Use the tool for questions with choices if you have one, and put all questions into one call. Otherwise write a list for each question, one with numbers, the next with letters.

**For whom and what for:** for me, out of curiosity · for me, for school or an exam · for me, for work · for somebody else. Whoever picks a choice cannot add anything to it, and
there is no second round. So the last three say in their description to answer in their own words instead ("Better type it here"): which exam and at what level; what it has to decide or show; who it is, what they know, and whether it is for an exam or for work. When 2 is answered already and only such a detail
is missing, it can go along with 3, but is no reason for a round of its own.

**How deep:** each choice says in the words of the topic what the reader can do afterwards, when the page opens and how long it takes to watch.

| Choice | What it becomes | Page opens after | To watch |
|---|---|---|---|
| Overview | an introduction: how the parts work together. For an exam or for work a lesson with 6 to 7 steps along the main line | about 7 minutes, the lesson 9 | about 1 minute, the lesson 1½ |
| In detail | a guided tour: a voice leads through about ten chapters by itself, each with several pictures. The reader starts it once and listens, and can stop, ask, or take only the most important chapters | about 7 minutes, with the first chapter. The others arrive while the reader listens, all of them within about 15 | 20 to 30 minutes, only the most important about 10 |
| Only one part, called by its name. Take the one you think most people wonder about | an introduction to this part alone | about 7 minutes | about 1 minute |

**What stays open, you decide**, and say so before you begin. How deep: the overview, as the table has it. A tour is made only for a large topic, and only when somebody has asked for detail, in one of those words or by choosing it. A missing level, purpose, decision or person: the most likely one.

### Tell the reader what comes

A few short sentences before you begin: what you are making, **who you assume it is for, what for, and what they know**, so that they can correct it, and when the page opens: after about 7 minutes, with
6 or 7 steps after about 9. Of a tour say that it opens with its first chapter after about 7 minutes, that the others arrive while they listen, and that all of it takes about 20 to 30 minutes to hear, the most important about 10. "I'm making a short page on why the sky is blue, for you, out of curiosity and starting from zero. It opens in about 7 minutes. Tell me if it is for an exam, for work or for
somebody else." After a round of questions say it once they have answered, without another question. When they correct you while you work, change the lesson.

**A tour goes on in `${CLAUDE_SKILL_DIR}/references/tour.md`**, with `facts.md` and `flat.md` beside it. It takes the place of sections 2 to 5, which are for a page with one picture. What they say about the commands `check` and `listen` holds there, too.

## 2. Find the facts

Read `${CLAUDE_SKILL_DIR}/references/facts.md`. Research before you write. Every number and every claim somebody could doubt comes
from a primary source you have opened yourself, or is your own calculation from one. For a page from the reader's own material that source is their file.

## 3. Write the story, then draw it

Read `${CLAUDE_SKILL_DIR}/references/story.md` and `${CLAUDE_SKILL_DIR}/references/picture.md`. It says when to draw flat and when in 3D. Then read the example, a scene and its lesson, complete and small:
for 3D the one in `${CLAUDE_SKILL_DIR}/example`, for a flat picture `${CLAUDE_SKILL_DIR}/references/flat.md` and the one in `${CLAUDE_SKILL_DIR}/example/flat`.

1. Decide what the **one picture** shows and what each step adds to it. Write that down as a list before any code, one line for each step: its one idea,
   what is new to see, and what leaves the picture for it. If a step adds nothing to see, it is not a step. If its idea needs an "and", it is two: leave one out, or give it to a
   prepared question. Mark a step in which the reader should try something themselves only when trying shows more than watching: `story.md` says when. Mostly there is none.
2. Write the lesson file, and let it be spoken at once (`listen`, see below). That needs no picture, and rewording is cheap now.
3. Draw the scene. Begin with everything in its place at once, then hide for each step what comes later and what has already left.

## 4. Check until nothing is left

```bash
unfoldly check ~/unfoldly/<name>/<language>.mjs --out ~/unfoldly/<name>
```

- **Problems** have to go. Fix the cause in the lesson or the scene. Do not silence one with a wrong `source`, `invented` or `names`.
- **Questions** are yours to answer, honestly, one after the other. When the answer is not a clear yes, change the lesson. The ones you have
  answered come again in every round.
- **Look at the pictures** on the sheets it writes and names, with the list at the end of `picture.md`. "No problems" says nothing about them: in the first round
  it is the usual result, and the pictures still have five faults. Expect two or three rounds.
  `overview.dark.png`, `overview.light.png` and `overview.phone.png` show how each step ends, `sentences.dark.png` every sentence while it is being spoken, with the parts that
  are pointed out. Things that come a sentence too early or too late are to be seen only there. A long lesson has more of them, such as `sentences.dark-2.png`: open each one.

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
for questions the way it says. When an answer needs a picture of its own, `chapters.md` says how you offer a chapter. Tell the reader in two or three sentences that the page is open, that they can ask there by typing or
speaking, and that the file also works later without you.
