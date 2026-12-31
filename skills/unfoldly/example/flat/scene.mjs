// A lock, cut open from the side. The ship floats, so it goes wherever the water goes.
import { defineFlatScene } from "unfoldly/flat";

const BOTTOM = 330, LOW = 90, HIGH = 210; // How deep the water is on both sides, in units of the drawing.
const GATES = { lower: 210, upper: 430 };
const WAITING = 115, INSIDE = 320, THROUGH = 525; // Where the ship is.

const ship = `
  <path class="soft-gold line-gold" d="M-62 -14H62L46 14H-48Z"/>
  <rect class="soft-gold line-gold" x="-46" y="-42" width="32" height="28" rx="3"/>
  <rect class="fill-gold" x="-2" y="-28" width="18" height="14"/><rect class="fill-gold" x="22" y="-28" width="18" height="14"/>`;

/** Shut, a gate is a thick line. Open, it lies against the wall behind the water, and only its place is left. */
const gate = (x, isShut) => `<g data-part="gates">
  <path class="line-grey dashed" d="M${x} 100V${BOTTOM}"/>
  <path class="line-ink thick" data-when="${isShut}" d="M${x} 100V${BOTTOM}"/>
</g>`;

export const { mount, frame, controls } = defineFlatScene({
  controls: ["view", "level"],
  picture: ({ words }) => `
    <svg viewBox="0 0 640 390">
      <rect class="soft-blue" data-part="lower" x="20" y="${BOTTOM - LOW}" width="${GATES.lower - 26}" height="${LOW}"/>
      <g data-part="chamber"><rect class="soft-blue moves level water" x="${GATES.lower + 6}" y="${BOTTOM - HIGH}" width="${GATES.upper - GATES.lower - 12}" height="${HIGH}"/></g>
      <rect class="soft-blue" data-part="upper" x="${GATES.upper + 6}" y="${BOTTOM - HIGH}" width="184" height="${HIGH}"/>
      <path class="line-grey thick" d="M20 ${BOTTOM + 3}H620"/>
      ${gate(GATES.lower, "view >= 1")}${gate(GATES.upper, "view <= 3")}
      <path class="line-blue thick flowing no-fill" data-part="pipe" data-when="view == 2" d="M500 312H350"/>
      <g data-part="ship"><g class="moves ship">${ship}</g></g>
      <text class="quiet" x="112" y="368">${words.lower}</text>
      <text class="quiet" x="528" y="368">${words.upper}</text>
      <text data-when="view >= 1" x="320" y="368">${words.chamber}</text>
    </svg>
    <div class="swap">
      <p class="note" data-when="view == 2">${words.filling}</p>
      <p class="note" data-when="view >= 3">${words.level}</p>
    </div>`,
  update(root, { view, level }) {
    const depth = LOW + level * (HIGH - LOW);
    root.querySelector(".water").style.transform = `scaleY(${depth / HIGH})`;
    const x = view === 0 ? WAITING : view === 4 ? THROUGH : INSIDE;
    root.querySelector(".ship").style.transform = `translate(${x}px, ${BOTTOM - depth - 6}px)`;
  },
});
