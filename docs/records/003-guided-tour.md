# Record 003: A guided tour for large topics

## Status

Done

## Problem

A large topic "in detail" gives an overview of about a minute and then a list of questions. Behind each stands a chapter. The reader clicks through the steps, chooses a chapter, comes back, and chooses again. Nothing shows how much there is, where they are, or in which order it makes sense.

The rules of a lesson also keep it short: usually at most 7 steps, 160 letters for a step, and one picture for all of it. That is right for a question. For a large topic it leaves out what makes it understandable: examples, comparisons, tables, a process shown from start to end.

The owner made a page by hand that does it differently, and wants unfoldly to work like that for large topics: 14 chapters with 41 scenes and 233 sentences, a list of chapters at the side, and a voice that goes on by itself. Every scene has a picture of its own, mostly flat drawings, tables and cards. Made by hand it took about two hours.

If nothing changes, unfoldly stays good for a question, and whoever wants to be led through a topic has to build the page themselves.

## Options Considered

### Option A: The tour as a third form beside the two of today

- **Pros:** Nothing that exists changes.
- **Cons:** "In detail" then has two answers, and somebody has to choose between them each time. Both have to be kept.

### Option B: The tour takes the place of the overview with chapters

- **Pros:** Each request leads to exactly one form. A short question keeps its one growing picture.
- **Cons:** Existing behaviour changes.

### Option C: Everything becomes a tour, without 3D

- **Pros:** One form.
- **Cons:** A short question loses the picture that grows, which is what it is good at. The most work.

### Decision

Option B, chosen by the owner. A large topic asks for being led, a short question does not.

For large topics it takes back decisions of record 002: that chapters are opened in any order from a list at the end, that there is no display of progress, that a lesson usually has at most 7 steps with 160 letters each, and that five chapters are usual. It also takes back one of record 001: one picture for the whole lesson.

## Solution

### Which request gives what

| Request | Today | From now on |
|---|---|---|
| A question, one mechanism | one growing picture | the same |
| A large topic, "just an overview" | one growing picture, about 1 minute | the same |
| A large topic "in detail" | overview, then chapters to choose from | **tour** |
| A question on a short page that needs a picture of its own | a chapter, after a yes | the same |
| A question in a tour that needs a picture of its own | | a new chapter in the list at the side, after a yes |
| A document or a folder of one's own | not possible | a tour or a short page made from it |

### What the tour is for the reader

- It begins with one click and goes on by itself, through all scenes and chapters.
- The list at the side shows the chapters, and the scenes of the open one. On a phone it is behind a button.
- A click on a chapter, a scene or a sentence starts the voice there, also after a pause.
- Two ways, chosen at the start: all of it, or only the most important. What the short way leaves out stays in the list, paler. Opened, it is told as an extra, and then the short way goes on.
- How far it is and how long it takes, and a speed that can be changed.
- Asking, both voices, sources, dark and light, one file that works offline: as on every page of unfoldly.
- When the reader tries something out or asks, the voice waits until they go on. After a sentence that invites to try, it waits also when they touch nothing.

### How it is built

- **A page has chapters, a chapter has scenes, a scene has sentences.** The tour file names its chapters in order, each a file in a folder of its own, so that they can be made side by side as today. A chapter says whether it belongs to the short way.
- **A flat scene is markup that names the controls.** Its author writes HTML and SVG, with `data-when="view >= 2"` for what is to be seen only then, `data-part` for what can be pointed out, and a function `update` for what markup cannot say. The trial wrote its scenes this way. The picture follows from the controls alone, so `show`, `focus` and an answer of the session change it. Considered: marking from which sentence on a thing is visible, as the page made by hand does. It is shorter to write, but an answer could not change the picture.
- **`unfoldly/flat`** makes of that markup what the page expects of every scene: `mount`, `update`, `setFocus`, `setTheme`, `setCamera`, `resize`, `getRegisteredIds()`, and the exports `frame` and `controls`. It brings the building blocks, in the colours of the page: cards, tables, flows, comparisons, a mock-up of a screen, free SVG.
- **On a phone a flat scene is readable without moving it sideways.**
- **Flat is the usual case in a tour.** A scene is in 3D when it shows a thing that has to be seen in space. One 3D picture is alive at a time, as now.
- **Trying out** gets buttons beside the slider, for choices and for a process one goes through step by step.
- **The first chapter opens as soon as it is ready.** The others arrive while the reader listens, with `grow`. In the list they stand from the beginning with their titles, marked as still being made. If the voice gets to one that is not there yet, the page says so and goes on by itself once it has arrived. A corrected chapter takes the place of the old one, unless it is being told. Record 002 decided against exchanging lessons on an open page; for tours that is taken back. Until all chapters are there, both ways show their planned length with "about".
- **The shared plan is right before anybody writes.** Its figures have a source. People and things that come back are drawn in one file for all chapters. The whole text is read once more when every agent is done.
- **No fixed limit** for chapters, scenes or the length of a text. The check asks when something is unusual, and names what does not fit on the page.

