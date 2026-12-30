# A flat picture

A flat scene is written in HTML and SVG. What makes a good picture stands in `picture.md`: its first section holds here, too. So does its list "Look at every picture".
The example is the folder `example/flat`, beside the one this file is in: a scene and its lesson.

## The scene file

```js
import { defineFlatScene } from "unfoldly/flat";

export const { mount, frame, controls } = defineFlatScene({
  controls: ["view", "level"],                       // the names a lesson can change
  picture: ({ words }) => `<svg viewBox="0 0 640 400">…</svg>`,   // all of it, also what comes later
  update(root, { view, level }) { … },               // optional: what the markup cannot say
});
```

In a chapter of a tour one file holds all its flat scenes, each with a name of its own: `export const lockFills = defineFlatScene({ … })`. See `tour-chapter.md`.

**The picture follows from the controls alone.** All of it is there from the beginning, and the controls say what is to be seen:

| In the markup | What it does |
|---|---|
| `data-when="view >= 2"` | It is to be seen only while this is true. Its place stays free, so nothing jumps. See below for what can stand there |
| `data-on="view == 3"` | It has the class `on` while this is true: a card, a box or a row is marked |
| `data-part="ship"` | A part the lesson names in `parts` and points out with `focus`. The other parts step back. What has no `data-part` always stays as it is, so give one to everything that shall step back |
| `class="swap"` around several things | They stand in the same place, for texts that take turns. Give each a `data-when` |
| `class="moves"` | It glides when `update` gives it another `style.transform`, instead of jumping: `translate(120px, 0)`, `rotate(20deg)`, `scale(2)`. Nothing else glides, not a changed `y` or `height` |
| `class="moves level"` | It grows and sinks from its lower edge, for water, a bar, a pile: draw it full and set `style.transform = "scaleY(0.4)"` |

A condition compares controls with numbers: `==`, `!=`, `>=`, `<=`, `>`, `<`. Several are joined with `&&` or `||`, without brackets: `view == 1 || view == 4 && level < 3`. Nothing else can stand there.

`words` come as texts: a `<` in them is shown and never begins a tag. So write markup into the picture, not into the words.

`update` gets the picture and all controls, once at the beginning and after every change. It has to give the same picture for the same controls, whatever was there before. Take it for what is calculated: a level, a place, a number that is written. A control the reader
can move (`try` in the lesson) needs a right picture at every value.

## Drawing

**Draw the thing, not a word in a box.** Ask first what one would see: the wall cut open, the parcel on the belt, the two curves that cross. A course of events is one drawing in which something moves on, not a chain of boxes.

- **`viewBox` at most 640 wide**, and 300 to 420 high: a drawing alone nearer to 420, because a phone has more height than width to give. A wider or a higher one gets so small there that nobody can read it. Fill it, and leave 20 units to each edge: what lies beyond is cut off there.
- **Text:** `<text x y>` is 24 units high, bold, with its middle at `x` and its lower edge at `y`. Take nothing smaller, on a phone that is the least one can read: a sign in a coin needs a coin of 40. `quiet` makes it light and grey, `big` large, `left` and `right` say which end `x` is. A letter is about 13 units wide, and a text does not wrap: three words at most. What is longer goes beside the drawing in HTML.
- **Colours are classes**, so that dark and light both work. Never write a colour yourself. `fill-blue` fills, `soft-blue` fills palely, for surfaces, and `line-blue` draws the outline. The same for `red`, `green`, `gold`, `violet`, `teal`. Also `fill-accent`, `line-accent`,
  `fill-ink`, `line-ink`, `fill-grey`, `line-grey`, `soft-grey`, `fill-card`, `fill-ground`, and for lines `no-fill`, `thick`, `dashed`.
- **Movement:** `flowing` lets dots run along a line, from its beginning to its end. `turning` turns a thing around its middle. Both only where it really moves.
- **`moves` and `turning` take over the `transform` of their element.** When it needs one for its place, put a `<g>` around it that has the place.
- **An arrow** is a line with a head: `<defs><marker id="tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path class="fill-grey" d="M0 0L10 5L0 10z"/></marker></defs>` and `<path class="line-grey no-fill" d="…" marker-end="url(#tip)"/>`.
- **A curve, or many bars over time,** is calculated from the numbers it stands for, never drawn by eye. Write the numbers of its first and last point beside it, and say them.
- What is there many times comes out of code: `${Array.from({ length: 8 }, (_, i) => cell(60 + i * 70, 300)).join("")}`. A thing needs an outline, a clear silhouette and two or three details, such as the windows of a house.

## Blocks

| To show | Markup |
|---|---|
| A drawing with something beside it. On a phone it stands below | `<div class="beside"><svg …></svg><div>…</div></div>` |
| A table | `<table><tr><th>…</th></tr><tr data-part="…"><td>…</td></tr></table>`, three columns at most |
| Two things compared | `<div class="duo"><div class="card">…</div><span class="to">or</span><div class="card">…</div></div>` |
| Two to four things side by side | `<div class="cards"><div class="card" data-part="…"><svg …></svg><b>Name</b><p>One sentence</p></div>…</div>` |
| A chain, each leading to the next | `<div class="flow"><div class="box"><b>First</b><small>what happens</small></div><span class="to">→</span><div class="box">…</div></div>` |
| Amounts true to scale, up to about six | `<div class="bars"><div data-when="view >= 1"><span>Name</span><i class="blue" style="--share: 60%"></i><b>60 days</b></div>…</div>` |
| Steps, points | `<ol class="steps"><li>…</li></ol>`, `<ul class="points"><li>…</li></ul>` |
| One large number | `<b class="huge">1 : 50</b>` in a card |
| A sentence to keep | `<p class="note">…</p>` |
| A screen, a letter, a form | `<div class="screen"><header>Its title</header><div>…</div></div>` |

`card`, `box` and `note` take a colour as well: `card red`. Several blocks below each other share the height, and a drawing gets nearly half of it.

**The page makes the picture larger or smaller as a whole until it fits.** The more there is, the smaller everything gets, on a phone first. `check` names the smallest text that cannot be read there, with the number of others, what is cut off, and texts that lie on each other. Then leave something out: that is nearly always better than smaller.
Every text in the picture comes from `words`, as in 3D, apart from numbers and signs.
