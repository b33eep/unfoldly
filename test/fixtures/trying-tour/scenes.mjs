import { defineFlatScene } from "unfoldly/flat";

export const width = defineFlatScene({
  controls: ["width", "named"],
  picture: () => `<svg viewBox="0 0 600 300"><rect class="soft-blue water" data-part="water" x="50" y="100" width="500" height="25"/><text data-when="named == 1" x="300" y="60">Pipe</text></svg>`,
  update(root, { width: size }) { root.querySelector(".water").setAttribute("height", size * 25); },
});

export const valve = defineFlatScene({
  controls: ["way"],
  picture: () => '<div class="duo"><p class="card" data-on="way == 1">Left</p><span class="to">or</span><p class="card" data-on="way == 2">Right</p></div>',
});

export const over = defineFlatScene({ controls: [], picture: () => '<p class="huge">Over</p>' });