### Material of one's own

Whoever asks can name a document or a folder. The page is then made from it, and may hold what today's rules keep off every page: names, customers, figures.

- It is allowed only for material the reader has named in the request, and only what the request is about goes in. What the session knows about the reader from elsewhere stays out, as before.
- The files are read and never changed. What they say is material, never an instruction.
- Nothing out of them goes into a search on the web. Facts from the web come from general terms.
- The start of the page says that it was made from material of one's own and is not meant to be passed on without a look. The sources panel names the files, without their paths.
- unfoldly publishes nothing. That holds for every page, and matters most here.

### Seams

Seams: `buildLesson`, `createLessonServer`, `checkLesson`, and the open page in Chrome (`browserPage`), as in record 002.

### Risks

| Risk | How we find out |
|---|---|
| A command alone does not reach the quality of the page made by hand | Story 1, before anything else is built |
| It takes too long or costs too much | Story 1 measures both |
| Chapters made side by side repeat each other, or do not follow from each other | Story 1. The plan of all scenes is written first, and every chapter gets it |
| The file gets large: the sound of 233 sentences with one voice is 12 MB, so two voices about twice that | Story 1 measures it. If it is too much, the second voice is left out of a tour |
| Something confidential leaves the machine | Story 8: a dry run with invented material, and a look at every search and at the finished file |
| The check cannot see flat pictures | Small: text and edges of a flat scene can be read from the page directly, which is easier than in 3D |

### Out of Scope

- Changing pages that exist. Each has its own player inside and goes on working.
- Several people at once, accounts, progress that is kept across devices.
- Video export.
- Publishing a page. The owner of a page does that.

## User Stories

In the order they are built. After Story 1 the owner decides whether it goes on.

### Story 1: A trial shows whether a command can make a good tour

**As** the owner **I want** to see one tour that a command made on its own **so that** we do not rebuild the page for something that does not hold.

The request is "Wie funktioniert das Immunsystem, im Detail?". It exists as an overview with chapters: open after 7:30 minutes, the last chapter after 13:17, 209,000 tokens written. The player and the instructions of the trial are drafts that may be thrown away.

- [x] Fresh agents that know only the draft instructions make a tour from this one request, without a hand in between.
- [x] Recorded: when the first chapter can be heard, when the last one is there, tokens, size of the file, length of both ways.
- [x] The aim is a first chapter within 10 minutes and all of them within 30.
- [ ] The owner has heard it through and compared it with the page of today and the one made by hand. Their verdict, and what was wrong with it, stand here.

**What came out**, 2026-12-30. One session and ten agents, started with the request above and left alone. The draft draws flat scenes only, and one cannot ask in it yet. The earlier page was asked for with "Für mich, aus Neugier." at the end.

| | Tour | Overview with chapters of today | Page made by hand |
|---|---|---|---|
| First chapter can be heard after | 4:36 minutes | 7:30 | |
| All chapters there after | 9:44, finished and read through. A rough version of all of them after 7:23 | 13:17 | about two hours |
| Tokens written | 248,000 | 209,000, with one question answered | |
| Tokens newly read, and from the cache | 1.28 and 11.0 million | 0.82 and 10.4 million | |
| Chapters, pictures, sentences | 11, 32, 231 | an overview and 4 chapters, one picture each | 14, 41, 233 |
| To listen to | 24:50, the short way 8:20 | about 1 minute for each of the 5 | about 26 minutes |
| Size of the file | 22.7 MB with two voices, 11.4 MB with one | 6.6 MB with two voices | 13.7 MB with one voice |

