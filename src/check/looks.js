// The ways a reader may see a page.

const WIDE = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
// With the bars of the browser, or a phone from some years ago.
const SMALL_PHONE = { width: 375, height: 620 };
/**
 * The ways a reader may see the page. The first one is used for everything that needs only one, and for a picture of each sentence.
 * Those without `columns` have no pictures of their own. What is dark is cut off unseen in the dark, so a phone is looked at in both
 * themes. What is flat gets smaller where there is less room, so its letters are measured on a small phone as well. In a wide window there is mostly room beside the picture, so its light look is content with the end of each step.
 */
export const LOOKS = [
  { name: "dark", theme: "dark", viewport: WIDE, size: "in a wide window", columns: 2 },
  { name: "light", theme: "light", viewport: WIDE, size: "in a wide window", columns: 2, isOnlyAtEnd: true },
  { name: "phone", theme: "dark", viewport: PHONE, size: "on a phone", columns: 4 },
  { name: "phone-light", theme: "light", viewport: PHONE, size: "on a phone" },
  { name: "small-phone", theme: "dark", viewport: SMALL_PHONE, size: "on a small phone", isOnlyForLetters: true },
];
