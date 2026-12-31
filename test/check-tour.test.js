import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { after, before, test } from "node:test";
import { checkLesson } from "../src/check/check-lesson.js";
import { tourCopy } from "./fixtures/tour-copy.js";

let folder;
before(async () => { folder = await mkdtemp(join(tmpdir(), "unfoldly-check-tour-")); });
after(() => rm(folder, { recursive: true, force: true }));

const inLines = (found) => found.map(({ place, message }) => `${place}: ${message}`);

/** Checks a copy of the tour. `sees(chapter)` stands in for Chrome and says what is in the pictures of a chapter. The real one is tested in browser-tests/. */
async function check(change, { sees = () => ({}), onlyChapter } = {}) {
  const tourFile = typeof change === "string" ? change : await tourCopy(change, { folder });
  const looked = [];
  const look = async (chapter, { picturesFolder }) => {
    looked.push(relative("out", picturesFolder));
    return { errors: [], images: [], pictures: [], textsInPictures: [], ...sees(chapter) };
  };
  const { problems, questions } = await checkLesson(tourFile, { outFolder: "out", look, compare: async () => [], onlyChapter });
  return { problems: inLines(problems), questions: inLines(questions), looked };
}
const problemsOf = async (change, options) => (await check(change, options)).problems;
const questionsOf = async (change, options) => (await check(change, options)).questions;

test("a chapter that is missing or half-written is named, and the others are checked all the same", async () => {
  const tour = await tourCopy((_, { cloud, spring }) => {
    cloud.scenes[1].sentences = "One drop runs away.";
    spring.scenes[0].sentences[1].focus = ["glass"];
  }, { folder });
  await rm(join(dirname(tour), "ground.mjs"));
  const { problems, looked } = await check(tour);
  assert.deepEqual(problems, [
    "chapter 1 (cloud), scene 2: It has no sentences.",
    'chapter 2 (ground): There is no file "./ground.mjs".',
    'chapter 3 (spring), scene 1, sentence 2: focus names "glass", which is not one of the parts.',
  ]);
  assert.deepEqual(looked, [join("spring-water.en.pictures", "spring")]);

  await writeFile(join(dirname(tour), "ground.mjs"), "export default { scenes: [");
  assert.match((await problemsOf(tour))[1], /^chapter 2 \(ground\): It cannot be read: /);
});

test("a sentence nobody can read is named with its place", async () => {
  assert.deepEqual(await problemsOf((_, { cloud }) => { cloud.scenes[0].sentences[0].focus = "cloud"; }), ["chapter 1 (cloud), scene 1, sentence 1: focus has to be a list of parts."]);
});

test("ids that are taken are named, and the pictures of the first chapter stay", async () => {
  const { problems, looked } = await check((tour, { ground }) => {
    tour.chapters[2].id = "cloud";
    ground.scenes[1].id = "stone";
  });
  assert.deepEqual(problems, ["chapter 2 (ground), scene 2: Its id is taken by scene 1.", "chapter 3 (cloud): Its id is taken by chapter 1."]);
  assert.deepEqual(looked, [join("spring-water.en.pictures", "cloud")]);
});

test("a short way without a chapter is named", async () => {
  const EMPTY = "tour: The short way is empty. Mark the chapters it needs with inShortWay: true.";
  assert.deepEqual(await problemsOf((tour) => tour.chapters.forEach((chapter) => { delete chapter.inShortWay; })), [EMPTY]);
  assert.deepEqual(await problemsOf((tour) => { tour.chapters[0].inShortWay = false; }), []);
});

test("what the tour itself lacks is named", async () => {
  assert.deepEqual(await problemsOf((tour) => { delete tour.title; tour.chapters = []; }), ["tour: It has no title.", "tour: It has no chapters."]);
});

test("a chapter that is still being made is named in the whole tour, and can be checked alone", async () => {
  const change = (tour, { ground }) => {
    Object.assign(tour.chapters[1], { isBeingMade: true, minutes: 2 });
    tour.title = "Where 40 springs get their water";
    ground.scenes[0].sentences[0] = { text: "There are 40 springs.", source: "A book about stones", focus: ["lava"] };
  };
  const whole = await check(change);
  assert.deepEqual(whole.problems, ["chapter 2 (ground): It is marked with isBeingMade. Take that away once it is ready."]);
  assert.deepEqual(whole.looked, ["cloud", "spring"].map((id) => join("spring-water.en.pictures", id)));
  assert.deepEqual(await problemsOf(change, { onlyChapter: "ground" }), ['chapter 2 (ground), scene 1, sentence 1: focus names "lava", which is not one of the parts.']);
});