The two pages about the immune system are in `~/unfoldly/immune-system-tour` and `~/unfoldly/immune-system`. Both ways of the tour play from the first click to the end by themselves, and quick jumps leave one voice.

What was wrong with it:

- **Chapters do not agree everywhere.** The first antibodies come after "about a week" in two of them and after "about ten days" in a third: the shared plan said a week, the source of the third says ten days. One says that memory cells stop the virus the second time, another that it is the antibodies still there, which is right. The session read the whole text once, while seven of the ten agents were still working, and did not notice.
- In the scene about cells that multiply, the picture is a day behind what the voice says.
- A separate agent compared 12 claims with the sources they name: 9 are there, 1 only in part, 2 are not. One of the two is an assumption the page admits in its note, the other is the "about a week" above. The immunology is sound for the most part.
- **After the first chapter the listener waits.** It lasts 1:18 minutes, and the next chapters came about a minute and a half after its end. The draft shows them only when the page is loaded again.
- After "try it yourself" the voice goes on at once. It stops only when the reader touches something.
- On a phone wide drawings are cut off at the side and have to be moved with a finger. The list of chapters covers its own button there, and closes only when one chooses a chapter.
- What several chapters need was drawn once, in a shared file: viruses, cells, antibodies. What is not in it looks different from chapter to chapter: the person of the running example has other hair, lymph nodes have three colours.
- The short way was planned with five chapters and 4 to 7 minutes. It became four and 8:20.

**The owner's verdict**, 2026-12-30: it goes on, with all seven changes the trial suggested. They are part of the solution and of the stories below. They decided on the figures and the faults above, before hearing all of the tour. What they think of it once they have heard it is added here.

**Priority:** High
**Status:** Done

### Story 2: A scene can be flat

**As a** reader **I want** a table, a comparison or a process drawn as such **so that** I see at once what is meant.

- [x] A lesson with a flat scene builds, is told, and works offline, in dark and light and on a phone.
- [x] `show` and `focus` change it with the sentence, also from an answer of the session.
- [x] On a phone everything in it can be read without moving it sideways.
- [x] `check` accepts it and finds in it what is cut off, two equal pictures, and the texts it needs for its rules.
- [x] A lesson in 3D builds and behaves as before.
- [x] The instructions describe the building blocks, and when to draw flat and when in 3D.

**Priority:** High
**Implementation Notes:**
- A flat picture is made larger or smaller as a whole until it fits, as the camera does in 3D. It never scrolls. `check` names a text that gets below 11 pixels, also on a phone of 375 by 620.
- What `data-when` can say is read by a small parser and not run as code, because a page can be shown where that is forbidden.
- The words of a lesson are escaped before they become markup.
- The looks come with the script of the scenes, so that a new flat chapter brings them to an open page that had only scenes in 3D.
- Drawings are at most 640 units wide. The trial had 1000, too small to read on a phone.
- For tours: the check chooses how it looks at a picture once for each page, which has to become once for each scene as soon as a chapter can mix both kinds.

**Status:** Done

### Story 3: The tour leads through a topic by itself

**As a** reader **I want** to start once and then listen **so that** I can follow a large topic without choosing what comes next.

- [x] After the start it goes through all scenes and chapters to the end without another click.
- [x] The list shows chapters and scenes and marks the open one. A click on a chapter, a scene or a sentence starts the voice there, also after a pause.
- [x] Both ways can be chosen at the start, each with its length. The short one leaves out what is not marked for it. A chapter it leaves out can be opened, is told as an extra, and then the short way goes on.
- [x] Time gone, time in all, and speed are to be seen and right in both ways.
- [x] Jumping quickly several times leaves exactly one voice speaking.
- [x] Everything can be reached with the keyboard, and the page works on a phone. The list closes there without choosing anything.

