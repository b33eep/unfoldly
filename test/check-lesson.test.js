import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { checkLesson } from "../src/check/check-lesson.js";
import { brokenCopy } from "./fixtures/broken-copy.js";

let folder;
before(async () => { folder = await mkdtemp(join(tmpdir(), "unfoldly-check-")); });
after(() => rm(folder, { recursive: true, force: true }));

/** Stands in for Chrome, which sees these texts in the pictures. The real one is tested in browser-tests/. */
const chromeSees = (textsInPictures) => async () => ({ errors: [], images: [], pictures: [], textsInPictures });

async function check(change, { textsInPictures = [], ...options } = {}) {
  const { problems, questions } = await checkLesson(await brokenCopy(change, { folder, ...options }), { look: chromeSees(textsInPictures) });
  const inLines = (found) => found.map(({ place, message }) => `${place}: ${message}`);
  return { problems: inLines(problems), questions: inLines(questions) };
}
const problemsOf = async (change, options) => (await check(change, options)).problems;
const questionsOf = async (change, options) => (await check(change, options)).questions;

test("a focus on a part the lesson does not have is named with its sentence", async () => {
  assert.deepEqual(await problemsOf((lesson) => { lesson.steps[2][1].focus = ["machine", "valve"]; }), [
    'step 3, sentence 2: focus names "valve", which is not one of the parts.',
  ]);
});

test("a control the lesson does not have is named, in a sentence and in the first picture", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.start.zoom = 2;
    lesson.asides[1].beats[0].show = { view: 5, wrnog: 1 };
  }), [
    'start: show sets "zoom", which is not one of the controls.',
    'aside 2, sentence 1: show sets "wrnog", which is not one of the controls.',
  ]);
});

/** The ontology lesson, where step 1 ends with a sentence that hands its picture to the reader. */
const withTrial = (trial, more = "") => `(lesson) => { lesson.steps[0].push({ text: "What comes next?", try: ${JSON.stringify(trial)} }); ${more} }`;

test("what the reader can try is asked about, and is no problem", async () => {
  const { problems, questions } = await check(withTrial({ control: "view", from: 0, to: 5, step: 1 }));
  assert.deepEqual(problems, []);
  assert.ok(questions.includes('step 1, sentence 4: The reader can change "view" by themselves. Do they find the answer that way, and would they understand less if they only watched it?'), questions.join("\n"));
});

test("what the reader can try needs a control, a range and a question", async () => {
  assert.deepEqual(await problemsOf(withTrial({ control: "zoom", from: 0, to: 5 })), ['step 1, sentence 4: try names "zoom", which is not one of the controls.']);
  assert.deepEqual(await problemsOf(withTrial({ control: "view", from: 0, to: 5 }, 'lesson.steps[0][3].text = "Look around."')), ["step 1, sentence 4: It hands a control to the reader and asks nothing. Trying has to answer a question."]);
  for (const trial of [{ control: "view" }, { control: "view", from: 5, to: 0 }, { control: "view", from: "0", to: 5 }, { from: 0, to: 5 }, { control: "view", from: 0, to: 5, step: 0 }, { control: "view", from: 0, to: 5, step: 2 }, true]) {
    assert.deepEqual(await problemsOf(withTrial(trial)), ["step 1, sentence 4: try has to be { control, from, to }: the name of a control and two numbers, the smaller one first. A step, if it has one, leads from one to the other in whole steps."], JSON.stringify(trial));
  }
});

test("only the end of a step that has an answer after it hands over a control, so there is one at most", async () => {
  const MISPLACED = "It hands a control to the reader. Only the last sentence of a step can do that, and only when another step follows that begins with the answer.";
  assert.deepEqual(await problemsOf(withTrial({ control: "view", from: 0, to: 5 }, 'lesson.steps[0].push({ text: "And now?", try: { control: "links", from: 0, to: 2 } });')), [`step 1, sentence 4: ${MISPLACED}`]);
  const shared = 'const trial = { control: "view", from: 0, to: 5 }; lesson.steps[0].push({ text: "And now?", try: trial }, { text: "And then?", try: trial });';
  assert.deepEqual(await problemsOf(`(lesson) => { ${shared} }`), [`step 1, sentence 4: ${MISPLACED}`], "also when both are written once");
  assert.deepEqual(await problemsOf('(lesson) => { lesson.steps.at(-1).push({ text: "Why?", try: { control: "view", from: 0, to: 5 } }); }'), [`step 6, sentence 4: ${MISPLACED}`]);
  assert.deepEqual(await problemsOf('(lesson) => { lesson.asides[0].beats.push({ text: "Why?", try: { control: "view", from: 0, to: 5 } }); }'), [`aside 1, sentence 4: ${MISPLACED}`]);
});

