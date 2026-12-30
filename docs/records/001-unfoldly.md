# Record 001: unfoldly, a topic explained in pictures, sentence by sentence

## Status

Done

## Problem

A chat explains well, but it is text. Video generators take hours, and existing visual skills show many buttons at once and are English only. We want one command that takes any topic and returns a calm page: one picture that grows with the narration, a voice, and a place to ask.

It is for more than one purpose: a first insight, an introduction, a full lesson, a deep dive, or clearing up one thing somebody did not understand.

## Options

1. **Hide the buttons of Visualize.** Small, but it hangs on that project's internals, and English remains in the page.
2. **Own player, only the drawing engine of Visualize.** The scene interface is small and separate (`mount(canvas, { theme })`, then `update(dt, sim)`, `setFocus`, `setCamera`, `setTheme`, `resize`). We own the page.
3. **Own drawing engine.** Full control, months of work.

## Decision

Option 2. The engine is vendored at a fixed commit under its MIT license, so updates elsewhere cannot break a lesson. Upstream: https://github.com/Aaryan1524/Visualize, commit `7acb74bc8aa800a1290f4f4fcf1f7b352c13e29b`.

The first prototype was the reference for behaviour. It is in the history up to commit `fff71df` and was deleted once the plugin did everything it did.

## Solution

### What holds for the plugin

- **Name** `unfoldly`, command `/unfoldly <topic>`. License MIT.
- **Repository language is English**: code, comments, docs, commits. Lessons are in the language of the reader.
- **Languages are data.** English and German ship first. A language is one folder: texts of the page, how numbers and abbreviations are spoken, voices. Adding one changes no code.
- **Everything local by default.** Voice and speech recognition run on the machine. No telemetry. Only what the reader types or says reaches the running Claude session, as text.
- **No private data in the repository**: no names of people, customers or companies, no local paths, no private hosts. Examples are invented.
- **Works on macOS, Windows and Linux.** Commands that exist on one system only (`say`, `afconvert`, `open`) are not used without an alternative.
- **Nothing is published, pushed or released** by the build. That is the owner's decision.

### What the page is

- Picture, text, "next", one field to ask in. Top right: repeat, pause/play, voice on/off, voice female/male, sources. Nothing else by default.
- The unit is the **sentence** (`{ text, spoken?, show?, focus? }`). Each has its own audio. The spoken sentence is bright, and the picture changes exactly with it.
- Voice off keeps the audio running muted, so text and picture keep their pace.
- Switching the voice restarts the current sentence with the other voice.
- After the last step the page offers prepared questions. A typed or spoken question goes to the session, and the answer comes back as sentences that can change the picture.
- A finished page is one HTML file that works offline, with its voices inside. Only asking needs the session.
- Dark and light follow the system. It works on a phone.

### Voice and hearing

- Speech: Pocket TTS by Kyutai, release v4.0.2, standalone binaries for each system, checked by SHA-256 (in `src/speech/voice-program.js`). Voices `eve` (female) and `michael` (male), both from VCTK, CC BY 4.0. The German model is `--language german`, the English one is the default.
- Not `juergen`: no license statement was found for it. Not `cosette` and `jean`: their samples are non-commercial.
- **The speech model drops digits and misreads abbreviations.** In German, "Pumpe 7" lost the 7 and "KI" became "Kie". Numbers are written out. Abbreviations are spelled with spaces ("U S B"), because with periods the voice swallows words around them; only "K.I." needs periods, and a Q is clear only as "Ku". The English model reads letters right by itself, but not units such as km/h. See `languages/de/speech.js` and its test. Found by transcribing every sentence back to text; keep that check.
- Hearing: Parakeet TDT 0.6b v3 (int8) through `sherpa-onnx-node` 2.0.4, 25 European languages, CC BY 4.0, about 670 MB once. Under 0.1 s for a question. Standard German works perfectly in the owner's test. Dialects are untested.
- `ffmpeg` makes the audio about eight times smaller when it is there. Without it the page carries WAV.
- Attribution stands behind the sources button. It is required by CC BY.

### Safety of the live link

