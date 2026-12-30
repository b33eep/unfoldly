# Record 002: Go deeper where the reader wants to

## Status

Done

## Problem

A lesson has one picture that grows and very short texts. That is right for a question, and too little for a large topic or for a reader who wants to know more. Today "in detail" gives a longer lesson with 8 to 10 steps, and an answer on the page has three sentences at most.

A trial with "How does a language model work?" in ten steps showed: the picture was full at step 4, and from then on something had to go in almost every step. More steps gave more topics and not more depth, because every step stays equally short. Attention, layers and training would each have deserved a picture of their own.

## Options

1. **Longer lessons.** Only instructions. The trial speaks against it.
2. **A button "deeper" at every step.** Easy to find. It does not say about what, stands at every step of a page that should stay calm, and does nothing without a session.
3. **Chapters in the same page, and fuller answers.** Each chapter is a short lesson with a picture of its own.
4. **Linked pages.** Simple to build. A single file that is passed on loses its links.

## Decision

Option 3. Depth comes at once as a fuller answer, and as a chapter where the picture cannot show it.

## Solution

- **Chapters.** A lesson can name others: `deeper: [{ question, step, lesson: "./attention/en.mjs" }]`. The list is flat, a chapter has none itself, and five are usual; more are made when the reader asks for more. Each is a normal lesson with its own scene, voices and sources.
- **One file.** The page holds the overview and all chapters, and works offline as before. It is built again when one is added. Spoken sentences are kept, so that is quick.
- **On the page** they stand at the end of the overview, like the prepared questions, and each leads back to the place it was opened from. No new button.
- **Three ways to get there:** the request says it ("in detail"); a question on the page gets a fuller answer at once; an answer offers a chapter when the picture cannot show it, and it is built only after a yes.
- **One question before the work, when the depth is unclear.** A large topic without a word about depth gets one question with choices that name time and use. A small question, "What is …?" about any topic, or a request that says how deep gets none.
- **Who it is for, and what for.** The purpose changes a lesson most: curiosity, school or an exam, work, somebody else. For a large topic this is asked together with the depth, in one go, and only what the request leaves open. A small question is not held up: the first sentence says what is assumed.
- **Trying it out.** Where changing something shows more than watching it, a sentence hands one control of the picture to the reader, with a question that the trying answers. Never for its own sake.
- **Building happens beside the session**, so that it can go on answering. One chapter at a time for a question on the page, and the same wish is not built twice.
- **A step has at most 160 letters and a lesson usually at most 7 steps.** One with more is not wrong: `check` asks its author whether the picture is still calm. How much a reader knows already is separate from how long the lesson is.

### Seams

`buildLesson`, `createLessonServer`, `checkLesson` and the open page in Chrome (`browserPage`). They were agreed for the first plan and are enough here. The instructions are tried with fresh agents that know nothing else.

## Out of Scope

- A button "deeper", chapters within chapters, a display of progress.
- Building chapters ahead that nobody asked for.
- Linked pages, a website, accounts.

## Stories

### Story 1: Ask for detail and get it at once

**Status:** Done

- [x] Asked for more detail on the page, a session answers with up to five short sentences (about 240 letters) and changes the picture along with them. Other answers stay at one to three.
- [x] A large topic without a word about depth gets one question with choices that name the time and the use. "Why is the sky blue?" and "… in detail" get none.
- [x] The instructions keep length and prior knowledge apart, end at 7 steps, say what stays and what leaves when a picture gets full, and how to cite a calculation of one's own.
- [x] Fresh agents that know only the instructions behave this way in a dry run of each case.

