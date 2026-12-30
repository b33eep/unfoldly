# unfoldly

**Ask how something works, and watch it explained.**

Some things are hard to understand from text alone: how headphones cancel noise, how a motor turns, what inflation does to your money. You read the answer and still have no picture
in your head.

unfoldly draws that picture. It starts with something you know, adds one thing at a time, and tells you about it aloud. When you wonder about something, ask right there, by typing
or speaking.

It is a plugin for [Claude Code](https://code.claude.com), for curious people of any age. Say who it is for, and it explains it that way:

```
/unfoldly How can headphones cancel noise? For a 15-year-old
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/noise-cancelling.dark.png">
  <img src="docs/pictures/noise-cancelling.light.png" alt="Three steps of one lesson. First somebody with headphones sits in a bus, and noise comes from the left. Then one ear cup from close by, where a microphone meets the wave of the noise. At last the cup is cut open: a second, opposite wave meets the noise in front of the ear, and an almost flat line is left.">
</picture>

These are three of the five steps the command made for this question. The page tells them aloud, and the picture changes with each sentence.

Ask for a large topic in detail, and a voice leads you through it:

```
/unfoldly How does the power grid work, in detail?
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/guided-tour.dark.png">
  <img src="docs/pictures/guided-tour.light.png" alt="A guided tour about the power grid. At the left the list of its eleven chapters, with the fourth one open. Beside it a drawing: the voltage goes up from the power station to the long lines and then down in steps to a house with a kettle, and the step the voice speaks of is bright. Below are the sentences, with the one being told marked, the time, 6:03 of 21:54, and a field to ask in.">
</picture>

This tour has eleven chapters and lasts 22 minutes. The part the voice speaks of is bright, and you can ask at any moment.

- **Be led through a large topic.** Ask for one "in detail", and you get a guided tour: start it once, and the voice goes through all chapters by itself, with a new picture for each scene. It opens with the first chapter, and
  the others arrive while you listen. Short on time? Take only the most important chapters.
- **Have your own documents explained.** Name a file or a folder, such as a contract or an offer, and the page is made from it. The sources button shows for each sentence which file it is from.
- **Go deeper where you want to.** When you ask something the pictures cannot show, Claude offers to make a chapter about it.
- **Try it yourself** where that shows more than watching: move the block under the lever, and see where it gets easy.
- **Ask on the page**, by typing or speaking. The answer comes from your Claude session, is spoken, and can change the picture.
- **Keep the page.** It is one HTML file with its voices inside. It works offline and on a phone. Only asking, and chapters that are still being made, need the session.
- **In your language.** English and German have a voice. For any other language you get the lesson in English.

## What you need

| | |
|---|---|
| [Claude Code](https://code.claude.com/docs/en/setup) | |
| [Node.js](https://nodejs.org) 24 or later | If your usual Node is older and you use nvm, a newer one beside it is found |
| [Google Chrome](https://www.google.com/chrome/) | The command looks at every picture in it before it shows you the page. The finished page opens in your usual browser |
| On Windows: [Git for Windows](https://git-scm.com/downloads/win) | Claude runs the commands of the plugin in the Git Bash that comes with it. Install it once with the usual settings, there is nothing to set up |
| [ffmpeg](https://ffmpeg.org), optional | Makes a page about five times smaller: a short one 2 MB instead of 12, a guided tour about 25 MB instead of more than 100. Install it if you want tours |

It is developed on macOS. Every change is tried on Windows and Linux as well, from the first download to an answer on the open page. Windows on ARM is not supported: the voice program does not exist for it.
Your browser has to draw in 3D (WebGL), as it does on any usual computer. A virtual machine without a graphics card may not: there checking a lesson takes minutes instead of
seconds, and the finished page does not start unless you start Chrome with `--enable-unsafe-swiftshader`.

## Install

Type this in Claude Code (2.1.275 or later), then start a new session:

```
/plugin install unfoldly --marketplace b33eep/unfoldly
```

To get a newer version, run `claude plugin update unfoldly@unfoldly` in a terminal. The [changelog](CHANGELOG.md) says what is new. To remove it, run `claude plugin uninstall unfoldly@unfoldly`, then delete `~/.cache/unfoldly` and
the one folder of the voice named in the table below.

## What is downloaded

All of it comes with the first lesson, once, about 1 GB together:

| What | Size | From | Where it goes |
|---|---|---|---|
| Packages for drawing, building and hearing | 100 MB, again with each new version | npm | `node_modules` in the plugin's folder |
| The voice program | 8 MB | GitHub | `~/.cache/unfoldly` |
| The voice of a language, for each language you use | 220 MB | Hugging Face | `~/.cache/huggingface/hub/models--kyutai--pocket-tts-without-voice-cloning`. Other programs keep their models beside it |
| The hearing model. It understands your spoken questions, and finds words the voice says wrong | 670 MB | Hugging Face | `~/.cache/unfoldly` |

Your lessons are in `~/unfoldly`, a folder for each topic. `~` is your home folder, on Windows `C:\Users\<your name>`: there the lessons are in `C:\Users\<your name>\unfoldly`.

[NOTICE](NOTICE) names every part, who made it, and its license.

## What stays on your machine

- **Your voice.** Speech becomes text on your machine, and the recording is not kept.
- **The spoken lesson.** It is made on your machine, too.
- **The page.** While it is open, a small server hands it to your browser. Only your own machine can reach it.

unfoldly counts and reports nothing, and it switches off the reports of the library that downloads the voice. What does leave your machine is what leaves it in every Claude session: your topic and the text of your questions go to Claude, and
Claude searches the web for facts.

**Your own documents.** Claude is told to read them only when your request names them or brings them along, and never to change them. Their text goes to Claude like everything a session reads. Claude is told that nothing from them may get into a search on the web. The page holds names and figures from them, says so at its start, and names the files without their folders. unfoldly publishes nothing, so look through the page before you
pass it on.

If you have the skill `last30days`, Claude can use it for topics where it helps to know what people experience. You do not need it.

A lesson is a small program that Claude writes for you. Build or check only lessons you trust, as with any code from somebody else. [SECURITY.md](SECURITY.md) says more.

## Add a language

A language is one folder in `languages`, named after its code, such as `fr`. No other code changes. It holds the texts of the page, two voices, and how numbers and
abbreviations are spoken. [CONTRIBUTING.md](CONTRIBUTING.md#a-new-language) goes through it.

## Draw a scene of your own

A lesson is two files: a scene that draws the picture, and the sentences that change it. [`skills/unfoldly/example`](skills/unfoldly/example) is a small complete one,
[`skills/unfoldly/example/flat`](skills/unfoldly/example/flat) one with a flat picture in HTML and SVG, and [`skills/unfoldly/example/tour`](skills/unfoldly/example/tour) a tour with three chapters. Copy one of them, change it, and look at it:

```bash
node src/start.js check my-lesson/en.mjs --out my-lesson
node src/start.js build my-lesson/en.mjs --out my-lesson
node src/start.js open my-lesson/<id>.en.html
```

`check` names what is wrong and writes a picture of every step and every sentence. [`picture.md`](skills/unfoldly/references/picture.md) describes the building blocks, and
[`story.md`](skills/unfoldly/references/story.md) what goes into a lesson file. For a tour it is [`tour.md`](skills/unfoldly/references/tour.md).

## License

MIT, see [LICENSE](LICENSE). The drawing engine is [Visualize](https://github.com/Aaryan1524/Visualize) by Aaryan.
