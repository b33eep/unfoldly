// What several chapters draw, so that it looks the same in all of them.

/** A tower whose foot stands at (x, y). Its lamp is `height` above that. */
export const tower = (x, y, height) => `
  <path class="soft-grey line-grey" d="M${x - 14} ${y}L${x - 8} ${y - height + 10}H${x + 8}L${x + 14} ${y}Z"/>
  <rect class="fill-gold" x="${x - 8}" y="${y - height - 7}" width="16" height="15" rx="2"/>
  <path class="line-grey soft-grey" d="M${x - 12} ${y - height - 8}L${x} ${y - height - 20}L${x + 12} ${y - height - 8}Z"/>`;

/** How far above the water the crew of the ship looks out. A beam that reaches them ends there. */
export const EYES = 26;

/** A ship that floats at (x, y). */
export const ship = (x, y) => `
  <path class="soft-violet line-violet" d="M${x - 44} ${y - 12}H${x + 44}L${x + 34} ${y + 8}H${x - 34}Z"/>
  <rect class="soft-violet line-violet" x="${x - 14}" y="${y - 34}" width="36" height="22" rx="3"/>
  <rect class="fill-violet" x="${x - 8}" y="${y - EYES - 3}" width="10" height="7"/>
  <rect class="fill-violet" x="${x + 8}" y="${y - EYES - 3}" width="10" height="7"/>`;

export const beam = (x1, y1, x2, y2) => `<path class="line-gold thick" d="M${x1} ${y1}L${x2} ${y2}"/>`;
