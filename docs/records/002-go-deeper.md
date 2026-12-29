# Record 002: Go deeper where the reader wants to

## Status

In Progress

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

- **Chapters.** A lesson can name others: `deeper: [{ question, step, lesson: "./attention/en.mjs" }]`. The list is flat, a chapter has none itself, and there are five at most. Each is a normal lesson with its own scene, voices and sources.
- **One file.** The page holds the overview and all chapters, and works offline as before. It is built again when one is added. Spoken sentences are kept, so that is quick.
- **On the page** they stand at the end of the overview, like the prepared questions, and each leads back to the place it was opened from. No new button.
- **Three ways to get there:** the request says it ("in detail"); a question on the page gets a fuller answer at once; an answer offers a chapter when the picture cannot show it, and it is built only after a yes.
- **One question before the work, when the depth is unclear.** A large topic without a word about depth gets one question with choices that name time and use. A small question or a request that says how deep gets none.
- **Building happens beside the session**, so that it can go on answering. One chapter at a time for a question on the page, and the same wish is not built twice.
- **A step has at most 160 letters and a lesson at most 7 steps.** How much a reader knows already is separate from how long the lesson is.

### Seams

`buildLesson`, `createLessonServer`, `checkLesson` and the open page in Chrome (`browserPage`). They were agreed for the first plan and are enough here. The instructions are tried with fresh agents that know nothing else.

## Out of Scope

- A button "deeper", chapters within chapters, a display of progress.
- Building chapters ahead that nobody asked for.
- Linked pages, a website, accounts.

## Stories

### Story 1: Ask for detail and get it at once

**Status:** Pending

- [ ] Asked for more detail on the page, a session answers with up to five short sentences (about 240 letters) and changes the picture along with them. Other answers stay at one to three.
- [ ] A large topic without a word about depth gets one question with choices that name the time and the use. "Why is the sky blue?" and "… in detail" get none.
- [ ] The instructions keep length and prior knowledge apart, end at 7 steps, say what stays and what leaves when a picture gets full, and how to cite a calculation of one's own.
- [ ] Fresh agents that know only the instructions behave this way in a dry run of each case.

### Story 2: Nothing is cut off on a phone

**Status:** Pending

- [ ] A scene with a wide frame shows its whole width on a phone. The engine stops zooming out at 0.45, and it is not edited.
- [ ] `check` names a picture that does not fit into the page, for each size it looks at.

### Story 3: One page holds several lessons

**Status:** Pending

- [ ] A lesson with two chapters builds into one file with all scenes, voices and sources, and works offline.
- [ ] The chapters stand at the end of the overview. Opening one, going through it and coming back leads to the place it was opened from, also on a phone.
- [ ] A lesson without chapters builds and behaves as before.

### Story 4: The check knows chapters

**Status:** Pending

- [ ] `check` checks every chapter, and names a missing file, another language, two chapters with the same id, a step that does not exist, a chapter with chapters and more than five.
- [ ] The sheets stay readable: a sheet never gets taller than it is easy to look at, whatever the number of steps.

### Story 5: A chapter arrives while the page is open

**Status:** Pending

- [ ] `unfoldly grow` adds chapters to the open page. The sentence that is being told goes on, and the reader sees that something new is there.
- [ ] A question asked in a chapter carries the parts and controls of that chapter.
- [ ] Opening a chapter does not count as closing the page. If the page is closed during the building, the file has the chapter afterwards all the same.
- [ ] Only the session can add a chapter: the command needs its key.

### Story 6: The command makes chapters

**Status:** Pending

- [ ] "In detail" gives an overview that opens as soon as it is ready, and then up to five chapters that are built side by side and appear on the page.
- [ ] An answer offers a chapter only when the picture cannot show it. After a yes it is built and appears, and meanwhile questions are answered.
- [ ] Building because of a question is allowed for exactly this case and after a yes. The instructions and `SECURITY.md` say so.
- [ ] Two dry runs with a real session: a large topic in detail, and a chapter out of a question, with another question asked during the building. The time and what the building costs are recorded.
- [ ] README and version say what is new.

## Open for the owner

- When to push and release.
