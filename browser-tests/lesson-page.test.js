import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { browserPage, prepareLesson, rest } from "./browser-page.js";

const SPOKEN_QUESTION = "Was passiert, wenn alle Pumpen ausfallen?";

let lesson;
let english;
let offline;
let silence;
before(async () => {
  [lesson, english] = await Promise.all([prepareLesson("de"), prepareLesson("en")]);
  offline = pathToFileURL(lesson.file).href;
  silence = await lesson.silence();
});
after(() => Promise.all([lesson?.remove(), english?.remove()]));

const isTalking = () => globalThis.unfoldly.state().at > 0;
const isListening = () => globalThis.unfoldly.state().listening;
const isDone = () => globalThis.unfoldly.state().done;
const isLastSentence = () => globalThis.unfoldly.state().saying === document.querySelector("#text span:last-of-type").textContent;

// The tests mostly wait for the voice, so several pages run side by side.
// They run with --test-force-exit: Chrome starts its updater, which keeps our pipe open long after the last test.
describe("the page of a lesson", { concurrency: 6, timeout: 90000 }, () => {
  test("a step is told sentence by sentence, and the picture changes with it", () => browserPage(offline, async ({ page, state, until, shoot }) => {
    await until(isTalking);
    const first = await state();
    assert.match(first.saying, /^Ein Betrieb fragt/);
    await until(isLastSentence);
    await until(isDone);
    await page.click("#next");
    await until(isTalking);
    const second = await state();
    assert.equal(second.step, 1);
    assert.equal(second.sim.view, 1);
    for (const [number, step] of [3, 4, 5, 6].entries()) {
      await page.click(`#progress button:nth-child(${step})`);
      await rest(1500);
      assert.equal((await state()).step, number + 2);
      await shoot(`step-${step}`);
    }
    assert.ok(await page.$eval("#ask", (form) => form.hidden), "without a session there is no field to ask in");
  }));

  test("pause holds the voice, and play goes on at the same place", () => browserPage(offline, async ({ page, state, until, label }) => {
    await until(isTalking);
    await page.click("#pause");
    const held = await state();
    await rest(1000);
    const later = await state();
    assert.ok(held.paused);
    assert.deepEqual([later.at, later.saying], [held.at, held.saying]);
    assert.equal(await label("pause"), "Abspielen");

    await page.click("#pause");
    await rest(500);
    const going = await state();
    assert.equal(going.saying, held.saying);
    assert.ok(going.at > held.at);

    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("Space");
    assert.ok((await state()).paused, "the space bar pauses too");
    await page.click("#next");
    await rest(400);
    const next = await state();
    assert.deepEqual([next.paused, next.step], [false, 1], "next lifts the pause");
  }));

  test("repeat begins the step again, also after its end", () => browserPage(offline, async ({ page, state, until, label }) => {
    await page.click("#progress button:nth-child(3)");
    const { saying } = await state();
    await until(isLastSentence);
    await page.click("#again");
    await rest(300);
    assert.equal((await state()).saying, saying);

    await until(isDone);
    assert.equal(await label("pause"), "Abspielen");
    await page.click("#pause");
    await rest(300);
    const again = await state();
    assert.deepEqual([again.done, again.step, again.saying], [false, 2, saying]);
  }));

  test("with the voice off the text goes on at the same pace", () => browserPage(offline, async ({ page, state, until, label }) => {
    await until(isTalking);
    await page.click("#sound");
    const before = await state();
    await rest(600);
    const muted = await state();
    assert.ok(muted.muted);
    assert.ok(muted.at > before.at || muted.saying !== before.saying);
    assert.equal(await label("sound"), "Stimme einschalten");
    await page.click("#sound");
    assert.equal((await state()).muted, false);
  }));

  test("switching the voice begins the same sentence with the other one", () => browserPage(offline, async ({ page, state, until }) => {
    await until(() => globalThis.unfoldly.state().at > 1);
    const first = await state();
    await page.click("#voice");
    await rest(400);
    const second = await state();
    assert.deepEqual([first.voice, second.voice], ["eve", "michael"]);
    assert.equal(second.saying, first.saying);
    assert.ok(second.at < first.at);

    await page.click("#pause");
    await page.click("#voice");
    await page.click("#pause");
    await rest(400);
    const third = await state();
    assert.deepEqual([third.voice, third.paused, third.saying], ["eve", false, first.saying], "also when switched during a pause");
  }));

  test("a prepared question changes the picture for its own answer only", () => browserPage(offline, async ({ page, state, until, shoot }) => {
    await page.click("#progress button:nth-child(6)");
    await until(isDone);
    await page.click("#suggestions button:nth-child(1)");
    await rest(1500);
    assert.equal((await state()).sim.norule, 1);
    await shoot("aside-without-rule");
    await until(isDone);
    await page.click("#suggestions button:nth-child(1)");
    await rest(300);
    const { sim } = await state();
    assert.deepEqual([sim.norule, sim.wrong], [0, 1]);
    await page.click("#next");
    assert.deepEqual([(await state()).inAside, (await state()).sim.wrong], [false, 0]);
  }));

  test("a typed question reaches the session, and its answer is told with the picture", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until, shoot }) => {
      await page.waitForSelector("#ask:not([hidden])");
      const waiting = command("wait");
      await page.type("#question", "Und wenn die Presse ausfällt?");
      await page.keyboard.press("Enter");
      const asked = JSON.parse(await waiting);
      assert.equal(asked.question, "Und wenn die Presse ausfällt?");
      assert.equal(asked.step, 1);
      assert.match(asked.sentence, /^Ein Betrieb fragt/);

      await command("send", "--say", "Dann wartet nur Weber. Auf Presse 2 läuft nämlich nur Auftrag 130.", "--show", '{"view":5,"press":1}', "--focus", "machines,orders,customers,path,answer");
      await until(() => globalThis.unfoldly.state().saying === "Dann wartet nur Weber." && globalThis.unfoldly.state().at > 0);
      const { sim, inAside } = await state();
      assert.deepEqual([sim.press, inAside], [1, true]);
      await rest(1200);
      await shoot("answer");
    });
    await ended;
  });

  test("a session that waits is told when the page is closed", async () => {
    const { address, ended, command } = await lesson.openSession();
    let waiting;
    await browserPage(address, async ({ page }) => {
      await page.waitForSelector("#ask:not([hidden])");
      waiting = command("wait");
      await rest(500);
    });
    assert.deepEqual(JSON.parse(await waiting), { closed: true });
    await ended;
  });

  test("a spoken question holds the lesson and reaches the session by itself", async () => {
    const microphone = await lesson.spokenQuestion(SPOKEN_QUESTION);
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until, shoot }) => {
      await page.waitForSelector("#ask:not([hidden])");
      const waiting = command("wait");
      await page.click("#mic");
      await until(() => globalThis.unfoldly.state().listening);
      assert.ok((await state()).paused);
      await shoot("listening");
      assert.match(JSON.parse(await waiting).question, /Pumpen/);

      await command("send", "--say", "Dann warten alle Kunden, deren Aufträge auf diesen Pumpen laufen.");
      await until(() => globalThis.unfoldly.state().inAside && globalThis.unfoldly.state().at > 0);
      await page.click("#mic");
      await until(() => globalThis.unfoldly.state().listening);
      await page.keyboard.press("Escape");
      await until(() => !globalThis.unfoldly.state().listening);
      await rest(300);
      assert.equal((await state()).paused, false, "after a cancelled recording the lesson goes on");
    }, { microphone });
    await ended;
  });

  test("what an answer changed in the picture is gone in the next prepared question", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.click("#progress button:nth-child(6)");
      await command("send", "--say", "Dann wartet nur Weber.", "--show", '{"view":5,"press":1,"norule":1}');
      await until(() => globalThis.unfoldly.state().sim.press === 1);
      await until(isDone);
      await page.click("#suggestions button:nth-child(2)");
      await rest(300);
      const { sim } = await state();
      assert.deepEqual([sim.press, sim.norule, sim.wrong], [0, 0, 1]);

      const waiting = command("wait");
      await page.type("#question", "Wieso?");
      await page.keyboard.press("Enter");
      assert.match(JSON.parse(await waiting).sentence, /^Auftrag 125 gehört Rossi/, "the session learns which text the reader asks about");
    });
    await ended;
  });

  test("an answer that comes before the start does not disturb the first step", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ state, until }) => {
      await until(() => globalThis.unfoldly.state().saying?.startsWith("Die Antwort steckt"), 15000);
      assert.equal((await state()).inAside, false);
    }, {
      beforeStart: async () => {
        // Asking the page anything would count as a click and allow the sound.
        await rest(1000);
        await command("send", "--say", "Dann wartet nur Weber.");
        await rest(300);
      },
    });
    await ended;
  });

  test("a question typed while listening stays, and the recording ends", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      const waiting = command("wait");
      await page.click("#mic");
      await until(isListening);
      await page.type("#question", "Und die Presse?");
      await page.keyboard.press("Enter");
      await until(() => !globalThis.unfoldly.state().listening, 3000);
      await rest(700);
      assert.equal(await page.$eval("#text", (text) => text.textContent.trim()), "Und die Presse?");
      assert.equal(JSON.parse(await waiting).question, "Und die Presse?");
    }, { microphone: silence });
    await ended;
  });

  test("an answer waits until the microphone is closed", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.click("#mic");
      await until(isListening);
      await command("send", "--say", "Dann wartet nur Weber.");
      await rest(300);
      assert.match(await page.$eval("#text", (text) => text.textContent), /^Ein Betrieb fragt/);
      await page.keyboard.press("Escape");
      await until(() => globalThis.unfoldly.state().saying === "Dann wartet nur Weber.", 5000);
    }, { microphone: silence });
    await ended;
  });

  test("going on in the lesson closes the microphone", async () => {
    const { address, ended } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.click("#mic");
      await until(isListening);
      await page.click("#next");
      await until(() => !globalThis.unfoldly.state().listening, 3000);
      await rest(300);
      const { step, paused, done } = await state();
      assert.deepEqual([step, paused, done], [1, false, false]);
    }, { microphone: silence });
    await ended;
  });

  test("escape calls off a question at any moment", async () => {
    const { address, ended } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.evaluate(() => {
        const wait = () => new Promise((resolve) => setTimeout(resolve, 800));
        const { mediaDevices } = navigator;
        const open = mediaDevices.getUserMedia.bind(mediaDevices);
        mediaDevices.getUserMedia = async (wanted) => { await wait(); return open(wanted); };
        const send = globalThis.fetch;
        globalThis.fetch = async (path, options) => { if (path === "speech") { globalThis.isTranscribing = true; await wait(); } return send(path, options); };
      });
      await page.click("#mic");
      await rest(200);
      await page.keyboard.press("Escape");
      await rest(1200);
      const afterOpening = await state();
      assert.deepEqual([afterOpening.listening, afterOpening.paused], [false, false], "while the microphone opens");

      await page.click("#mic");
      await until(() => globalThis.isTranscribing);
      await page.keyboard.press("Escape");
      await rest(1500);
      const afterTranscribing = await state();
      assert.deepEqual([afterTranscribing.inAside, afterTranscribing.paused], [false, false], "while speech becomes text");
    }, { microphone: await lesson.spokenQuestion(SPOKEN_QUESTION) });
    await ended;
  });

  test("a typed question is answered while the browser still asks for the microphone", async () => {
    const { address, ended, command } = await lesson.openSession();
    await browserPage(address, async ({ page, state, until }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => new Promise(() => {}); });
      await page.click("#mic");
      await page.keyboard.press("Escape");
      await rest(300);
      assert.equal((await state()).paused, false, "escape lets the lesson go on");

      await page.click("#mic");
      await page.type("#question", "Und die Presse?");
      await page.keyboard.press("Enter");
      await command("send", "--say", "Dann wartet nur Weber.");
      await until(() => globalThis.unfoldly.state().saying === "Dann wartet nur Weber.", 3000);
      assert.equal(await page.$eval("#mic", (button) => button.disabled), false);
    });
    await ended;
  });

  test("a sentence that ends just when the reader pauses does not start the next one", () => browserPage(offline, async ({ page, state, until }) => {
    await until(isTalking);
    await page.evaluate(() => {
      const { pause } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.pause = function pauseAtTheEnd() { pause.call(this); setTimeout(() => this.dispatchEvent(new Event("ended"))); };
    });
    await page.click("#pause");
    await rest(800);
    const held = await state();
    assert.deepEqual([held.paused, held.at], [true, 0]);
    await page.click("#pause");
    await until(isTalking, 3000);
    assert.match((await state()).saying, /^Die Antwort steckt/);
  }));

  test("the English page speaks English, on its buttons and in its answers", async () => {
    const { address, ended, command } = await english.openSession();
    await browserPage(address, async ({ page, state, until, label, shoot }) => {
      await page.waitForSelector("#ask:not([hidden])");
      assert.equal(await page.$eval("html", (html) => html.lang), "en");
      assert.match((await state()).saying, /^A company asks/);
      const labels = await Promise.all(["pause", "again", "sound", "voice", "more"].map(label));
      assert.deepEqual(labels, ["Pause", "Repeat this step", "Turn the voice off", "Female voice. Switch to: Male voice", "Sources"]);
      for (const step of [1, 3, 5, 6]) {
        await page.click(`#progress button:nth-child(${step})`);
        await rest(1300);
        await shoot(`english-step-${step}`);
      }
      assert.equal(await page.$eval("#next", (button) => button.textContent), "From the start");

      await command("send", "--say", "Only Weber has to wait, e.g. until Monday. Press 2 only processes order 130.", "--show", '{"view":5,"press":1}');
      await until(() => globalThis.unfoldly.state().sim.press === 1);
      assert.equal(await page.$$eval("#text span", (sentences) => sentences.length), 2);
      await rest(1200);
      await shoot("english-answer");
      assert.equal(await page.$eval("#next", (button) => button.textContent), "Back to the topic");
    });
    await ended;
  });

  test("a wide picture shows its whole width on a tall and narrow phone", () => browserPage(offline, async ({ page, until, shoot }) => {
    // Step 3 fills the picture from side to side.
    await page.evaluate(() => document.querySelectorAll("#progress button")[2].click());
    await until(isTalking);
    await rest(1500);
    await shoot("narrow-and-tall");
    const drawnAtTheSides = await page.evaluate(() => {
      const { scene, state } = globalThis.unfoldly;
      const picture = document.getElementById("picture");
      const copy = Object.assign(document.createElement("canvas"), { width: picture.width, height: picture.height });
      const context = copy.getContext("2d");
      scene.update(0, state().sim);
      context.drawImage(picture, 0, 0);
      const colours = (x) => new Set(new Uint32Array(context.getImageData(x, 0, 1, copy.height).data.buffer));
      return [0, copy.width - 1].filter((x) => colours(x).size > 1);
    });
    assert.deepEqual(drawnAtTheSides, []);
  }, { viewport: { width: 320, height: 1000 } }));

  test("everything fits on a narrow screen", async () => {
    const { address, ended } = await lesson.openSession();
    await browserPage(address, async ({ page, until, shoot }) => {
      await page.waitForSelector("#ask:not([hidden])");
      await until(isTalking);
      await rest(800);
      await shoot("narrow");
      const outside = await page.evaluate(() => {
        const visible = ["stage", "text", "question", "mic", "next", "again", "pause", "sound", "voice", "more"];
        return visible.filter((id) => {
          const { left, top, right, bottom, width, height } = document.getElementById(id).getBoundingClientRect();
          return !width || !height || left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
        });
      });
      assert.deepEqual(outside, []);
      const [corner, stage] = await page.$$eval("#corner, #stage", (all) => all.map((part) => part.getBoundingClientRect().toJSON()).sort((a, b) => a.top - b.top));
      assert.ok(stage.top >= corner.bottom, "the buttons do not lie on the picture");
      await page.click("#more");
      await rest(300);
      await shoot("narrow-sources");
    }, { viewport: { width: 390, height: 780 }, theme: "light" });
    await ended;
  });
});
