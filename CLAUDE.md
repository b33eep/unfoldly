# unfoldly

A Claude Code plugin: one command turns a topic into a calm page with one growing picture, a voice and a place to ask.

- **Plan and decisions:** `docs/records/001-unfoldly.md`. Read it before any work.
- **Tech Stack:** JavaScript (ES modules, Node 24), HTML, CSS, Three.js, esbuild
- **Language of the repository:** English. Lessons are in the language of the reader.
- **Before every command:** use Node 24 (`.nvmrc`), for example `nvm use`.
- **Never in this repository:** names of real people, customers or companies as examples, local paths, private hosts, mail addresses. It may become public.
- **Never push or publish.** The owner does.

## Commands

| Command | What it does |
|---|---|
| `npm ci --ignore-scripts` | Installs the dependencies |
| `npm test` | Fast tests, no browser, no voice |
| `npm run test:browser` | Opens the lesson in Chrome with real voices, pictures land in `shots/` |
| `npm run proof` | Everything: linter, tests, building and listening to the lessons, browser tests. About 50 seconds |
| `node src/cli.js` | Lists `build`, `listen`, `open`, `wait` and `send` |
| `node src/cli.js listen <lesson>` | Speaks every sentence and names those the voice says wrong |

## Where things are

| Folder | What is in it |
|---|---|
| `src/build` | Turns a lesson into one HTML file |
| `src/player` | The page: telling, asking, microphone |
| `src/speech` | Voice and hearing, both on this machine |
| `src/live` | Local server and connection between page and session |
| `languages/<code>` | Everything that depends on a language |
| `lessons/<name>` | A scene and one lesson file per language. A scene imports `three` and `unfoldly/drawing` and gets its words from the lesson |
| `vendor/visualize` | The drawing engine, never edited here |

## Current Status

| Story | Status |
|---|---|
| 1 The plugin builds a lesson on its own | Done |
| 2 Languages are data, English and German ship | Done |
| 3 A check says whether a lesson is good enough to show | Pending |
| 4 One command from topic to open page | Pending |
| 5 Three different topics prove the pictures | Pending |
| 6 It runs on Windows, and a stranger can use it | Pending |
