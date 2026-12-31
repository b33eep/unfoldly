# unfoldly

Ask how something works, and watch it explained. A Claude Code plugin: one command turns a topic into a calm page with one growing picture, a voice and a place to ask.

- **Plan and decisions:** `docs/records/001-unfoldly.md` for the first version, `docs/records/002-go-deeper.md` for detail, chapters and trying things out, `docs/records/003-guided-tour.md` for tours. Read them before any work.
- **Tech Stack:** JavaScript (ES modules, Node 24), HTML, CSS, Three.js, esbuild
- **Language of the repository:** English. Lessons are in the language of the reader.
- **Before every command:** use Node 24 (`.nvmrc`), for example `nvm use`.
- **Never in this repository:** names of real people, customers or companies as examples, local paths, private hosts, mail addresses. It is public.
- **Never push or publish.** The owner does.

## Commands

| Command | What it does |
|---|---|
| `npm ci --ignore-scripts` | Installs the dependencies |
| `npm test` | Fast tests, no browser, no voice |
| `npm run test:browser` | Opens the lesson in Chrome with real voices, pictures land in `shots/` |
| `npm run proof` | Everything: linter, tests, building and listening to the lessons, browser tests. About four minutes. The browser checks need a machine that is not busy: when several run into a time limit, look at the load and run them again |
| `node src/cli.js` | Lists `build`, `grow`, `listen`, `check`, `open`, `wait` and `send` |
| `node src/cli.js check <lesson>` | Names what keeps a lesson from being shown, asks what only its author can judge, and leaves pictures of every step (dark, light, on a phone) and of every sentence. 10 to 20 seconds for the lesson and for each of its chapters, needs Chrome. A tour is checked the same way, `--chapter <id>` checks one of its chapters alone |
| `node src/cli.js listen <lesson>` | Speaks every sentence, those of its chapters too, and names those the voice says wrong. A tour or, with `--chapter <id>`, one of its chapters too |

## Where things are

| Folder | What is in it |
|---|---|
| `src/build` | Turns a lesson and its chapters into one HTML file |
| `src/player` | The two pages, `lesson` and `tour`, each with its `.html`, `.css` and `.js`, and what they share: telling, the picture, asking, microphone |
| `src/tour.js` | A tour: a file that names chapters, each a file with scenes. `buildLesson` takes it like a lesson. The smallest is in `test/fixtures/tour`, one with everything a real one has in `skills/unfoldly/example/tour` |
| `src/own-material.js` | A page made from documents of one's own: a source that is a `file`, and the mark `isFromOwnMaterial` |
| `src/speech` | Voice and hearing, both on this machine |
| `src/check` | Says whether a lesson is good enough to show |
| `src/drawing` | What every scene has in common: `unfoldly/scene` for 3D, `unfoldly/flat` for flat ones in HTML and SVG, and `unfoldly/drawing`, the vendored engine with a limit of its own |
| `src/start.js` | What the plugin calls: finds a new Node, installs what is missing, runs `src/cli.js` |
| `src/system.js` | Everything that differs between macOS, Windows and Linux |
| `.github/workflows` | Builds, hears and checks a lesson on all three systems. Runs for every pull request |
| `CHANGELOG.md`, `scripts/release-notes.js` | What each version changes, and how a tag becomes a release. "A release" in `CONTRIBUTING.md` says how |
| `skills/unfoldly` | The command `/unfoldly`: its instructions, and three small complete examples: a lesson in 3D, one that is flat, and a tour |
| `src/live` | Local server and connection between page and session |
| `languages/<code>` | Everything that depends on a language |
| `test/lessons/<name>` | The lesson the tests and `npm run proof` use, in every language with a voice. A scene and one lesson file per language. A scene in 3D imports `three` and `unfoldly/drawing`, gets its words from the lesson, and exports `mount`, `frame` and `controls`, a list of the names a lesson can change |
| `vendor/visualize` | The drawing engine, never edited here |

## Current Status

| Story | Status |
|---|---|
| 1 The plugin builds a lesson on its own | Done |
| 2 Languages are data, English and German ship | Done |
| 3 A check says whether a lesson is good enough to show | Done |
| 4 One command from topic to open page | Done |
| 5 Three different topics prove the pictures | Done |
| 6 It runs on Windows, and a stranger can use it | Done |

**Record 002, go deeper**, in the order they are built

| Story | Status |
|---|---|
| 1 Ask for detail and get it at once | Done |
| 7 The lesson knows its reader and the purpose | Done |
| 2 Nothing is cut off on a phone | Done |
| 3 One page holds several lessons | Done |
| 4 The check knows chapters | Done |
| 5 A chapter arrives while the page is open | Done |
| 6 The command makes chapters | Done |
| 8 The reader can try it out | Done |

**Record 003, a guided tour for large topics** (`docs/records/003-guided-tour.md`). After story 1 the owner decided that it goes on

| Story | Status |
|---|---|
| 1 A trial shows whether a command can make a good tour | Done |
| 2 A scene can be flat | Done |
| 3 The tour leads through a topic by itself | Done |
| 4 The reader can ask and try things out in a tour | Done |
| 5 The check knows tours and flat scenes | Done |
| 6 Chapters arrive while the reader listens | Done |
| 7 `/unfoldly` makes tours | Done |
| 8 A tour can be made from material of one's own | Done |