test("the reader begins with what the picture shows at that moment", async () => {
  assert.deepEqual(await problemsOf(withTrial({ control: "view", from: 1, to: 5 })), [
    'step 1, sentence 4: The reader can set "view" from 1 to 5, and the picture has it at 0 there. Change the range, or the picture with show.',
  ]);
  assert.deepEqual(await problemsOf(withTrial({ control: "view", from: 1, to: 5 }, "lesson.steps[0][3].show = { view: 2 };")), []);
  assert.deepEqual(await problemsOf(withTrial({ control: "view", from: 0, to: 0.7, step: 0.1 })), [], "a step may be a decimal");
  assert.deepEqual(await problemsOf(withTrial({ control: "view", from: 0, to: 4, step: 2 }, "lesson.steps[0][3].show = { view: 1 };")), [
    'step 1, sentence 4: The reader can set "view" from 0 to 4 in steps of 2, and the picture has it at 1 there. Change the range, or the picture with show.',
  ]);
});

const words = (count) => Array.from({ length: count }, () => "Word").join(" ");

test("a sentence may have 25 words, and one with more is named", async () => {
  assert.deepEqual(await problemsOf(`(lesson) => {
    lesson.steps[1][1].text = "${words(25)}. ${words(24)} – end.";
    lesson.steps[1][2].text = "Short. ${words(26)}.";
  }`), ['step 2, sentence 3: The sentence has 26 words, 25 are the most: "Word Word Word Word Word Word …"']);
});

test("more than 7 steps are no problem, but a question for the author", async () => {
  const withSteps = (count) => `(lesson) => {
    lesson.steps = Array.from({ length: ${count} }, (_, i) => lesson.steps[i] ?? [{ text: "It goes on." }]);
  }`;
  const askedAboutSteps = async (count) => {
    const { problems, questions } = await check(withSteps(count));
    assert.deepEqual(problems, []);
    return questions.filter((question) => question.startsWith("steps: "));
  };
  assert.deepEqual(await askedAboutSteps(7), []);
  assert.deepEqual(await askedAboutSteps(8), ["steps: There are 8, and usually 7 are the most. Is the picture still calm at the end, and does each step belong to the same topic?"]);
});

test("a lesson says where its facts come from", async () => {
  assert.deepEqual(await problemsOf((lesson) => { lesson.sources = []; }), ["sources: There are none."]);
  assert.deepEqual(await problemsOf((lesson) => { delete lesson.sources; }), ["sources: There are none."]);
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.sources[1].url = "somewhere";
    lesson.sources[2].title = "";
  }), [
    "source 2: It needs a title, and a web address as url or the name of a file as file.",
    "source 3: It needs a title, and a web address as url or the name of a file as file.",
  ]);
});

const FROM_FILE = 'lesson.isFromOwnMaterial = true; lesson.sources.push({ title: "Costs of 2026", file: "costs.csv", note: "" });';

test("a file of one's own is a source like a page on the web, and the start of the page has to say so", async () => {
  const said = 'lesson.steps.at(-1).push({ text: "The pump costs 41,300 dollars.", source: "Costs of 2026" });';
  assert.deepEqual(await problemsOf(`(lesson) => { ${FROM_FILE} ${said} }`), []);
  assert.deepEqual(await problemsOf(`(lesson) => { ${FROM_FILE} ${said} delete lesson.isFromOwnMaterial; }`), [
    "isFromOwnMaterial: A source is a file of one's own. Say so with isFromOwnMaterial: true, and the start of the page says it too.",
  ]);
  assert.deepEqual(await problemsOf((lesson) => { lesson.isFromOwnMaterial = true; }), [
    "isFromOwnMaterial: The page is made from material of one's own, and none of its sources names a file.",
  ]);
});

test("a short page and its chapters are from own material together", async () => {
  const chapter = (more) => brokenCopy(`(lesson) => { lesson.id = "costs"; ${more} }`, { folder });
  const pageWith = async (more, own = "") => problemsOf(`(lesson) => { ${own} lesson.deeper = [{ question: "What does it cost?", step: 1, lesson: ${JSON.stringify(pathToFileURL(await chapter(more)).href)} }]; }`);
  assert.deepEqual(await pageWith(FROM_FILE, "lesson.isFromOwnMaterial = true;"), [], "a chapter names the file");
  assert.deepEqual(await pageWith('lesson.note = "From ~/client.";', FROM_FILE), ['chapter 1 (costs), note: "~/client" is a path. It would be in the page: say only the name of the file.'], "though that chapter has no file itself");
  const missing = await problemsOf('(lesson) => { lesson.isFromOwnMaterial = true; lesson.deeper = [{ question: "What does it cost?", step: 1, lesson: "./missing.mjs" }]; }');
  assert.deepEqual(missing, ['chapter 1: There is no file "./missing.mjs".'], "one that cannot be read may name a file");
});