test("one chapter can be checked alone, whatever the others are like", async () => {
  const change = (tour, { cloud, ground }) => {
    tour.chapters[2].file = "./missing.mjs";
    tour.chapters[0].inShortWay = false;
    cloud.scenes = [];
    ground.scenes[1].start = { depth: 2 };
  };
  const { problems, looked } = await check(change, { onlyChapter: "ground" });
  assert.deepEqual(problems, ['chapter 2 (ground), scene 2, start: show sets "depth", which is not one of the controls.']);
  assert.deepEqual(looked, [join("spring-water.en.pictures", "ground")]);
  await assert.rejects(check(change, { onlyChapter: "sea" }), { message: 'The tour has no chapter "sea". It has: cloud, ground, spring.' });
});

test("parts and controls belong to a scene, not to its chapter", async () => {
  assert.deepEqual(await problemsOf((_, { cloud: { scenes: [drops, ways] } }) => {
    ways.sentences[0].focus = ["hill"];
    drops.sentences[2].try = { control: "wind", from: 0, to: 2 };
    drops.sentences[2].text = "Where do they stay?";
  }), [
    'chapter 1 (cloud), scene 2, sentence 1: focus names "hill", which is not one of the parts.',
    'chapter 1 (cloud), scene 1, sentence 3: try names "wind", which is not one of the controls.',
  ]);
});

test("every chapter explains its own short forms, because a reader can begin with it", async () => {
  const explained = (tour, { cloud }) => {
    cloud.abbreviations = { PVC: "a kind of plastic" };
    cloud.scenes[1].sentences[1].text = "One runs down a pipe of PVC, a kind of plastic.";
  };
  assert.deepEqual(await problemsOf(explained), []);
  assert.deepEqual(await problemsOf((tour, chapters) => {
    explained(tour, chapters);
    chapters.spring.scenes[0].title = "A tap of PVC";
  }), ['chapter 3 (spring), scene 1, title: "PVC" is not explained. Say what it means when it first appears, and put those words under abbreviations.']);
  assert.deepEqual(await problemsOf((tour, chapters) => {
    explained(tour, chapters);
    chapters.cloud.scenes[0].sentences[0].text = "It rains on PVC.";
  }), ['chapter 1 (cloud), scene 1, sentence 1: "PVC" stands here before "a kind of plastic" has been said.']);
});

test("short forms and numbers in the picture of a scene and on its buttons are read too", async () => {
  const change = (_, { cloud: { scenes: [, ways] } }) => {
    ways.sentences[0] = { text: "Which way does it take?", try: { control: "view", choices: [{ value: 1, label: "GPU" }, { value: 2, label: "Down" }] } };
  };
  const sees = ({ id }) => ({ textsInPictures: id === "cloud" ? [{ scene: 0, texts: [] }, { scene: 1, texts: ["40 drops"] }] : [] });
  assert.deepEqual(await problemsOf(change, { sees }), [
    'chapter 1 (cloud), scene 2, sentence 1, button: "GPU" is not explained. Say what it means when it first appears, and put those words under abbreviations.',
    'chapter 1 (cloud), scene 2, picture: "40" has no source. Say it in a sentence that has one, name one for the whole picture under pictureSource, or put the words under invented if they are made up, under names if they are a name.',
  ]);
  const withSource = (source) => (tour, { cloud }) => { cloud.scenes[1].pictureSource = source; };
  assert.deepEqual(await problemsOf(withSource("A book about rain"), { sees }), []);
  const twoTexts = () => ({ textsInPictures: [{ scene: 1, texts: ["40 drops", "50 drops"] }] });
  assert.deepEqual(await problemsOf(withSource("A leaflet"), { sees: twoTexts, onlyChapter: "cloud" }), ['chapter 1 (cloud), scene 2, picture: "A leaflet" is not the title of one of the sources.']);
});

test("the title of a tour is read, and any chapter can have the source and the words for it", async () => {
  const withTitle = (tour) => { tour.title = "Where 40 springs get their water"; tour.subtitle = "The way of H2O to a glass."; };
  assert.deepEqual(await problemsOf(withTitle), [
    'subtitle: "H2O" is not explained. Say what it means when it first appears, and put those words under abbreviations.',
    'title: "40" has no source. Say it in a sentence that has one, or put the words under invented if they are made up, under names if they are a name.',
  ]);
  assert.deepEqual(await problemsOf((tour, { cloud, ground }) => {
    withTitle(tour);
    cloud.abbreviations = { H2O: "water" };
    cloud.scenes[0].sentences[0].text = "It rains water, H2O.";
    ground.scenes[0].sentences[0] = { text: "There are 40 springs.", source: "A book about stones" };
  }), []);
});

