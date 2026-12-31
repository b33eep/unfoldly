import { defineFlatScene } from "unfoldly/flat";
import { tower } from "../shapes.mjs";

const BEGIN = 130, END = 400, ROUND = 135; // The line of time, and how long it takes until a rhythm begins again.
const RHYTHMS = { north: [0, 32], south: [0] }; // When in a round each tower flashes.

const flash = (x, y, height) => `<rect class="fill-gold" x="${x}" y="${y - height}" width="16" height="${height}" rx="3"/>`;

/** A tower, and beside it its line of time. `from` is the view that shows its flashes. */
const towerWithRhythm = ({ part, name, y, from }) => `
  <g data-part="${part}">
    ${tower(66, y, 96)}
    <text class="quiet" x="66" y="${y + 30}">${name}</text>
    <path class="line-grey" data-when="view >= 1" d="M${BEGIN} ${y}H${END}"/>
    <g data-when="view >= ${from}">${[0, ROUND].flatMap((round) => RHYTHMS[part].map((at) => flash(BEGIN + 14 + round + at, y - 3, 56))).join("")}</g>
  </g>`;

const LIST = 440; // Where the page of the list begins.
const row = ({ part, name, y }) => `<text class="left" x="${LIST + 18}" y="${y}">${name}</text>${RHYTHMS[part].map((at) => flash(LIST + 104 + at * 0.8, y + 2, 24)).join("")}`;

export const rhythms = defineFlatScene({
  controls: ["view"],
  picture: ({ words }) => `
    <svg viewBox="0 0 640 390">
      ${towerWithRhythm({ part: "north", name: words.north, y: 150, from: 2 })}
      ${towerWithRhythm({ part: "south", name: words.south, y: 330, from: 3 })}
      <text class="quiet right" data-when="view >= 1" x="${END}" y="180">${words.time}</text>
      <g data-part="list" data-when="view >= 4">
        <rect class="fill-card line-grey" x="${LIST}" y="90" width="180" height="190" rx="6"/>
        <rect class="no-fill line-ink" x="${LIST + 8}" y="146" width="164" height="44" rx="6"/>
        <text class="quiet" x="${LIST + 90}" y="126">${words.list}</text>
        ${row({ part: "north", name: words.north, y: 176 })}
        ${row({ part: "south", name: words.south, y: 238 })}
      </g>
    </svg>`,
});