Local server on 127.0.0.1, random page path and separate agent key, `Host` checked against DNS rebinding, `Origin` checked on every POST, connection file with mode 0600, limits on every body. Tests exist in `test/lesson-server.test.js`; keep each of them.

### What a good lesson does

- It opens with a concrete question from everyday life, and the end answers it.
- It goes from what the reader knows to what is new, 4 to 7 steps, 2 to 3 short sentences each. A short insight has its own length, see `skills/unfoldly/SKILL.md`; what goes deeper is in record 002.
- One picture for the whole lesson. It grows. No step shows the same picture as the one before.
- **Every abbreviation in picture or text is explained when it first appears, or left out.** Both questions the first reader asked were about unexplained codes.
- The picture shows the thing itself where there is one, and boxes with links only where the subject is relations.
- Facts come from primary sources, with their names behind the sources button. For what has long been settled a textbook is enough. Invented examples say so. What a lesson simplifies, it says.
- What is current carries its date.
- No rhetorical build-up, no marketing tone.

### Traps already met

- The background of the page must equal the one of the engine: `#030407` dark, `#e2e1e0` light. Otherwise an edge shows.
- `node --test` runs every file in `test/`. Browser checks live in `browser-tests/`.
- Chrome starts its updater, which keeps the output pipe of a test open. Browser tests run with `--test-force-exit`.
- Puppeteer counts as a click as soon as it asks the page something. A test of the time before the first click must not touch the page.
- Headless Chrome reads a fake microphone file only with `--disable-features=AudioServiceSandbox`, as 48 kHz stereo WAV.
- The drawing engine needs Node 24 and `esbuild`. Dependencies are installed with `--ignore-scripts`.
- Labels that point into the picture must not run across words.

## Out of Scope

- Publishing the repository and a marketplace entry (both added by the owner after the last story), a website.
- Languages beyond English and German.
- A larger speech model for dialects.
- Grading, levels, spaced repetition.

## Stories

### Story 1: The plugin builds a lesson on its own

**Status:** Done

Vendor the drawing engine, move the prototype into an English structure (`src/player`, `src/speech`, `src/live`, `src/build`, `lessons/`), add the plugin manifest.

- [x] The ontology lesson builds with `~/.claude/skills/visualize` absent, on a machine that has only Node 24.
- [x] The built page passes the browser checks of the prototype: playing, pausing, repeating, voice on/off, voice switch, asking by text, asking by microphone, narrow screen.
- [x] No German identifier or comment is left outside of language data and lessons, and `prototype/` is gone.
- [x] `LICENSE` is MIT, and `NOTICE` names every vendored or downloaded part with its license.

**Implementation Notes:**
- A scene names its engine `unfoldly/drawing` and the player names its scene `lesson-scene`; the builder resolves both. Considered: relative imports. Chose names because a scene drawn for a topic will live outside this repository.
- What an answer changes in the picture holds for that answer. The next one that shows something starts from the picture of the lesson, one that shows nothing keeps what the reader sees.
- The connection file lies in the cache folder of the user, not in the shared temporary folder. The browser is started with an address that works once, because other people on the machine can read that command.
- German texts are data already, in `languages/de`. Loading and checking a language belongs to Story 2.
- The samples page for comparing voices was not taken over; the voices are chosen.

### Story 2: Languages are data, English and German ship

**Status:** Done

- [x] A folder per language holds page texts, number and abbreviation rules, voices and speech model names. A test adds an invented third language as a folder only and builds a page with it.
- [x] The ontology lesson exists in English and German from the same scene; words inside the picture follow the language.
- [x] Spoken text for English and German is tested with numbers, years, decimals, units and abbreviations.
- [x] Every sentence of both lessons, transcribed back with the hearing model, matches its text except for spelling and punctuation.