test("a short form in the title is held against the words of the first chapter that explains it", async () => {
  assert.deepEqual(await problemsOf((tour, { cloud, ground }) => {
    tour.title = "Where H2O comes from";
    cloud.abbreviations = { H2O: "water" };
    cloud.scenes[0].sentences[0].text = "It rains water, H2O.";
    ground.abbreviations = { H2O: "pure water" };
    ground.scenes[0].sentences[0].text = "Here is H2O, pure water.";
  }), []);
});

test("what is doubtful about the title is asked, and nothing is said about it before every chapter can be read", async () => {
  const change = (tour, { ground }) => {
    tour.title = "Three springs, 40 days and an N";
    ground.scenes[0].sentences[0] = { text: "It is 40 meters deep.", source: "A book about stones" };
  };
  const { problems, questions } = await check(change);
  assert.deepEqual(problems, []);
  assert.deepEqual(questions.filter((question) => question.startsWith("title")), [
    'title: "Three" has no source. Is it a claim, or does it count what the picture shows?',
    'title: "40 days" is not what chapter 2 (ground), scene 1, sentence 1 says with its source ("40 meters"). Is this number covered?',
    'title: "N" is not explained. Does every reader know it?',
  ]);
  const withGap = await check((tour, chapters) => { change(tour, chapters); chapters.ground.scenes[0].sentences[0].text = ""; });
  assert.deepEqual(withGap.problems, ["chapter 2 (ground), scene 1: Sentence 1 has no text."]);
  assert.deepEqual(withGap.questions.filter((question) => question.startsWith("title")), []);
});

test("a chapter without a source is a question, and a tour without any is a problem", async () => {
  const asked = await questionsOf(() => {});
  assert.ok(asked.includes("chapter 3 (spring), sources: There are none. Does this chapter say only what another one has a source for?"), asked.join("\n"));
  assert.deepEqual(await problemsOf((_, { cloud, ground }) => { cloud.sources = []; ground.sources = []; }), ["tour: None of its chapters names a source."]);
  assert.deepEqual(await problemsOf((_, { cloud }) => { cloud.sources = [{ title: "A book" }]; }), ["chapter 1 (cloud), source 1: It needs a title, and a web address as url or the name of a file as file."]);
});

test("a tour from material of one's own says so once for all its chapters, and carries no path", async () => {
  const change = (more = () => {}) => (tour, chapters) => {
    tour.isFromOwnMaterial = true;
    chapters.ground.sources = [{ title: "Costs of the well", file: "costs.csv", note: "Row 3" }];
    more(tour, chapters);
  };
  assert.deepEqual(await problemsOf(change()), []);
  const forgotten = change((tour) => { delete tour.isFromOwnMaterial; });
  assert.deepEqual(await problemsOf(forgotten), ["tour: A source is a file of one's own. Say so with isFromOwnMaterial: true, and the start of the page says it too."]);
  assert.deepEqual(await problemsOf(forgotten, { onlyChapter: "ground" }), [], "whoever makes one chapter cannot change the tour");
  assert.deepEqual(await problemsOf((tour) => { tour.isFromOwnMaterial = true; }), ["tour: The page is made from material of one's own, and none of its sources names a file."]);
  assert.deepEqual(await problemsOf(change((tour, { cloud }) => { tour.subtitle = "After ~/client/plan.docx."; cloud.scenes[0].title = "Rain in /home/robin/client"; })), [
    'chapter 1 (cloud), scenes: "/home/robin/client" is a path. It would be in the page: say only the name of the file.',
    'tour: "~/client/plan.docx" is a path. It would be in the page: say only the name of the file.',
  ]);
  assert.deepEqual(await problemsOf(change((tour) => { tour.note = "From ~/client."; })), ['tour: "~/client" is a path. It would be in the page: say only the name of the file.'], "whatever is in the file of the tour gets into the page");
  assert.deepEqual(await problemsOf(change((tour, { ground }) => { tour.title = "What costs-2026.csv says"; ground.sources[0].file = "costs-2026.csv"; })), [], "a file has its name in the title, too");
});