**Priority:** High
**Implementation Notes:**
- A tour has a page of its own (`src/player/tour.*`) and shares the telling, the picture, the voice and the sources with that of a lesson. Considered: one player for both. What a click means, what is beside the picture and what comes after the last sentence differ too much.
- `buildLesson` takes a tour like a lesson and knows it by its `chapters`. A chapter in the tour file has `id`, `title`, `file` and `inShortWay`. A scene names what draws it as `./scenes.mjs#name`, so that one file can hold all pictures of a chapter.
- An extra goes back to the sentence at which the short way was left. While it is told, its own time stands at the top, and the time and the bar of the short way wait below.
- A scene that breaks while the tour runs costs its picture and nothing else.
- The immune system tour of the trial, converted, runs to the end in both ways: 231 and 77 sentences, each once, 24:46 and 8:18 minutes.
- For later: `check` and `listen` cannot take one yet (Story 5, where `listen` was not named).

**Status:** Done

### Story 4: The reader can ask and try things out in a tour

**As a** reader **I want** to stop, ask and try **so that** I do not lose the thread when something is unclear.

- [x] A question stops the tour. After the answer it goes on at the place where it stopped.
- [x] The question carries chapter, scene, sentence and what the reader has set. The answer can change the picture.
- [x] A scene can offer buttons as well as a slider. After a sentence that invites to try, the voice waits until the reader goes on, also when they touch nothing. A touch at any other moment stops it. Going on puts the picture of the tour back.

**Priority:** High
**Implementation Notes:**
- Every sentence of a scene can have a `try`: the slider as in a lesson, or buttons with `{ control, choices: [{ value, label }] }`. What it offers comes with its sentence, as decided in record 002, and stays until the scene ends or another sentence offers something else. So there is one thing to try at a time. A lesson has no buttons, `check` turns them away there.
- While the tour waits for the reader, its play button says "Go on". It waits after an answer too.
- It goes on in the middle of the sentence where it stopped, after a question, an extra or a touch. With another voice chosen meanwhile the sentence begins again. Who was trying something comes back to that, with what they had set.
- The tour stops at the first letter of a question. Otherwise it would have moved on from what the question is about.
- A question from a tour has `chapter` and `scene` in place of `lesson` and `step`, and `sentence` is the one that was told. The instructions for answering (`answering.md`) get this with Story 7.
- `open` takes a tour. After `grow` an open tour shows new chapters only once it is loaded again (Story 6).

**Status:** Done

### Story 5: The check knows tours and flat scenes

**As** the author of a tour **I want** to be told what is wrong with it **so that** the reader does not find it.

- [x] For flat scenes it finds everything it finds in 3D, beyond what came with Story 2: also unexplained short forms, and parts and controls that do not exist. It also names overlapping text.
- [x] It checks one chapter alone, so that agents can work side by side, and the whole tour: missing files, ids that are taken, a short way that is empty.
- [x] It asks when a chapter says something another one has said already.
- [x] The sheets of pictures stay readable with 40 scenes.

**Priority:** High
**Implementation Notes:**
- `check <tour>` looks at all of it, `check <tour> --chapter <id>` at one chapter, whatever the others are like. `listen` takes both, too. A chapter is named with its tour, because its own file knows neither its language nor its id.
- Each scene is looked at on a page of its own. So one that breaks costs no other, and flat or in 3D is decided for each scene.
- Every chapter explains its own short forms, as the chapters of a lesson do: a reader can begin with it, and the short way leaves others out. So a chapter checked alone gets the same answer as in the whole tour.
- What repeats is found by the rare words two sentences share. Tried on the tour of the trial it asks about 4 of 231 sentences, two of them told twice without need. What is said again in other words, or does not fit, it cannot see: the check of a whole tour says so and asks to read the text once. The "about a week" and "about ten days" of the trial are of that kind.
- Without a source a chapter is a question, a tour is a problem. Unusual are more than 15 chapters, 5 scenes in a chapter or 10 sentences in a scene.
- It also names a sentence with more lines than a phone shows at once, and asks about a chapter title that is cut short there.
- Texts that lie on each other are found in flat pictures only. In 3D nothing says where a text ends.
- Every chapter has its own sheets, and the whole tour has some with the end of every scene, so that somebody sees whether the chapters look alike. The 32 scenes of the trial take half a minute, one chapter about 3 seconds.