test("a path on this machine is named wherever a page from own material would carry it", async () => {
  const change = (more) => `(lesson) => { ${FROM_FILE} ${more} }`;
  const named = (place, path) => `${place}: "${path}" is a path. It would be in the page: say only the name of the file.`;
  assert.deepEqual(await problemsOf(change('lesson.note = "From /Users/robin/client/plan.docx.";')), [named("note", "/Users/robin/client/plan.docx")]);
  assert.deepEqual(await problemsOf(change('lesson.parts.machine = "Drawn after C:\\\\client\\\\plan.docx";')), [named("parts", "C:\\client\\plan.docx")]);
  for (const name of ["file", "place", "scene"]) assert.deepEqual(await problemsOf(change(`lesson.parts.${name} = "In ~/client";`)), [named("parts", "~/client")], `also under a name of the author such as ${name}`);
  assert.deepEqual(await problemsOf(change('lesson.sources.at(-1).note = "Row 3 of client/2026/costs.csv";')), [named("sources", "client/2026/costs.csv")]);
  assert.deepEqual(await problemsOf(change(""), { textsInPictures: [{ step: 0, texts: ["~/client"] }] }), [named("step 1, picture", "~/client")]);
  assert.deepEqual(await problemsOf(change('lesson.parts.machine = "In kilometers/hour, and/or as https://example.org/home/costs.csv says. Read costs.csv.";')), []);
  for (const path of ["D:/client/plan", "/c/Users/robin/client"]) assert.deepEqual(await problemsOf(change(`lesson.parts.machine = "In ${path}.";`)), [named("parts", path)], "as Git Bash writes it on Windows");
  assert.deepEqual(await problemsOf(change('lesson.parts.machine = "Nach „/Users/robin/plan.docx“ gezeichnet."; lesson.parts.links = "/Users/robin/plan.docx";')), [named("parts", "/Users/robin/plan.docx")]);
  assert.deepEqual(await problemsOf(change('lesson.parts.machine = "Am 31.12.2026 und/oder 24/7, see www.example.org/a/report.html.";')), []);
  assert.deepEqual(await problemsOf((lesson) => { lesson.note = "On Linux it is /home/robin."; }), [], "a lesson about computers can speak of paths");
});

test("an abbreviation nobody explains is named once, where it first appears", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.steps[1][0].text = "A GPU helps, and more GPUs help more.";
    lesson.steps[1][1].text = "A GPU and 40-kPa tyres.";
    lesson.asides[0].question = "What about CO2?";
    lesson.sources[0].title = "W3C";
    lesson.steps[1][1].source = "W3C";
  }), [
    'step 2, sentence 1: "GPU" is not explained. Say what it means when it first appears, and put those words under abbreviations.',
    'step 2, sentence 2: "kPa" is not explained. Say what it means when it first appears, and put those words under abbreviations.',
    'aside 1, question: "CO2" is not explained. Say what it means when it first appears, and put those words under abbreviations.',
  ]);
});

test("an abbreviation counts as explained once its words have been told", async () => {
  const explainedIn = (sentence) => `(lesson) => {
    lesson.abbreviations.GPU = "graphics processor";
    lesson.steps[1][1].text = "A GPU helps.";
    lesson.steps[${sentence}].text += " A Graphics processor draws pictures.";
  }`;
  assert.deepEqual(await problemsOf(explainedIn("1][0")), []);
  assert.deepEqual(await problemsOf(explainedIn("1][1")), []);
  assert.deepEqual(await problemsOf(explainedIn("1][2")), ['step 2, sentence 2: "GPU" stands here before "graphics processor" has been said.']);
});

test("an abbreviation does not explain itself", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.abbreviations.GPU = "GPU";
    lesson.steps[1][1].text = "A GPU helps.";
  }), ['step 2, sentence 2: "GPU" is not explained. Say what it means when it first appears, and put those words under abbreviations.']);
});

test("names, numerals and common short forms are no abbreviations", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.steps[1][1].text = "In the U.S., e.g. in Ohio, Henry VIII took the U-boat, a T-shirt and YouTube, by J. R. R. Tolkien.";
  }), []);
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.steps[1][1].text = "J.R.R. Tolkien and J.K. Rowling sold an iPad on eBay on the 3rd floor.";
    lesson.steps[1][1].source = "W3C · OWL 2 Primer";
  }), []);
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.steps[1][1].text = "Das heisst z.B. bei Ludwig XIV. und in der U-Bahn, d.h. unten.";
  }, { language: "de" }), []);
});

