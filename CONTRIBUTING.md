# Contributing

## Set up

You need Node 24, Google Chrome, and about 1 GB for the voice and hearing models, which come with the first run.

```bash
nvm use
npm ci --ignore-scripts
npm test
```

| Command | What it does |
|---|---|
| `npm test` | Fast tests, without browser and voice |
| `npm run lint` | The linter |
| `npm run test:browser` | Opens a lesson in Chrome with real voices. Pictures land in `shots/` |
| `npm run listen:lessons` | Speaks every sentence of the lessons here, turns it back into text, and compares |
| `npm run proof` | All of it. About three minutes |

Run what your change touches, and `npm run proof` before you hand it in. The browser tests have time limits: on a busy machine they can fail for that reason alone.

To try the command `/unfoldly` with your changes, start `claude --plugin-dir <this folder>`.

`CLAUDE.md` says which folder holds what. `docs/records/001-unfoldly.md` says why things are the way they are, and which traps were already met. Read it before a larger change.

## Rules

- The repository is in English. Lessons are in the language of their reader.
- No names of real people, customers or companies as examples, no paths of your own machine, no private hosts or addresses. Invent examples.
- The page stays calm. A new button needs a strong reason.
- A new behaviour comes with a test that shows it. Test what somebody can observe from outside.
- It has to run on macOS, Windows and Linux. A command that only one system has needs an alternative for the others.
- `vendor/visualize` is never edited here.
- Whatever is new and made by somebody else is named in `NOTICE`, with its license.
- A change leaves the version and `CHANGELOG.md` alone, and its pull request says what it changes for users. A [release](#a-release) writes both.
- Commit messages follow `type(scope): what it does`, such as `fix(player): keep the pause after a question`.

## A release

`claude plugin update` compares version numbers, so users get a change only with a higher version. A release is a pull request of its own, once everything for it is merged:

1. Choose the version by [Semantic Versioning](https://semver.org/) and write it into `.claude-plugin/plugin.json`. `npm version <version> --no-git-tag-version` writes it into the two files of npm.
2. Add its section on top of `CHANGELOG.md`, with the day: what changes for users, one or two sentences each, under `Added`, `Changed` or `Fixed`, with the pull request it came with. What users do not notice stays out.
3. `npm run proof`, then the pull request `chore(release): unfoldly X.Y.Z`.
4. Once it is merged, tag that commit on `main`:

   ```bash
   git switch main && git pull
   git tag vX.Y.Z && git push origin vX.Y.Z
   ```

   The tag starts `.github/workflows/release.yml`. It compares the tag with the version, and publishes a release on GitHub with the section of the changelog as its notes.

## A new language

1. Copy `languages/en` to a folder with the code of your language, such as `languages/fr`, and set `code` in its `index.js`.
2. Set `speechModel` to a language of [Pocket TTS](https://github.com/kyutai-labs/pocket-tts) (besides English and German it speaks French, Italian, Spanish, Portuguese and Dutch), and choose a female and a male voice. Check the license of the recordings behind a voice: some may not be
   used commercially. Name it in `credits` and in `NOTICE`.
3. Translate `texts`. They are all the page says by itself.
4. Write `speech.js`: how numbers, years, units and abbreviations are spoken. The speech model drops digits and misreads short forms, so everything becomes words. `languages/de/speech.js`
   is the example for a language that needs a lot of this.
5. Write `claims.js`: how your language writes amounts in words, and the short forms everybody knows. The check of a lesson uses it.
6. Add tests like `test/german-speech.test.js`, with numbers, years, decimals, units and abbreviations.
7. Write a lesson in the language, for example `test/lessons/ontology/fr.mjs`, and run `node src/start.js listen` on it until every sentence comes back as it was written.
   The hearing model knows 25 European languages. For others this last step does not work yet.

A language that lacks a part is refused with the names of what is missing.

## A new scene or lesson

[`skills/unfoldly/example`](skills/unfoldly/example) is the smallest complete one, [`skills/unfoldly/example/flat`](skills/unfoldly/example/flat) the smallest with a flat picture, and [`skills/unfoldly/example/tour`](skills/unfoldly/example/tour) a small tour.
[`picture.md`](skills/unfoldly/references/picture.md) and [`flat.md`](skills/unfoldly/references/flat.md) describe how a scene is drawn, [`story.md`](skills/unfoldly/references/story.md) how a lesson is told, [`tour.md`](skills/unfoldly/references/tour.md) and [`tour-chapter.md`](skills/unfoldly/references/tour-chapter.md) how a tour is made, and [`facts.md`](skills/unfoldly/references/facts.md) which sources it needs.

Then run `node src/start.js check <lesson>`. It has to end without problems. Look at its pictures too, since it cannot judge them.

When a lesson the command made turns out badly, the best fix is a rule in `skills/unfoldly`, because it helps every later lesson.