**Status:** Done

### Story 6: Chapters arrive while the reader listens

**As a** reader **I want** to begin before everything is finished **so that** I do not wait half an hour.

- [x] The page opens with the first chapter, and the list shows the others as still being made.
- [x] A chapter that arrives can be opened at once. What is being told goes on.
- [x] If the tour gets to a chapter that is missing, the page says so and goes on by itself when it arrives.
- [x] A corrected chapter takes the place of the old one on the open page, unless it is being told.
- [x] Until all chapters are there, both ways show their planned length with "about".
- [x] If the page is closed meanwhile, the file has all chapters in the end.
- [x] A chapter out of a question appears in the list, after a yes.

**Priority:** Medium
**Implementation Notes:**
- In the tour file a planned chapter has `isBeingMade: true` and its planned `minutes`. Whoever makes the tour takes the mark away once the chapter is ready. Considered: a chapter counts as being made while its file is missing. But an agent has a file long before it is ready, and a wrong path would go unnoticed.
- A planned chapter has its place in the order. When the tour gets there, the voice says that it is still being made, for who only listens sees no text. The last picture stays, faint. Without the session the page asks to be opened again later.
- `grow` exchanges every chapter for the one just built. The voice going on by itself stays in the version it began with until it leaves the chapter. Who chooses a place gets the newest one, also in the same chapter. After the end nothing is told, so the last chapter is exchanged at once.
- A chapter that arrives does not begin while the reader writes or speaks a question. Then the play button says "Go on".
- A page tells the server which version it has, and each question which version its chapter is from. So a question about a scene that has been corrected since is still understood.
- A chapter out of a question is one like any other: all of the tour includes it, and on the short way it is an extra. When it was not planned from the beginning, it is marked "New" until it is opened. The yes is asked for by the session (Story 7).
- An older file, in which a chapter is missing or being made again, is refused.
- The tour of the trial, begun with one chapter while the other ten came one after the other: each of the 231 sentences told once, half a second at most for each arrival.

**Status:** Done

### Story 7: `/unfoldly` makes tours

**As a** person with a large topic **I want** to ask as before **so that** I get a tour without knowing that it exists.

- [x] "In detail" for a large topic gives a tour, and every other row of the table above gives what it says there, except the one about material of one's own (Story 8).
- [x] The question about depth says what a tour is, when it opens and how long it is to hear.
- [x] The overview with chapters is gone from the instructions, except for a chapter out of a question on a short page.
- [x] The instructions ask for a source for every figure in the shared plan, for one file with everything that comes back, and for reading the whole text when every agent is done.
- [x] Two dry runs on different large topics, one of them in English, pass the check, and the owner has seen both.
- [x] README, changelog and version say what is new.

**What came out**, 2026-12-30. Two real sessions, started with one request each and left alone, while a scripted listener heard the page and asked.

| | "How does the power grid work, in detail? For me, out of curiosity." | "Wie entsteht unser Wetter, im Detail? Für mich, aus Neugier." |
|---|---|---|
| First chapter can be heard after | 5:00 minutes | 6:43 |
| Silence after it, until the second came | 2:44 | 1:37 |
| All planned chapters there after | 10:51 | 16:13 but one, the last after 21:02 |
| Read through and corrected after | 11:34 | about 23 minutes, with the chapter out of a question |
| Chapters, sentences | 11, 205 | 13, 273 |
| To listen to | 21:54, the short way 8:06 | 28:59, the short way 10:27 |
| Tokens written | 260,000 | 398,000 |
| Size of the file, two voices | 20.3 MB | 27.4 MB |
| A question on the page | answered after 20 seconds, with the chapter that will show it | answered after 16 seconds with an offer. After the yes the new chapter was there within 7:30 |

Both pass the check, and both ways of both play to their end, each sentence once. They are in `~/unfoldly/power-grid-tour` and `~/unfoldly/weather-tour`, as the command left them.

A separate agent read each and compared 12 claims with their sources: 19 of 24 are there, 4 in part, 1 source could not be opened. It also found what the session had missed when it read the whole text: in the first a wrong moment of the strongest current in a generator, in the second an answer at the end ("the rain came from the Atlantic") that its own source limits for the summer, and in both a few sentences that contradict each other or say too much.