test("a claim with a number needs one of the sources", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.steps[1][0].text = "Sound travels 343 metres in a second.";
    lesson.steps[1][1].text = "Twenty percent of all people know that.";
    lesson.steps[1][2].text = "In 1947 a pilot was faster.";
    lesson.steps[1][2].source = "W3C · OWL 2 Primer";
    lesson.asides[0].beats[1].text = "It took 9.5 years.";
    lesson.asides[0].beats[1].source = "Somebody";
  }), [
    'aside 1, sentence 2: "Somebody" is not the title of one of the sources.',
    'step 2, sentence 1: "343" has no source. Put the title of one under source, or the words under invented if they are made up, under names if they are a name.',
    'step 2, sentence 2: "Twenty" has no source. Put the title of one under source, or the words under invented if they are made up, under names if they are a name.',
  ]);
});

test("German amounts in words are claims too, centuries are not", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.steps[1][0].text = "Seit Jahrhunderten zahlen dreiundzwanzig Prozent mehr.";
    lesson.steps[1][1].text = "Vierzig wissen das.";
  }, { language: "de" }), [
    'step 2, sentence 1: "dreiundzwanzig" has no source. Put the title of one under source, or the words under invented if they are made up, under names if they are a name.',
    'step 2, sentence 2: "Vierzig" has no source. Put the title of one under source, or the words under invented if they are made up, under names if they are a name.',
  ]);
});

test("an invented amount is found with any space before its unit", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.steps[1][0].text = "The pump moves 250\u00a0litres.";
    lesson.invented.push("250 litres");
  }), []);
});

test("what is invented needs no source, but the page has to say that it is invented", async () => {
  assert.deepEqual(await problemsOf((lesson) => { lesson.steps[1][1].text = "Pump 7 and pump 75 run on a CO2-free EQ-07."; lesson.abbreviations.CO2 = "An ontology"; }), [
    'step 2, sentence 2: "75" has no source. Put the title of one under source, or the words under invented if they are made up, under names if they are a name.',
  ]);
  assert.deepEqual(await problemsOf((lesson) => { lesson.note = ""; }), ["note: It has to say what is invented in this lesson."]);
});

for (const language of ["de", "en"]) {
  test(`the ontology lesson passes: ${language}`, async () => {
    const { problems } = await checkLesson(new URL(`./lessons/ontology/${language}.mjs`, import.meta.url), { look: chromeSees([]) });
    assert.deepEqual(problems, []);
  });
}

const notExplained = (short) => `"${short}" is not explained. Say what it means when it first appears, and put those words under abbreviations.`;

test("an explanation may contain the letters of its abbreviation", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.abbreviations.EU = "European Union";
    lesson.steps[1][1].text = "The European Union, or EU, decides.";
  }), []);
});

test("codes and units nobody can guess are abbreviations, units the voice speaks in full are not", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.steps[1][0].text = "The X-1 and the K-9000 made 400 Nm at 900 rpm and 7 U/min.";
    lesson.steps[1][1].text = "In the US, the EU and on TV it needs 5 kWh, 3 GB and 90 km/h at 5 pm.";
    lesson.steps[1][0].source = lesson.steps[1][1].source = "W3C · OWL 2 Primer";
  }), ["X-1", "K-9000", "Nm", "rpm", "U/min"].map((short) => `step 2, sentence 1: ${notExplained(short)}`));
});

test("what one aside explains is not explained in another", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.abbreviations.GPU = "graphics processor";
    lesson.asides[0].beats[0].text = "A graphics processor, or GPU, helps.";
    lesson.asides[1].beats[0].text = "The GPU is slow.";
  }), ['aside 2, sentence 1: "GPU" stands here before "graphics processor" has been said.']);
});

test("an abbreviation in the picture has to be explained by the end of its step", async () => {
  const explainGpuIn = (step) => `(lesson) => {
    lesson.abbreviations.GPU = "graphics processor";
    lesson.steps[${step}][1].text = "This is a graphics processor.";
  }`;
  const textsInPictures = [{ step: 1, texts: ["GPU", "ERP"] }, { aside: 0, texts: ["CPI"] }];
  const others = [`step 2, picture: ${notExplained("ERP")}`, `aside 1, picture: ${notExplained("CPI")}`];
  assert.deepEqual(await problemsOf(explainGpuIn(1), { textsInPictures }), others);
  assert.deepEqual(await problemsOf(explainGpuIn(2), { textsInPictures }), ['step 2, picture: "GPU" stands here before "graphics processor" has been said.', ...others]);
});