test("the author of a whole tour is asked for what was said again in other words, which the check cannot see", async () => {
  const OTHER_WORDS = "tour: Does a chapter say again in other words what another one has said, or something that does not fit it? This check notices only the same words, so read the whole text once.";
  assert.ok((await questionsOf(() => {})).includes(OTHER_WORDS));
  assert.ok(!(await questionsOf(() => {}, { onlyChapter: "cloud" })).includes(OTHER_WORDS));
  assert.ok(!(await questionsOf((tour) => { tour.chapters = tour.chapters.slice(0, 1); })).includes(OTHER_WORDS));
});

test("the author is asked when a chapter says what an earlier one has said", async () => {
  const repeats = (questions) => questions.filter((question) => question.includes("is close to"));
  assert.deepEqual(repeats(await questionsOf(() => {})), []);
  const inChapter = (name) => (_, chapters) => {
    chapters.cloud.scenes[0].sentences[2].text = "The hill soaks up most of the rain like a sponge.";
    chapters[name].scenes.at(-1).sentences.at(-1).text = "Like a sponge, hills had soaked up the rain.";
  };
  assert.deepEqual(repeats(await questionsOf(inChapter("spring"))), [
    'chapter 3 (spring), scene 1, sentence 2: "Like a sponge, hills had soaked up the rain." is close to chapter 1 (cloud), scene 1, sentence 3: "The hill soaks up most of the rain like a sponge." Does the listener need it twice, and do both say the same?',
  ]);
  assert.deepEqual(repeats(await questionsOf(inChapter("cloud"))), [], "within a chapter its author sees it");
  assert.deepEqual(repeats(await questionsOf(inChapter("spring"), { onlyChapter: "spring" })), [], "alone there is nothing to compare it with");
});

/** Lets the reader try something with this sentence of the first scene. */
const withTrial = (trial, sentence = 1) => (_, { cloud: { scenes: [drops] } }) => { Object.assign(drops.sentences[sentence], { text: "Where do they fall?", try: trial }); };

test("any sentence of a scene can let the reader try something, with a slider or with buttons", async () => {
  const choices = [{ value: 0, label: "Sun" }, { value: 1, label: "Rain" }];
  for (const trial of [{ control: "view", from: 0, to: 1 }, { control: "view", choices }]) {
    const { problems, questions } = await check(withTrial(trial));
    assert.deepEqual(problems, []);
    assert.ok(questions.includes('chapter 1 (cloud), scene 1, sentence 2: The reader can change "view" by themselves. Do they find the answer that way, and would they understand less if they only watched it?'), questions.join("\n"));
  }
  const inSteps = (trial) => (tour, chapters) => { withTrial(trial)(tour, chapters); chapters.cloud.scenes[0].sentences[1].text = "Go through it yourself."; };
  const steps = await check(inSteps({ control: "view", choices }));
  assert.deepEqual(steps.problems, [], "buttons can also lead through a process");
  assert.ok(steps.questions.includes("chapter 1 (cloud), scene 1, sentence 2: It hands a control to the reader and asks nothing. Do the buttons lead through a process, or does a question belong here that trying answers?"), steps.questions.join("\n"));
  assert.deepEqual(await problemsOf(inSteps({ control: "view", from: 0, to: 1 })), ["chapter 1 (cloud), scene 1, sentence 2: It hands a control to the reader and asks nothing. Trying has to answer a question."]);
  const atEnd = await questionsOf(withTrial({ control: "view", choices }, 2));
  assert.ok(atEnd.some((question) => question.startsWith("chapter 1 (cloud), scene 1, sentence 3: ") && question.endsWith("The scene ends there: where do they hear the answer?")), atEnd.join("\n"));
  for (const broken of [choices.slice(1), [choices[0], choices[0]], [choices[0], { value: "1", label: "Rain" }], [choices[0], { value: 1 }], "rain"]) {
    const problems = await problemsOf(withTrial({ control: "view", choices: broken }));
    assert.equal(problems.length, 1, JSON.stringify(broken));
    assert.match(problems[0], /^chapter 1 \(cloud\), scene 1, sentence 2: try has to be .* Or it is \{ control, choices: \[\{ value, label \}\] \} for buttons: two or more, each with another number and a text\.$/);
  }
});

const LESS = "Draw less side by side, make the viewBox lower, or say it with fewer words.";