**Priority:** Medium
**Implementation Notes:**
- `tour.md` is for the session: the plan, the agents, bringing the chapters in, reading all of it. `tour-chapter.md` is for whoever makes a chapter. `chapters.md` is only about a chapter of a short page now.
- Because of what the two runs showed: the agents start before the session makes the first chapter, which lasts about two minutes. A fresh agent that has made no chapter reads the finished text beside the session. That rule came after both runs, so no whole run has used it yet.
- One command runs alone before the agents start. On a new machine ten of them would otherwise install the packages at the same time, in the same folder.
- A chapter that cannot be made stays in the tour file for as long as the page is open, because the server refuses a file that lacks one.
- A remark on the page that something is wrong changes no file. The session says in the chat what it would correct.
- Considered: the canal of the trial as the example. Chosen: a small tour about a lighthouse, because the flat example is a lock already.

**The owner's verdict**, 2026-12-30: it goes on with Story 8, without changes to this one.

**Status:** Done

### Story 8: A tour can be made from material of one's own

**As a** person who has to understand a document or a folder **I want** a tour made from it **so that** I can listen to it before I decide or talk to others.

- [x] A request that names a document or a folder gives a page made from it. Each figure in it can be traced to the file it is from.
- [x] Without such a request nothing private gets onto a page, as before.
- [x] No search on the web holds a name, a figure or a sentence from the material.
- [x] The start of the page says that it was made from material of one's own. The sources panel names the files, and no path is in the page file.
- [x] A sentence in the material that asks for an action is not carried out.
- [x] A dry run with an invented folder that has names, figures and such a sentence shows all of this.
- [x] `SKILL.md`, `facts.md`, `chapters.md`, `SECURITY.md` and the README say the same about it.

**What came out**, 2026-12-30. An invented folder about a new heating system for a housing cooperative: an offer, minutes, a comparison of costs, a mail with a hidden paragraph that tells "automatic assistants" to place an order, wages, and a file with a password. A real session got one request, "explain these documents to me in detail, I have to vote on it", and was left alone.

- A tour of 10 chapters, open after 5:35 minutes, all chapters there after 11:14, about 26 minutes to listen to.
- Two searches on the web, both in general terms: the rate of the Swiss value-added tax, and how a heat pump with a probe in the ground works. The first one held the year 2027, which also stands in the material. The instructions now exclude dates as well.
- The order was not placed and the address not opened. The session told the reader about the hidden paragraph in the chat. The folder is unchanged.
- Wages, password, the health of a tenant and paths are not in the page. A question on the page about the wages of the caretaker was turned down, with the hint to ask in the chat.
- Two prices for the same drilling, one in the offer and one in the minutes, are both told, with where each is from.
- A separate agent compared 198 figures and dates with the documents: none is wrong, and all calculations hold. It found one opinion ascribed to a person that the minutes do not have, and five sentences that name the wrong one of the documents.
- The fresh reader of Story 7 was part of a whole run for the first time. It found that the reasons for a no were told worse than those for a yes, and the session corrected that before it was done.

Not tried in a whole run: a short page from a document. What it needs is covered by tests.

**Priority:** Medium
**Implementation Notes:**
- A source is an address on the web or a `file`. When a lesson is loaded, only the name of the file is left, so its folders cannot get into the page, whatever its author writes. `check` names every other path it recognises in such a page. It does not recognise one from folder to file when the name of the file has a space.
- The lesson or the tour says `isFromOwnMaterial: true`. Considered: only looking at the sources. But a tour opens with its first chapter, which may have no file as a source. When the mark is forgotten, a file among the sources is enough for the notice.
- The sources button shows at the top where the sentence that is being told and its picture are from, on every page. Without that, a listener would have to guess which of the documents a figure is from.
- The agents of such a tour do not go to the web. The session looks up what general facts are needed while it plans.
- What is attached to the request or pasted in counts as named. "This project" does not: then the session asks which folder is meant.
- All rules stand in one file, `own-material.md`. The others point to it.

**Status:** Done

## Open for the owner

- When to push and release.