**Implementation Notes:**
- Dry runs with fresh agents, for each case: large topics (a computer, the power grid, the weather) got one question with time and use; "Why is the sky blue?", a ballpoint pen, a heat pump, "What is the internet?", "briefly" and "in detail" got none. On the page, asked for more detail, each agent sent five sentences of about 250 letters after 17 to 20 seconds, and the picture changed with them.
- "How does a computer work, in detail?" gave 7 steps, built after 8:18 minutes, 67 seconds to hear. The times the reader is told come from this and from the lessons of record 001.
- More than 7 steps are a question to the author. Considered: a problem. The owner chose the question, because only one lesson with 7 and one with 10 steps were tried, and a way with many equal stations can carry more.
- "What is …?" gets no question about depth, however large the topic (chosen by the owner), and "introduce me to …" neither, because it says how deep.
- As soon as a sentence of an answer changes the picture, the first one gives the whole picture: the page begins such an answer with the picture of the lesson, not with the one the reader sees.
- `check` does not look at the 160 letters of a step. The lesson about ontologies has longer ones, and the agents kept to the rule without it.

### Story 2: Nothing is cut off on a phone

**Status:** Done

- [x] A scene with a wide frame shows its whole width on a phone. The engine stops zooming out at 0.45, and it is not edited.
- [x] `check` names a picture that does not fit into the page, for each size it looks at.

**Implementation Notes:**
- `src/drawing/engine.js` stands between a scene and the vendored engine and moves the limit of the zoom. So every scene gets it, also one that does not use the scene helper. Considered: a line in each scene.
- The page leaves 3 % free around the frame, so that what exactly fills it does not touch the edge.
- `check` reads the pixels of every sentence, in a wide window and on a phone in both themes. Something is cut off when it ends hard at an edge, or when it lies beyond it: for that each picture is drawn once more from twice as far. Considered: only how much the edge stands out. The faded skin of one lesson still differs by 48 of 255 there, the dark plate of another by 49.
- It looks at one moment of each sentence. Where a moving thing gets to is left to the author.
- Ten lessons made so far were checked with it. One has two places that are cut off: the lesson about headphones, whose pictures are in the README. It is not part of this repository and stays as it is.

### Story 3: One page holds several lessons

**Status:** Done

- [x] A lesson with two chapters builds into one file with all scenes, voices and sources, and works offline.
- [x] The chapters stand at the end of the overview. Opening one, going through it and coming back leads to the place it was opened from, also on a phone.
- [x] A lesson without chapters builds and behaves as before.

**Implementation Notes:**
- A chapter opens in the same page without loading it again. Considered: loading again with the address of the chapter. A page opened as a file could then not speak until the next click, and the place, the voice and the sound would be lost.
- The address names the chapter (`#chapter-<id>`), so the way back in the browser leads out of one at any moment. At its end the button "Next" says "Back to the overview". There is no new button.
- Coming back shows the step, the answer or the prepared question as the reader left it, without speaking.
- The page draws one scene at a time and ends the one before: a phone keeps few of them alive.
- Chapters stand under a small heading in the order of the steps they go deeper into. An opened one gets no mark, because a display of progress is out of scope.
- An answer that comes after the reader has opened another lesson is told there at once, without its picture.
- The camera is in its place before the first frame. Otherwise the picture of a chapter began too large and shrank.
- A long list below the text scrolls on a small screen, so that the picture keeps its room.

### Story 4: The check knows chapters

**Status:** Done

- [x] `check` checks every chapter, and names a missing file, another language, two chapters with the same id, a step that does not exist, and a chapter with chapters. With more than five it asks the author whether each is needed.
- [x] The sheets stay readable: a sheet never gets taller than it is easy to look at, whatever the number of steps.

**Implementation Notes:**
- Each chapter is checked like a lesson of its own, one after the other, with a folder for its pictures. Its place says which one, such as `chapter 1 (block), step 2, picture`.
- The page in which the overview is looked at lists the questions of its chapters, because they take room from the picture, and does not hold the chapters. Considered: the whole page. A scene that breaks in one chapter would then hide everything else.
- What is half-written is named, and the other lessons are checked all the same. A chapter whose id is taken is looked at only once that is fixed: two would share a folder.
- A sheet is at most 2100 pixels tall at a width of 1600. The next one is called `sentences.dark-2.png`, and the command names every one.
- `listen` goes through the chapters too.

