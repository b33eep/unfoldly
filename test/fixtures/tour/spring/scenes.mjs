import { defineFlatScene } from "unfoldly/flat";

export const glass = defineFlatScene({
  controls: ["level"],
  picture: () => '<p class="huge" data-when="level < 3">Not full</p><p class="huge" data-when="level >= 3">Full</p>',
});
