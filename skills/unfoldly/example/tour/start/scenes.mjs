import { defineFlatScene } from "unfoldly/flat";
import { beam, EYES, ship, tower } from "../shapes.mjs";

const SEA = 290; // Where the water begins.
const TOWER = 110, FOOT = 256, HEIGHT = 126, LAMP = FOOT - HEIGHT;
const SHIP = 500;

export const coast = defineFlatScene({
  controls: ["view"],
  picture: ({ words }) => `
    <svg viewBox="0 0 640 400">
      <rect class="soft-blue" data-part="sea" x="20" y="${SEA}" width="600" height="90"/>
      <g data-part="ship">${ship(SHIP, SEA)}</g>
      <g data-part="light" data-when="view >= 1">
        ${beam(TOWER + 14, LAMP, SHIP - 24, SEA - EYES)}
        <circle class="fill-gold" data-when="view == 1" cx="${TOWER}" cy="${LAMP}" r="13"/>
      </g>
      <g data-part="tower" data-when="view >= 2">
        <path class="soft-grey line-grey" d="M20 380V262Q90 236 190 ${SEA}L230 380Z"/>
        ${tower(TOWER, FOOT, HEIGHT)}
      </g>
      <text class="big" data-when="view >= 3" x="${SHIP}" y="215">${words.question}</text>
    </svg>`,
});