### Story 5: A chapter arrives while the page is open

**Status:** Done

- [x] `unfoldly grow` adds chapters to the open page. The sentence that is being told goes on, and the reader sees that something new is there.
- [x] A question asked in a chapter carries the parts and controls of that chapter.
- [x] Opening a chapter does not count as closing the page. If the page is closed during the building, the file has the chapter afterwards all the same.
- [x] Only the session can add a chapter: the command needs its key.

**Implementation Notes:**
- `unfoldly grow <lesson>` builds the page again and tells the server that has it open. The server takes nothing from the command: it reads the file again that it was opened with. A closed page, or another one that was opened last, is said as such.
- The scenes are a script of their own in the page. The open page runs the one of the newly built page and takes only the new chapters from it, so what is being told goes on. Considered: loading the page again.
- The page reports whether it could take them. When a scene breaks, it stays as it was, the server goes back to the page before, and `grow` says so.
- What has arrived stands under "New" until the reader opens it or goes on in the overview, also while something is told and inside another chapter. Afterwards it stands with the others at the end.
- A chapter opened from inside another one leads back to that one, at the place it was left. Its button says so.
- A question carries the id, parts and controls of its lesson. An answer belongs to the lesson of the question the session took last. Elsewhere it is told without its picture.
- A file that lacks a chapter the open page has is refused: two `grow` at the same time could otherwise take one away. Lessons the reader has already are not exchanged while the page is open.

### Story 6: The command makes chapters

**Status:** Done

- [x] "In detail" gives an overview that opens as soon as it is ready, and then usually up to five chapters that are built side by side and appear on the page.
- [x] An answer offers a chapter only when the picture cannot show it. After a yes it is built and appears, and meanwhile questions are answered.
- [x] Building because of a question is allowed for exactly this case and after a yes. The instructions and `SECURITY.md` say so.
- [x] Two dry runs with a real session: a large topic in detail, and a chapter out of a question, with another question asked during the building. The time and what the building costs are recorded.
- [x] README and version say what is new.

**Implementation Notes:**
- `references/chapters.md` holds everything about chapters: what becomes one, the three occasions (a large topic in detail, a question on the page after a yes, a wish in the chat), the task of the agent that makes one, and how it gets onto the page.
- "In detail", "in depth", "teach me" and "how exactly" ask for chapters when the topic is large. One mechanism in detail stays a lesson of 6 to 7 steps, and so does an exam or work without a word about depth.
- The agents start as soon as the text of the overview is spoken, while its picture is still being drawn. Considered: only once the page is open, which would let the reader wait about four minutes longer.
- A fresh agent makes a chapter, never a copy of the session. Its task says that nothing it knows about the reader goes into the chapter or a search, because it is started with the reader's own instructions.
- A yes on the page is needed also when the reader asks for a chapter by themselves. It keeps the exception narrow, and they learn how long it takes.
- Building and `grow` refuse chapters that do not fit their lesson, and name why.
- **First dry run**, "Wie funktioniert das Immunsystem, im Detail? Für mich, aus Neugier.": no question, the page opened after 7:30 minutes, and four chapters were on it after 9:35, 10:58, 11:58 and 13:17. A question inside a chapter was answered after 11 seconds. 209,000 tokens written, of them 31,000 to 50,000 for each chapter, 816,000 newly read, and 10.4 million read from the cache.
- **Second dry run**, "Warum ist der Himmel blau?": the page opened after 3:55. A question about the eye was answered after 14 seconds with the offer of a chapter, which was on the page 7:02 minutes after the yes. Another question meanwhile was answered after 7 seconds. 54,000 tokens written, 28,000 of them for the chapter, 258,000 newly read, 3.9 million from the cache.

### Story 7: The lesson knows its reader and the purpose

**Status:** Done

Built after Story 1.