const NO_CLAIM = "or put the words under invented if they are made up, under names if they are a name.";
const noSourceInPicture = (amount) => `"${amount}" has no source. Say it in a sentence that has one, name one for the whole picture under pictureSource, ${NO_CLAIM}`;

test("a number in the picture, the title or a question needs a source too", async () => {
  const textsInPictures = [{ step: 0, texts: ["2,180 km/h", "2 %", "pump 7"] }];
  const title = `title: "1,000" has no source. Say it in a sentence that has one, ${NO_CLAIM}`;
  const change = (more) => `(lesson) => {
    lesson.title = "How 1,000 jets fly";
    ${more}
  }`;
  const inPicture = ["2,180", "2"].map((amount) => `step 1, picture: ${noSourceInPicture(amount)}`);
  assert.deepEqual(await problemsOf(change(""), { textsInPictures }), [title, ...inPicture]);
  assert.deepEqual(await problemsOf(change('lesson.pictureSource = "W3C · R2RML";'), { textsInPictures }), [title]);
  assert.deepEqual(await problemsOf(change('lesson.pictureSource = "Somebody";')), ['pictureSource: "Somebody" is not the title of one of the sources.', title]);
});

test("a sentence with a source covers its numbers everywhere, in digits or in words", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.title = "Why prices rose eight percent";
    lesson.steps[2][1] = { text: "It flew 2180 kilometers an hour, and prices rose by two percent.", source: "W3C · R2RML" };
  }, { textsInPictures: [{ step: 0, texts: ["2,180 km/h", "2 %"] }] }), [
    `title: "eight percent" has no source. Say it in a sentence that has one, ${NO_CLAIM}`,
  ]);
});

test("names with a number, 3D and 5G are no claims", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.names = ["Boeing 747"];
    lesson.steps[1][0].text = "The Boeing 747 is a 3D model with 5G.";
  }), []);
});

const SMALL_NUMBERS = {
  en: ["It flies at three times the speed of sound.", "Prices double in a few years.", "Prices fell by a third.", "Two-thirds are gone.", "Wages rose fivefold."],
  de: ["Er braucht drei Mal so viel.", "Es kostet dreimal den alten Preis.", "Ein Fünftel geht verloren.", "Der Preis hat sich verdreifacht.", "Die Hälfte bleibt.", "Es dauert anderthalb Jahre."],
};

for (const [language, sentences] of Object.entries(SMALL_NUMBERS)) {
  test(`a small number in words is no problem, but a question for the author: ${language}`, async () => {
    const { problems, questions } = await check(`(lesson) => {
      lesson.asides.push({ question: "?", beats: ${JSON.stringify([...sentences, "Alles gut."].map((text) => ({ text })))} });
    }`, { language });
    assert.deepEqual(problems, []);
    const asked = questions.filter((question) => question.startsWith("aside 3, ") && question.endsWith("Is it a claim, or does it count what the picture shows?"));
    assert.deepEqual(asked.map((question) => Number(question.match(/sentence (\d+)/)[1])), sentences.map((_, i) => i + 1));
  });
}

test("a symbol in the picture is a question for the author, unless the lesson explains it", async () => {
  const textsInPictures = [{ step: 1, texts: ["N", "15 psi", "5 V", "pump 7 is"] }];
  const symbols = async (change) => (await questionsOf(change, { textsInPictures })).filter((question) => question.startsWith("step 2, picture"));
  assert.deepEqual(await symbols((lesson) => { lesson.pictureSource = "W3C · R2RML"; }), [
    'step 2, picture: "N" is not explained. Does every reader know it?',
    'step 2, picture: "psi" is not explained. Does every reader know it?',
  ]);
  const explained = `(lesson) => {
    lesson.pictureSource = "W3C · R2RML";
    Object.assign(lesson.abbreviations, { N: "north pole", psi: "pounds per square inch" });
    lesson.steps[1][1].text = "A magnet has a north pole.";
  }`;
  assert.deepEqual(await symbols(explained), []);
  assert.deepEqual(await problemsOf(explained, { textsInPictures }), ['step 2, picture: "psi" stands here before "pounds per square inch" has been said.']);
});

test("the author is asked whether each explanation explains", async () => {
  assert.deepEqual((await questionsOf(() => {})).filter((question) => question.startsWith("abbreviations")), [
    'abbreviations: "artificial intelligence" explains AI. Does it say what that means?',
    'abbreviations: "instead of pump 7" explains EQ-07. Does it say what that means?',
    'abbreviations: "such codes" explains EQ-02, T_EQP, T_ORD, T_CUS, K-4711, K-4720, K-4733. Does it say what that means?',
  ]);
});

