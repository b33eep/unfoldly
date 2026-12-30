import { defineFlatScene } from "unfoldly/flat";
import { beam, EYES, ship, tower } from "../shapes.mjs";

// The sea from far away: the top of a large circle, much more curved than the real one.
const RADIUS = 500, TOP = 170, MIDDLE = 320;
const TOWER = 80, SHIP = 560;
const seaAt = (x) => TOP + RADIUS - Math.sqrt(RADIUS ** 2 - (x - MIDDLE) ** 2);

const FOOT = seaAt(TOWER) - 4; // The tower stands on a small rock.

// The ship lies on the slope of the water, so its crew looks out a little to the right of it.
const TILT = Math.asin((SHIP - MIDDLE) / RADIUS);
const CREW = { x: SHIP + EYES * Math.sin(TILT), y: seaAt(SHIP) - EYES * Math.cos(TILT) };
const TILT_IN_DEGREES = (TILT * 180) / Math.PI;

/** Where a straight line of light that just touches the sea gets to at the ship, as a y of the drawing: a smaller one is higher up. */
function yAtShip(lampY) {
  const across = MIDDLE - TOWER, down = TOP + RADIUS - lampY;
  const angle = Math.atan2(down, across) - Math.asin(RADIUS / Math.hypot(across, down));
  return lampY + Math.tan(angle) * (CREW.x - TOWER);
}

export const curve = defineFlatScene({
  controls: ["view", "height"],
  picture: ({ words }) => `
    <svg viewBox="0 0 640 350">
      <path class="soft-grey line-grey" data-part="tower" d="M50 ${seaAt(50)}Q56 ${FOOT} 70 ${FOOT}H90L${TOWER} ${seaAt(TOWER)}Z"/>
      <path class="soft-blue line-blue" data-part="sea" d="M20 330V${seaAt(20)}A${RADIUS} ${RADIUS} 0 0 1 620 ${seaAt(620)}V330Z"/>
      <g class="light" data-part="light" data-when="view >= 1"></g>
      <g class="tower" data-part="tower"></g>
      <g data-part="ship"><g transform="rotate(${TILT_IN_DEGREES} ${SHIP} ${seaAt(SHIP)})">${ship(SHIP, seaAt(SHIP))}</g></g>
      <text class="quiet" x="${MIDDLE}" y="270">${words.sea}</text>
    </svg>`,
  update(root, { height }) {
    const lampY = FOOT - height;
    root.querySelector(".tower").innerHTML = tower(TOWER, FOOT, height);
    root.querySelector(".light").innerHTML = beam(TOWER + 12, lampY, CREW.x, Math.min(yAtShip(lampY), CREW.y));
  },
});

// Both pictures of `reach`: how far two lamps reach, true to scale, and where a tower can be short.
const LEFT = 60, KILOMETRE = 32;
const lampWithReach = ({ name, foot, height, kilometres }) => `
  ${tower(LEFT, foot, height)}
  ${beam(LEFT + 14, foot - height, LEFT + 14 + kilometres * KILOMETRE, foot - height)}
  <text class="left" x="${LEFT + 30}" y="${foot - height - 16}">${name}</text>
  <text class="right" x="${LEFT + 14 + kilometres * KILOMETRE}" y="${foot - height + 34}">${kilometres}&nbsp;km</text>
  <path class="line-blue" d="M20 ${foot}H620"/>`;

const WATER = 300, LAMPS = 110;

export const reach = defineFlatScene({
  controls: ["view"],
  picture: ({ words }) => `
    <svg viewBox="0 0 640 390">
      <g data-when="view <= 1">
        <g data-part="low">${lampWithReach({ name: words.low, foot: 120, height: 40, kilometres: 8 })}</g>
        <g data-part="high" data-when="view == 1">${lampWithReach({ name: words.high, foot: 360, height: 160, kilometres: 16 })}</g>
      </g>
      <g data-when="view >= 2">
        <rect class="soft-blue" x="20" y="${WATER}" width="600" height="40"/>
        <path class="line-gold dashed" d="M40 ${LAMPS}H600"/>
        <g data-part="beach"><path class="soft-grey line-grey" d="M60 340L90 288H230L280 340Z"/>${tower(160, 288, 288 - LAMPS)}<text x="170" y="374">${words.beach}</text></g>
        <g data-part="cliff"><path class="soft-grey line-grey" d="M380 340L396 190H560L580 340Z"/>${tower(478, 190, 190 - LAMPS)}<text x="480" y="374">${words.cliff}</text></g>
      </g>
    </svg>`,
});
