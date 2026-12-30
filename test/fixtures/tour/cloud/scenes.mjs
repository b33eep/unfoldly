// Two pictures of one chapter in one file. Each has a name of its own.
import { defineFlatScene } from "unfoldly/flat";

export const drops = defineFlatScene({
  controls: ["view"],
  picture: () => `<svg viewBox="0 0 600 400">
    <ellipse class="soft-grey" data-part="cloud" cx="300" cy="90" rx="150" ry="50"/>
    <path class="line-blue" data-when="view >= 1" d="M240 170v60M300 170v60M360 170v60"/>
    <path class="soft-green" data-part="hill" d="M40 380Q300 180 560 380z"/>
  </svg>`,
});

export const ways = defineFlatScene({
  controls: ["view"],
  picture: ({ words }) => `<ol class="steps"><li data-when="view >= 1">${words.away}</li><li data-when="view >= 2">It goes down</li><li>It dries</li></ol>`,
});