test("the lesson is compared with what Chrome saw of its scene", async () => {
  const problemsWith = async (seen) => {
    const look = async () => ({ errors: [], images: [], pictures: [], textsInPictures: [], ...seen });
    return (await checkLesson(await brokenCopy(() => {}, { folder }), { look })).problems.map(({ place, message }) => `${place}: ${message}`);
  };
  const { default: lesson } = await import("./lessons/ontology/en.mjs");
  const scene = { parts: Object.keys(lesson.parts), controls: Object.keys(lesson.controls) };
  assert.deepEqual(await problemsWith({ scenes: [scene] }), []);
  assert.deepEqual(await problemsWith({ scenes: [{ ...scene, controls: ["view", "links", "press", "norule"] }] }), ['controls: The scene has no control "wrong".']);
  assert.deepEqual(await problemsWith({ scenes: [{ ...scene, controls: lesson.controls }] }), ["scene: A lesson needs a list of names, but the export controls is something else."]);
  assert.deepEqual(await problemsWith({ scenes: [scene], images: ["a", undefined, "b", undefined, "a"] }), ["step 5: The picture is the same as in step 1."]);
});

test("a picture that is cut off is named with its size and its own edges, and one cause only once", async () => {
  const cut = (telling, edge, sentence) => ({ telling, sentence, size: "on a phone", edge });
  const look = async () => ({
    errors: [], images: [], pictures: [], textsInPictures: [],
    cutOff: [
      cut("step 1", "left", 0), cut("step 1", "left"), cut("step 1", "right"), cut("step 1", "right", 1),
      cut("step 3", "right", 0), cut("step 3", "top", 1), cut("aside 1", "right"), cut("aside 1", "left"),
      { ...cut("step 3", "top"), size: "in a wide window" },
    ],
  });
  const { problems } = await checkLesson(await brokenCopy(() => {}, { folder }), { look });
  const WHAT_TO_DO = "Make the frame of the scene larger, move things inwards, or let them fade out.";
  assert.deepEqual(problems.map(({ place, message }) => `${place}: ${message}`), [
    `step 1, picture: It is cut off on a phone, at the left and right edges, also in aside 1. ${WHAT_TO_DO}`,
    `step 3, sentence 1: It is cut off on a phone, at the right edge. ${WHAT_TO_DO}`,
    `step 3, sentence 2: It is cut off on a phone, at the top edge. ${WHAT_TO_DO}`,
    `step 3, picture: It is cut off in a wide window, at the top edge. ${WHAT_TO_DO}`,
  ]);
});

test("what the owner of the rules calls familiar needs no explanation, in every spelling", async () => {
  const familiar = {
    en: "The U.K. and the E.U. use 1.2 kg/m³ at 20 °C since 44 BC, at 5 PM or 1:30 p.m., near Mt. Everest with Martin Luther King Jr.",
    de: "In UK kostet es 3 Fr. bei 1,2 kg/m³ und 20 °C seit 44 v. Chr.",
  };
  for (const [language, text] of Object.entries(familiar)) {
    const { problems, questions } = await check(`(lesson) => {
      lesson.pictureSource = lesson.sources[0].title;
      Object.assign(lesson.steps[1][1], { text: ${JSON.stringify(text)}, source: lesson.sources[0].title });
    }`, { language, textsInPictures: [{ step: 1, texts: ["20 °C", "1.2 kg/m³"] }] });
    assert.deepEqual(problems, []);
    assert.deepEqual(questions.filter((question) => question.startsWith("step 2")), []);
  }
});

test("short units and letters in a sentence are questions for the author", async () => {
  const asked = await questionsOf((lesson) => {
    Object.assign(lesson.steps[1][1], { text: "A tyre needs 30 psi, and I eat 100 kcal in 3 days.", source: lesson.sources[0].title });
    Object.assign(lesson.steps[1][2], { text: "The force is F = B · I · l, and the north end is called N.", source: lesson.sources[0].title });
  });
  assert.deepEqual(asked.filter((question) => question.startsWith("step 2")).map((question) => question.match(/"(.+?)"/)[1]), ["psi", "kcal", "F", "B", "I", "N"]);
});

test("a declared name is no abbreviation, whatever the order of the names", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.names = ["Boeing 747", "Boeing 747-400", "Airbus A380", "Vitamin B12"];
    lesson.steps[1][1].text = "The Boeing 747-400 and the Airbus A380 carry Vitamin B12.";
  }), []);
});