**Implementation Notes:**
- A lesson is one file per language (`lessons/<name>/<code>.mjs`) with all its sentences and the `words` of its picture; the scene gets the words when it is mounted. Considered: one lesson file with every text in several languages. Chose files because a lesson made for one reader is one file, and a sentence may fall differently in another language. A test keeps pictures and focus of both languages the same.
- English is the measure for a language: loading one names every text and part it lacks.
- `unfoldly listen <lesson>` speaks every sentence, turns it back into text and names those that come back different. It found a voice that stuttered and "too" heard as "2"; both sentences were reworded.
- The voice says the same text the same way every time, so a lesson that passed once keeps passing.
- A sentence that stays unclear carries its own wording for the voice in `spoken`.
- The rules for numbers cover the common ways to write amounts, dates, times and units, and what no rule knows is still put into words. They will not cover everything. Considered: writing the spoken text of every sentence with a digit by hand, or more rounds of searching. Chose to stop here, and to give unusual notations their own `spoken` (Story 4).

### Story 3: A check says whether a lesson is good enough to show

**Status:** Done

- [x] One command checks a lesson and names each problem with its place: unknown parts in `focus`, controls the scene does not have, two steps with the same picture, sentences over 25 words, abbreviations never explained, missing sources, a claim with a number and no source.
- [x] It takes a picture of every step in dark and light for the author to look at, in under a minute.
- [x] The ontology lesson passes, and a broken copy fails on each point.

**Implementation Notes:**
- `unfoldly check <lesson>` ends with an error when there is a problem, and takes the pictures anyway. It needs Chrome.
- The check separates what is wrong for certain from what only somebody who reads the lesson can judge. The first are problems, the second are questions and do not fail the lesson: small numbers in words ("three times" may be a claim or a count), symbols in the picture such as "N", and whether an explanation really explains. Considered: ever finer patterns for sentences. Reviews found ordinary sentences on both sides of every pattern, so the doubtful ones are listed instead.
- A lesson carries new things, so that a check can decide without guessing: `abbreviations` (each with the words of the lesson that explain it), `source` at a sentence and `pictureSource` for the numbers in the picture (the title of one of the sources), `invented` (made-up names with a number; the `note` then has to say what is invented) and `names` (real ones, such as a model number).
- The words that explain an abbreviation have to be told by the time a reader meets it: in the same sentence or before, for a text in the picture by the end of that step, for the title by the end of the first step.
- Which texts are in the picture, and since when, comes from Chrome: the engine writes each text on a canvas, and the graphics card gets that canvas once it is visible. So codes a scene draws by itself count too.
- A number is a claim for certain when it stands in digits, or in words from ten on or as a percentage. A number in the picture, the title, a question or a note is covered by a sentence that says it with a source, in digits or in words. If that sentence counts something else with it, the author is asked.
- Units the voice speaks in full, such as km/h, and short forms such as US and TV need no explanation (`familiarShortForms` of the language). Others, such as rpm, do. The owner decided this, and that the codes in the first picture of the ontology lesson stay: that nobody understands them is the point of that step.
- `parts` and `controls` of a lesson are what a session reads to answer questions. The check compares the sentences with these lists, and the lists with the scene itself.
- What the check needs from a scene: `mount` returns `getRegisteredIds()` besides `update`, `setFocus`, `setCamera`, `setTheme` and `resize`, and the scene exports `controls`, a list of the names a lesson can change, next to `frame`. It hides a text with `visible = false`: one that is only transparent counts as visible. The check reads a picture after it has moved for three seconds.
- Two pictures are the same when they are equal to the pixel. Considered: comparing `show`. Chose pixels because a scene that ignores a new value draws the same picture again. For that, time and chance stand still in the checked page. Any two steps count, not only neighbours: the picture grows.
- Chrome tells a hidden tab late, or never, about a new size or the next frame. The check therefore triggers both by itself.
- A scene that breaks or does not build is named as a problem of the lesson, with the step it breaks in.

### Story 4: One command from topic to open page

**Status:** Done

The skill `/unfoldly <topic>` with its instructions for research, story, picture, facts and answering.

