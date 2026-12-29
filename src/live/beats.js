/** Splits at the ends of sentences. Numbers such as 3.5 and abbreviations before a small letter stay whole. */
export const splitSentences = (text) =>
  text.split(/(?<=[.?!])\s+(?=[\p{Lu}«„“"0-9])/u).map((sentence) => sentence.trim()).filter(Boolean);

/** Turns the text of an answer into sentences. Picture and focus belong to the first one. */
export function toBeats({ say, beats, show, focus }) {
  if (beats) return JSON.parse(beats);
  const first = { ...(show && { show: JSON.parse(show) }), ...(focus && { focus: focus.split(",") }) };
  return splitSentences(say).map((text, i) => (i ? { text } : { text, ...first }));
}