test("a number is not covered by a part of another one, nor silently by another thing", async () => {
  const withSource = (text) => `(lesson) => { Object.assign(lesson.steps[1][1], { text: ${JSON.stringify(text)}, source: lesson.sources[0].title }); }`;
  const inPicture = async (text, label) => {
    const { problems, questions } = await check(withSource(text), { textsInPictures: [{ step: 1, texts: [label] }] });
    return [problems, questions].map((found) => found.filter((line) => line.startsWith("step 2, picture")).length);
  };
  for (const [text, label] of [["Prices rose by 25 percent.", "5 %"], ["It took 9.5 years.", "5 %"], ["It flew 2,180 km/h.", "2 %"], ["It weighs 1,300 kg.", "300 kg"], ["It grew by twenty-five percent.", "5 %"]]) {
    assert.deepEqual(await inPicture(text, label), [1, 0], `${text} ${label}`);
  }
  assert.deepEqual(await inPicture("The plane has 2 engines.", "2 %"), [0, 1]);
  const asked = await questionsOf(withSource("The plane has 2 engines."), { textsInPictures: [{ step: 1, texts: ["2 %"] }] });
  assert.ok(asked.includes('step 2, picture: "2 %" is not what step 2, sentence 2 says with its source ("2 engines"). Is this number covered?'), asked.join("\n"));
  assert.deepEqual(await inPicture("Prices rose by two percent.", "2 %"), [0, 0]);
  assert.deepEqual(await inPicture("In November 2000, ten dollars bought bread.", "$10 in 2000"), [0, 0]);
});

test("the notes behind the sources button are read too", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    lesson.note = "Everything is invented. Real motors reach 95 % and need an ESC.";
    lesson.sources[1].note = "How the BLS counts 80,000 goods";
  }), [
    `note: ${notExplained("ESC")}`,
    `source 2, note: ${notExplained("BLS")}`,
    `note: "95" has no source. Say it in a sentence that has one, ${NO_CLAIM}`,
  ]);
});

test("the usual ways to put a number into words are noticed", async () => {
  const sentences = {
    en: ["Every second household rents.", "A dozen aircraft have done it.", "Prices trebled.", "In the seventies prices ran away.", "In the mid-1980s wages fell."],
    de: ["Jeder zweite Haushalt mietet.", "Ein Dutzend kann das.", "Es dauert eineinhalb Jahre.", "In den Siebzigerjahren war sie hoch.", "Das kostet das Zweieinhalbfache."],
  };
  for (const [language, texts] of Object.entries(sentences)) {
    const { problems, questions } = await check(`(lesson) => { lesson.asides.push({ question: "?", beats: ${JSON.stringify(texts.map((text) => ({ text })))} }); }`, { language });
    const places = [...problems, ...questions].filter((line) => line.startsWith("aside 3, sentence")).map((line) => Number(line.match(/sentence (\d+)/)[1]));
    assert.deepEqual(places.sort(), [1, 2, 3, 4, 5], language);
  }
});

test("a lesson nobody can read says where", async () => {
  assert.deepEqual(await problemsOf((lesson) => {
    delete lesson.title;
    lesson.steps[0][0].focus = "machine";
    delete lesson.steps[1][1].text;
  }), ["title: There is none.", "step 1, sentence 1: focus has to be a list of parts.", "step 2, sentence 2: It has no text."]);
});

/** Writes these chapters and returns the change that makes a lesson lead to them. Each is a copy of a lesson that `change` has altered, or a path as it stands. */
async function writeAndLinkChapters(chapters) {
  const deeper = await Promise.all(chapters.map(async ({ change, language, path, ...entry }) => ({
    question: "How does this part work?", step: 1, lesson: path ?? pathToFileURL(await brokenCopy(change, { folder, language })).href, ...entry,
  })));
  return `(lesson) => { lesson.deeper = ${JSON.stringify(deeper)}; }`;
}
const withId = (id) => `(lesson) => { lesson.id = ${JSON.stringify(id)}; }`;

test("every chapter is checked like a lesson, and its problems and questions are named with it", async () => {
  const { problems, questions } = await check(await writeAndLinkChapters([
    { change: withId("fine") },
    { change: (lesson) => { lesson.id = "broken"; lesson.sources = []; lesson.steps[1][0].focus = ["valve"]; lesson.steps.push([{ text: "On." }], [{ text: "And on." }]); } },
  ]));
  assert.deepEqual(problems, [
    'chapter 2 (broken), step 2, sentence 1: focus names "valve", which is not one of the parts.',
    "chapter 2 (broken), sources: There are none.",
  ]);
  assert.ok(questions.some((question) => question.startsWith("chapter 2 (broken), steps: There are 8")));
});

