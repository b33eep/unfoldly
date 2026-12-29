const BEFORE_A_NUMBER = /(?<=[.?!])\s+(?=\d)/g;

/** Splits at the ends of sentences. The language knows which periods do not end one, such as in "e.g." */
export function splitSentences(written, { code, periodsInside }) {
  const text = written.replace(/\s+/g, " ").trim();
  const inside = periodsInside ? [...text.matchAll(periodsInside)].map((match) => [match.index, match.index + match[0].length]) : [];
  const isSentenceStart = (at) => {
    const end = text.slice(0, at).trimEnd().length;
    const continues = /^\p{Ll}/u.test(text.slice(at)) || inside.some(([from, to]) => end > from && end <= to);
    return at === 0 || !continues;
  };
  const found = [...new Intl.Segmenter(code, { granularity: "sentence" }).segment(text)].map(({ index }) => index);
  // The segmenter does not see that "3 orders wait." begins a sentence.
  const beforeNumbers = [...text.matchAll(BEFORE_A_NUMBER)].map((gap) => gap.index + gap[0].length);
  const starts = [...new Set([...found, ...beforeNumbers])].filter(isSentenceStart).sort((a, b) => a - b);
  return starts.map((start, i) => text.slice(start, starts[i + 1]).trim());
}

/** Turns the text of an answer into sentences. Picture and focus belong to the first one. */
export function toBeats({ say, beats, show, focus }, language) {
  if (beats) return JSON.parse(beats);
  const first = { ...(show && { show: JSON.parse(show) }), ...(focus && { focus: focus.split(",") }) };
  return splitSentences(say, language).map((text, i) => (i ? { text } : { text, ...first }));
}
