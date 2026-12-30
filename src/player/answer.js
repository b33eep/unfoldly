/**
 * Prepares an answer of the session to be told, and returns its `beats` and the picture they begin `from`. What it changes in the picture means another one when
 * the reader has left the place the question was asked at, so then it changes nothing. `picture` is the one of the lesson there, and `seen` what the reader has before them:
 * an answer without a picture of its own talks about that. It hands nothing over to try, because nobody has checked that.
 */
export function prepareAnswer(answer, { isHere, picture, seen }) {
  const beats = answer.beats.map((beat) => ({ ...beat, try: undefined, ...(!isHere && { show: undefined, focus: undefined }) }));
  return { beats, from: beats.some((beat) => beat.show) ? picture : seen };
}
