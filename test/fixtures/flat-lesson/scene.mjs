// A drawing beside a text and a table, for the tests of flat scenes.
import { defineFlatScene } from "unfoldly/flat";

export const { mount, frame, controls } = defineFlatScene({
  controls: ["view", "level"],
  picture: ({ words }) => `<div class="beside">
    <svg viewBox="0 0 600 420">
      <rect class="soft-blue water" data-part="water" x="40" y="280" width="520" height="100"/>
      <path class="line-ink" d="M40 380H560"/>
      <text data-when="view >= 1" x="300" y="410">${words.canal}</text>
    </svg>
    <table data-part="table">
      <tr><th>${words.when}</th><th>${words.height}</th></tr>
      <tr data-part="first" data-when="view >= 1"><td>${words.before}</td><td>1 m</td></tr>
      <tr data-when="view == 2 && level > 2"><td>${words.after}</td><td>3 m</td></tr>
    </table>
  </div>`,
  update(root, { level }) {
    const water = root.querySelector(".water");
    water.setAttribute("y", 380 - level * 50);
    water.setAttribute("height", level * 50);
  },
});