test("a chapter that cannot be opened from the overview is named with the reason", async () => {
  const problemsOfChapters = async (chapters) => problemsOf(await writeAndLinkChapters(chapters));

  assert.deepEqual(await problemsOfChapters([{ path: "./attention/en.mjs" }, { change: withId("fine") }]), ['chapter 1: There is no file "./attention/en.mjs".']);
  for (const path of ["", 3]) assert.deepEqual(await problemsOfChapters([{ path }]), ["chapter 1: It names no lesson file."]);
  assert.deepEqual(await problemsOfChapters([{ change: (lesson) => { lesson.language = "tlh"; } }]), ['chapter 1: It cannot be read: There is no language "tlh". There are: de, en.']);
  assert.deepEqual(await problemsOfChapters([{ change: withId("fine"), language: "de" }]), ['chapter 1 (fine): It is in "de", and the overview in "en".']);
  assert.deepEqual(await problemsOfChapters([{ path: "./missing.mjs" }, { change: (lesson) => { delete lesson.id; } }]), ['chapter 1: There is no file "./missing.mjs".', "chapter 2, id: There is none."]);
  for (const step of [0, 7, 1.5, "2", undefined]) {
    assert.deepEqual(await problemsOfChapters([{ change: withId("fine"), step }]), ["chapter 1 (fine): Its step has to be a number from 1 to 6, the step of the overview it goes deeper into."]);
  }
  for (const question of [" ", 3, undefined]) {
    assert.deepEqual(await problemsOfChapters([{ change: withId("fine"), question }]), ["chapter 1 (fine): It has no question that leads to it."]);
  }
  assert.deepEqual(await problemsOfChapters([{ change: (lesson) => { lesson.id = "deep"; lesson.deeper = [{ question: "And deeper?", step: 1, lesson: "./x.mjs" }]; } }]), [
    "chapter 1 (deep): It has chapters itself. Only the overview can have some.",
  ]);
});

test("a chapter with an id that is taken is named, and does not replace the pictures of the other lesson", async () => {
  const checked = async (ids) => {
    const folders = [];
    const look = (_, { picturesFolder }) => { folders.push(basename(picturesFolder)); return chromeSees([])(); };
    const { problems } = await checkLesson(await brokenCopy(await writeAndLinkChapters(ids.map((id) => ({ change: withId(id) }))), { folder }), { look });
    return { folders, problems: problems.map(({ place, message }) => `${place}: ${message}`) };
  };
  assert.deepEqual(await checked(["same", "other", "same"]), {
    folders: ["ontology.en.pictures", "same.en.pictures", "other.en.pictures"], problems: ['chapter 3 (same): Its id is taken by chapter 1.'],
  });
  assert.deepEqual(await checked(["ontology"]), { folders: ["ontology.en.pictures"], problems: ['chapter 1 (ontology): Its id is taken by the overview.'] });
});

test("more than 5 chapters are no problem, but a question for the author", async () => {
  const askedAboutChapters = async (count) => {
    const { problems, questions } = await check(await writeAndLinkChapters(Array.from({ length: count }, (_, i) => ({ change: withId(`part-${i + 1}`), step: 6 }))));
    assert.deepEqual(problems, []);
    return questions.filter((question) => question.startsWith("chapters: "));
  };
  assert.deepEqual(await askedAboutChapters(5), []);
  assert.deepEqual(await askedAboutChapters(6), ["chapters: There are 6, and usually 5 are the most. Is each of them needed?"]);
});

test("a half-written lesson is named, and the others are checked all the same", async () => {
  const noSteps = "steps: There are none, or one of them has no sentences.";
  for (const change of ["delete lesson.steps", "lesson.steps = []", "lesson.steps[1] = []"]) assert.deepEqual(await problemsOf(`(lesson) => { ${change}; }`), [noSteps]);
  assert.deepEqual(await problemsOf((lesson) => { delete lesson.asides[1].beats; }), ["aside 2: It has no sentences."]);
  assert.deepEqual(await problemsOf((lesson) => { delete lesson.asides[1].question; }), ["aside 2: It has no question."]);
  assert.deepEqual(await problemsOf(await writeAndLinkChapters([
    { change: (lesson) => { lesson.id = "begun"; delete lesson.steps; } },
    { change: (lesson) => { lesson.id = "written"; lesson.sources = []; } },
  ])), [`chapter 1 (begun), ${noSteps}`, "chapter 2 (written), sources: There are none."]);
});

test("the question that leads to a chapter is read like every other text of the overview", async () => {
  assert.deepEqual(await problemsOf(await writeAndLinkChapters([{ change: withId("fine"), question: "What does a GPU do?" }])), [
    'chapter 1, question: "GPU" is not explained. Say what it means when it first appears, and put those words under abbreviations.',
  ]);
});