- [x] A large topic gets one round of questions: for whom and what for, and how deep. What the request already says is not asked.
- [x] A small question gets none. The first sentence to the reader says what is assumed, so that they can correct it.
- [x] The purpose changes the lesson: for an exam the terms one has to know and typical exam questions at the end, for work the figures, the pros and cons and what follows for the decision, for somebody else their situation, their words and what they know.
- [x] For the reader themselves the session uses what it knows about them. Nothing personal gets onto the page, because it may be passed on.
- [x] Fresh agents that know only the instructions behave this way in a dry run of each case, and two lessons on the same topic for two purposes differ in what they say.

**Implementation Notes:**
- Dry runs with fresh agents, eleven in three rounds, the last wording changed once more after them. A large topic (the stock market, the climate, the energy of the body) got one round with both questions, "in detail" only the one about reader and purpose, "for my daughter, 14" only the one about depth. Cats, the sky and photosynthesis for an exam got none, and the first message said what is assumed.
- "How does a heat pump work?" was built twice, for an exam and for a proposal at work, about 7 minutes each. The first explains evaporator, condenser and the coefficient of performance and asks what an exam asks. The second counts kilowatt-hours and ends with the water temperature the decision depends on. Its reader had given a name, an employer and a building, and none of it is in the file.
- The page file carries every field of a lesson, also those nobody sees. So the rule about private details is about the lesson and the scene, not about what the page shows.
- Naming a person answers "for whom and what for". When there is a purpose as well, it decides what is told, and the person decides the opening and the words.
- A lesson for an exam or for work has 6 or 7 steps when nobody asked for less: with 5, its heart went into the prepared questions.
- A topic counts as large when somebody could want only one of its parts. Considered: whether one picture can answer it. Every large topic has an overview in one picture, so that made none large.

### Story 8: The reader can try it out

**Status:** Done

Built last, so that it works in chapters too.

- [x] A sentence can hand one control of the picture to the reader, with a question. The picture follows at once, by mouse, finger and keyboard, on a phone too, and offline. Going on in the lesson puts the picture back.
- [x] A question asked meanwhile carries what the reader has set.
- [x] `check` names a control the scene does not have, a missing question, more than one in a step, and one that changes nothing in the picture.
- [x] The instructions say when it helps the understanding and when to leave it out.
- [x] In dry runs a topic where trying shows the answer gets one, and a topic where it does not gets none.

**Implementation Notes:**
- A sentence has `try: { control, from, to, step }`. The question is the sentence itself, so it is spoken and there is one text. Considered: a field of its own for the question.
- Only the last sentence of a step hands over, and only when another step follows, which begins with the answer. So nobody talks on while the reader tries, and whoever has not found it is told. Not in a prepared question, which gives its answer itself, and not in an answer from the session, which nobody has checked.
- It is the slider of the browser, below the text. It keeps its room from the beginning of the step, so that the picture does not jump. Mouse, finger and arrow keys come with it.
- What the reader changes lies over the picture of the lesson and is gone when they go on. After a question or a chapter they go on trying where they were.
- `check` goes through the picture from one end to the other, at every step of the control or at 18 values, and leaves four of them as pictures. It names a control without effect, what is cut off or not explained on the way, and a picture that does not begin within the range. It asks the author each time whether trying shows more than watching.
- The example of the instructions has no control to try, so that nobody copies one out of habit.
- **Five dry runs** up to the text of the lesson, by agents that were not told about trying: a seesaw and the most economical speed of an aircraft got one, the blue sky, a zip and rain got none, each with the reason from the instructions.
- **Two dry runs with a real session:** "Wie kann ein kleines Kind einen Erwachsenen auf der Wippe hochheben?" opened after 3:04 minutes with "Schieb ihn selbst: Ab wo hebt ihn das Kind hoch?", and the board tips at a quarter of the way. A question while trying was answered after 8 seconds, about the place the reader had chosen. "Why does a mirror swap left and right but not up and down?" opened after 3:36 minutes and has none. About 18,000 and 20,000 tokens written.

## Open for the owner

- When to push and release.
