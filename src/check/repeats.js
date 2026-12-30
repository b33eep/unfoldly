// Finds what a listener would hear twice: sentences in different chapters that share those words which are rare in the tour.

// Of a word its beginning, so that "cell" and "cells" or "Zelle" and "Zellen" are the same.
const LETTERS_OF_WORD = 6;
const LEAST_SHARED = 3;
// Tried on a tour of 231 sentences: it names four, two of them told twice without need, and below it come sentences that only speak of the same thing.
const ALIKE = 0.35;

const wordsIn = (text) => [...new Set((text.match(/[\p{L}\p{N}]+/gu) ?? []).map((word) => word.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").slice(0, LETTERS_OF_WORD)))];
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

/** `sentences` come in the order they are told, each with its `chapter`, `place` and `text`. Asks about each one that says nearly what an earlier chapter has said. */
export function repeatedSentences(sentences) {
  const read = sentences.map((sentence) => ({ ...sentence, words: wordsIn(sentence.text) }));
  const found = Map.groupBy(read.flatMap(({ words }) => words), (word) => word);
  /** The rarer a word is, the more it says that two sentences share it. */
  const weigh = (words) => sum(words.map((word) => Math.log(1 + read.length / found.get(word).length) ** 2));
  const likeness = (one, other) => {
    const shared = one.words.filter((word) => other.words.includes(word));
    return shared.length < LEAST_SHARED ? 0 : weigh(shared) / Math.sqrt(weigh(one.words) * weigh(other.words));
  };
  return read.flatMap((sentence, i) => {
    const [closest] = read.slice(0, i).filter(({ chapter }) => chapter !== sentence.chapter)
      .map((earlier) => ({ earlier, likeness: likeness(sentence, earlier) })).toSorted((one, other) => other.likeness - one.likeness);
    if (!closest || closest.likeness < ALIKE) return [];
    const { place, text } = closest.earlier;
    return [{ place: sentence.place, message: `"${sentence.text}" is close to ${place}: "${text}" Does the listener need it twice, and do both say the same?` }];
  });
}