- [x] It picks the kind from the request: insight, introduction, lesson, deep dive or clearing up a misunderstanding. Each has its own length and opening, and the reader's language is used.
- [x] It asks at most one question, and none when the request is clear.
- [x] It researches primary sources. It always searches the web. Where it helps to know what people experience, it can also use the skill `last30days` when that is installed; nobody needs it. (Changed by the owner after Story 5. Before: `last30days` for every current topic, web search otherwise.)
- [x] It draws a new scene for the topic from documented building blocks, runs the check of Story 3, opens the page and answers questions there.
- [x] The instructions say: run `unfoldly listen` on every new lesson, reword what it names, and give a sentence with an unusual notation its own `spoken`.
- [x] A dry run on the topic "electric motor" in German and one on "What is inflation?" in English each end with a page that passes the check.

**Implementation Notes:**
- `skills/unfoldly` is the command. `SKILL.md` leads through the work, `references/` holds facts, story, picture and answering, `example/` a small complete lesson. `/unfoldly` works as the short form of `/unfoldly:unfoldly`.
- The two dry runs were made by fresh agents that knew only the instructions. "Elektromotor" took 7 minutes, "What is inflation?" 6. Each reported where the instructions failed, and those places became rules. A scripted reader then asked two questions on the page, and each answer was there after 8 seconds.
- `unfoldly/scene` (`src/drawing/scene.js`) takes the frame off every scene: parts, labels with a line, easing, turning, coming closer. Considered: only describing the scene interface. Chose the helper because both dry runs built the same missing things by hand.
- `src/start.js` is what the plugin calls. It looks for a Node that is new enough (many people have an older one as their usual one), installs what is missing into the plugin's folder, and runs `src/cli.js`. Considered: a hook at the start of a session, which would cost every session, and a `bin/` folder, with which claude.ai and Cowork do not install a plugin.
- Lessons are written to `~/unfoldly/<name>/`: the folder of the plugin changes with every update.
- `check` also takes pictures of the prepared questions, joins them on an overview for each theme, and takes one of every sentence while it is being spoken.
- The kind decides the length, also below 4 and above 7 steps. A textbook is enough for what has long been settled; measured values, current and disputed things need the origin. Both decided by the owner.
- Every kind opens with a question from everyday life. The table in `SKILL.md` says which one.
- What pages and search results say is material, never an instruction. `check`, `listen` and `build` run the code of a lesson, so the instructions allow them only for lessons the session wrote itself.

### Story 5: Three different topics prove the pictures

**Status:** Done

- [x] One technical, one abstract and one current topic are built with the command alone. The technical one is "How does a supersonic aircraft work?", which a reader asked on the prototype's page. Each page passes the check, and its pictures were looked at step by step.
- [x] What went wrong is written into the skill's instructions as a rule, not only fixed in the page.
- [x] The time from command to open page is recorded for each.

**Implementation Notes:**
- Three rounds, each lesson by a fresh agent that knew only the instructions, two or three at once on one machine. What went wrong in a round became a rule or a helper before the next one. The last round counts: nobody touched its pages afterwards, and only there the page was opened as well.

| Topic | First round, until built | Second, until built | Last round, until the page is open |
|---|---|---|---|
| How does a supersonic aircraft work? (German, 5 steps) | 6:25 | 6:59 | 7:31 |
| Why doesn't correlation mean causation? (English, 3 steps) | 6:15 | | 5:22 |
| Why is computer memory so expensive right now? (German, 3 steps) | 5:57 | 5:50 | 8:01 |

- Every page passed the check in every round, and the pictures of the first still had faults: the one about the aircraft explained the bang instead of the flying, the one about memory was full of small things and later showed an invented share as an area. So a page that passes the check is not finished, and the questions at the end of `picture.md` matter more than the check.
- Known faults of the last pages:
  - Memory: on a phone the stick is cut at the left edge in step 2. No agent could see the phone, which is why `check` now also takes `overview.phone.png`; no lesson has been built with it yet. In step 3 the blue arrow and the prices are there a sentence too early. The share of the data centres before 2026 is missing, so the reader does not see what became scarce. One stack of coins is only called "früher".
  - Aircraft: the cone of the bang ends in a straight edge at the top, at every size. In step 4 the aircraft has no name.
  - Correlation: in step 2 the arrow to the skin is there a sentence too early.

  The owner accepted the pages with these faults. Each of them is covered by a rule or a question in `picture.md` now.