test("what Chrome saw of a scene is compared with what that scene lists", async () => {
  const seen = (scene) => ({ parts: Object.keys(scene.parts), controls: Object.keys(scene.controls), isFlat: true });
  const cut = (telling) => ({ telling, size: "on a phone", edge: "left" });
  assert.deepEqual(await problemsOf(() => {}, {
    onlyChapter: "cloud",
    sees: ({ scenes: [drops, ways] }) => ({
      scenes: [{ ...seen(drops), parts: ["cloud"] }, { ...seen(ways), controls: undefined }],
      images: ["a", "a"],
      cutOff: [{ ...cut("scene 1"), isFlat: true }, cut("scene 2")],
      overlaps: [
        { telling: "scene 1", sentence: 1, size: "in a wide window", texts: ["Rain", "Hill"] }, { telling: "scene 1", sentence: 1, size: "in a wide window", texts: ["Rain", "Cloud"] },
        { telling: "scene 1", size: "on a phone", texts: ["Rain", "Hill"] }, { telling: "scene 2", size: "on a phone", texts: ["Rain", "Hill"] },
      ],
      tooSmall: [["scene 1", "Cloud", 9], ["scene 1", "Hill", 8], ["scene 2", "Cloud", 10]].map(([place, text, letters]) => ({ place, text, letters, look: 2, size: "on a phone", least: 11 })),
    }),
  }), [
    'chapter 1 (cloud), scene 2: A lesson needs a list of names, but the export controls is something else.',
    'chapter 1 (cloud), scene 1, parts: The scene does not draw "hill".',
    "chapter 1 (cloud), scene 2: The picture is the same as in scene 1.",
    "chapter 1 (cloud), scene 1, picture: It is cut off on a phone, at the left edge. Draw it further inside, make the viewBox larger, or leave something out.",
    "chapter 1 (cloud), scene 2, picture: It is cut off on a phone, at the left edge. Make the frame of the scene larger, move things inwards, or let them fade out.",
    `chapter 1 (cloud), scene 1, picture: "Hill" is too small to read on a phone: 8 pixels, and 11 are the least. So is one more text. ${LESS}`,
    `chapter 1 (cloud), scene 2, picture: "Cloud" is too small to read on a phone: 10 pixels, and 11 are the least. ${LESS}`,
    'chapter 1 (cloud), scene 1, sentence 2: "Rain" and "Hill" lie on each other in a wide window. So does one more pair there. Move them apart, or let one go before the other comes.',
    'chapter 1 (cloud), scene 2, picture: "Rain" and "Hill" lie on each other on a phone. Move them apart, or let one go before the other comes.',
  ]);
});

test("an unusual size is a question for the author", async () => {
  const sizes = (questions) => questions.filter((question) => question.includes("usually"));
  const repeat = (list, count) => Array.from({ length: count }, (_, i) => ({ ...list[i % list.length], id: `${list[i % list.length].id}-${i}` }));
  assert.deepEqual(sizes(await questionsOf((tour, { cloud }) => { cloud.scenes = repeat(cloud.scenes, 5); cloud.scenes[0].sentences = repeat(cloud.scenes[0].sentences, 10); tour.chapters = repeat(tour.chapters, 15); })), []);
  assert.deepEqual(sizes(await questionsOf((tour, { cloud }) => { cloud.scenes = repeat(cloud.scenes, 6); cloud.scenes[0].sentences = repeat(cloud.scenes[0].sentences, 11); }, { onlyChapter: "cloud" })), [
    "chapter 1 (cloud), scenes: There are 6, and usually 5 are the most. Are these two chapters?",
    "chapter 1 (cloud), scene 1: It has 11 sentences, and usually 10 are the most. Does one picture carry all of them?",
  ]);
  assert.deepEqual(sizes(await questionsOf((tour) => { tour.chapters = repeat(tour.chapters, 16); })), ["tour: It has 16 chapters, and usually 15 are the most. Is each of them needed?"]);
});

test("the days of the week need no explanation in their short form", async () => {
  const days = (texts) => () => ({ textsInPictures: [{ scene: 0, texts }] });
  const german = await check((tour) => { tour.language = "de"; }, { sees: days(["Mo", "Fr", "So"]), onlyChapter: "spring" });
  const english = await check(() => {}, { sees: days(["Mon", "Fri", "Sun"]), onlyChapter: "spring" });
  for (const { problems, questions } of [german, english]) assert.deepEqual([...problems, ...questions].filter((line) => line.includes("picture:")), []);
});
