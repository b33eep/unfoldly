import { boxPlate } from "unfoldly/drawing";
import { defineScene } from "unfoldly/scene";

export const controls = ["near"];
export const frame = { visibleHeight: 8, width: 12, height: 6.4 };

export const mount = defineScene({
  frame, camera: { position: [0, 3, 15], target: [0, 0, 0] }, parts: { block: "cobalt" },
}, ({ parts, words, label, ease }) => {
  const block = boxPlate({ w: 1, h: 1, d: 1, tintHex: 0x3565c9, lockColor: true });
  parts.block.add(block);
  label("block", words.block, { at: [0, 2, 0] });
  return ({ near }) => block.scale.setScalar(ease("size", near ? 2 : 1));
});