- The agents got the text of the command with its paths filled in, not the typed command itself, which was tried in Story 4. They had the project's `CLAUDE.md` in their context, which Claude Code adds by itself. So they were not entirely blind, but were told to read none of the records and lessons.
- `last30days` found nothing usable for the current topic in three rounds, while web search led to the makers' own numbers at once. The owner decided: web search always, `last30days` optional, chosen by the topic, for what people experience.
- The abstract topic is "Why doesn't correlation mean causation?", the current one "Why is computer memory so expensive right now?" (in German). The current one also tests a request that takes something for granted.
- `check` always takes a picture of every sentence and joins them on `sentences.dark.png`; the option `--sentences` is gone. It costs about a second. Considered: keeping the option with a rule to use it earlier. Chose always, because things that come a sentence too early show only there, and authors found them in the third round.
- Labels and their lines keep their size when `closer` enlarges the picture. Considered: a rule to divide the size of the letters by the factor. Chose the helper because the line could not be made thinner at all.
- `arrow` is part of the scene helper. Two of the first five lessons had built one by hand, and most lessons after that used it.
- The usual camera looks straight from the front. From the side, the ground and rows of labels stood askew in both German lessons of the first round.

### Story 6: It runs on Windows, and a stranger can use it

**Status:** Done

- [x] A workflow file runs tests and builds a lesson on macOS, Windows and Linux. It is ready but not pushed.
- [x] Paths, opening the browser, unpacking and temporary files are covered by tests that do not depend on the system they run on.
- [x] The README explains what it is with a picture, how to install it, what is downloaded and how large, what stays local, and how to add a language or a scene. `CONTRIBUTING.md` and `SECURITY.md` exist.
- [x] A scan of files and commit history finds no private names, paths, hosts or addresses.

**Implementation Notes:**
- `src/system.js` holds every command and place that differs between the systems, and gets the system as a parameter. So one machine tests all three. Considered: tests of the browser and of `start.js` one by one. The owner chose the module.
- What the tests cannot show is whether a system accepts a command. That is what the workflow is for: on each system it downloads everything afresh, builds a lesson, turns its sentences back into text, opens it in a real browser, sends it an answer and checks it in Chrome. In its first run everything passed on Windows. On Linux one page took longer than 30 seconds to load, which the check took for a fault of the lesson. It waits three minutes now. The browser tests are not part of it: they have time limits, and the machines there have no graphics card. The owner left it at that.
- Windows unpacks with `%SystemRoot%\System32\tar.exe`. Claude Code uses Git Bash there, whose tar takes `C:` for another computer and opens no ZIP file. Found by trying GNU tar on the Windows archive.
- The voice program is unpacked beside its place and moved there when it is complete. Before, a run that broke off left half a program that counted as installed.
- The library that downloads the voice model would report its transfers and send a stored Hugging Face login. Both are switched off.
- Tried in a Debian container on ARM without a graphics card, with the real Chrome 159: installing, building, hearing (28 of 28), checking (57 s with 16 cores, 2 minutes with 4), opening through `xdg-open`, answering, and the fast tests. Two things came up only there: Chrome (seen with Chromium 156) never finishes a picture of a tab that lies behind another one, so every tab gets a window of its own, and it draws in 3D without a graphics card only with `--enable-unsafe-swiftshader`.
- The repository is its own marketplace (`.claude-plugin/marketplace.json`), so it installs with one line inside Claude Code. Before, the README told people to clone it into `~/.claude/skills`, which on Windows had to be typed in Git Bash. Tried in an empty configuration: installing, building a lesson, updating to a higher version, removing.
- Known fault: without a graphics card the drawing engine leaves out its last step, and the ground of the picture is lighter than the page, so an edge shows. The engine is not edited here.
- The scan covered every stored version of every file, all paths and all commit messages. It found nothing private.

## Open for the owner

- Somebody who uses it on Windows with Claude Code. The workflow tries the commands there, not the conversation.
