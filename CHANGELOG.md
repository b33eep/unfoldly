# Changelog

What each version changes for the people who use it. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), the numbers follow
[Semantic Versioning](https://semver.org/). How a release is made stands in [CONTRIBUTING.md](CONTRIBUTING.md#a-release).

## [0.3.0] - 2026-12-30

### Added

- **A guided tour for a large topic.** Ask for one "in detail", start the page once and listen: a voice leads through all chapters by itself, with a picture of its own for each scene. A list shows where you are and takes you anywhere. You choose between
  all of it and only the most important, see how long it takes, and set the speed ([#5](https://github.com/b33eep/unfoldly/pull/5)).
- **It opens with the first chapter.** The others arrive while you listen, and corrected ones take the place of the old ([#5](https://github.com/b33eep/unfoldly/pull/5)).
- **Ask and try things out in a tour.** It stops for your question or your hand on a slider or a button, and goes on where it stopped ([#5](https://github.com/b33eep/unfoldly/pull/5)).
- **Flat pictures** where they show more than 3D: a table, a comparison, a curve, something cut open from the side ([#5](https://github.com/b33eep/unfoldly/pull/5)).
- **A page from your own documents.** Name a file or a folder in the request, and the tour or the short page is made from it. The sources button shows for each sentence which file it is from, Claude is told to let nothing from it get into a search on the web, and the start of the page says that it has to be looked through before it is passed on ([#5](https://github.com/b33eep/unfoldly/pull/5)).
- **Where a sentence is from.** The sources button now begins with the source of what is told and shown at that moment, on every page ([#5](https://github.com/b33eep/unfoldly/pull/5)).
- **A page without a session says how one can ask.** Opened from its file or from a website, it has no question field, and now a line stands in its place ([#5](https://github.com/b33eep/unfoldly/pull/5)).
- For authors: `check` and `listen` take a tour or, with `--chapter`, one of its chapters. `check` also names texts that lie on each other or are too small for a phone, and asks about sentences that repeat what another chapter has said ([#5](https://github.com/b33eep/unfoldly/pull/5)).

### Changed

- A large topic "in detail" is no longer an overview with chapters to choose from. Pages you have already keep what they are. A question on a short page can still become a chapter, after your yes ([#5](https://github.com/b33eep/unfoldly/pull/5)).

## [0.2.0] - 2026-12-30

### Added

- **Chapters.** A large topic "in detail" opens as an overview, and chapters with pictures of their own arrive on the open page. When a question needs a picture the page does not have, Claude offers a chapter
  about it and makes it after your yes ([#2](https://github.com/b33eep/unfoldly/pull/2)).
- **Try it yourself.** Where that shows more than watching, a sentence hands you one control of the picture ([#2](https://github.com/b33eep/unfoldly/pull/2)).
- **One round of questions** before a large topic: for whom and what for, and how deep. An exam, a decision at work or somebody else gets another lesson than curiosity does
  ([#2](https://github.com/b33eep/unfoldly/pull/2)).
- For authors: `grow` brings new chapters onto the open page. `check` looks at every chapter, names pictures that are cut off, and goes through what a reader can try
  ([#2](https://github.com/b33eep/unfoldly/pull/2)).

### Changed

- Asked for more detail on the page, Claude answers in up to five sentences, and the picture changes with them ([#2](https://github.com/b33eep/unfoldly/pull/2)).
- "In detail" no longer makes one long lesson: seven steps are usually the most ([#2](https://github.com/b33eep/unfoldly/pull/2)).

### Fixed

- On a phone the whole picture is visible, also a wide one ([#2](https://github.com/b33eep/unfoldly/pull/2)).

## [0.1.0] - 2026-12-29

### Added

- `/unfoldly <topic>` researches a topic, draws one picture that grows sentence by sentence, tells it with a voice, and answers your questions on the page
  ([#1](https://github.com/b33eep/unfoldly/pull/1)).
- English and German, on macOS, Windows and Linux. Voice and hearing run on your own machine ([#1](https://github.com/b33eep/unfoldly/pull/1)).
