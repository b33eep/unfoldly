// What the check of a lesson has to know about German: which numbers are written in words, and which short forms are familiar.
import { unitsInFull } from "./speech.js";

const TWO_TO_NINE = "zwei|drei|vier|fünf|sechs|sieben|acht|neun";
const FROM_TEN_ON = "elf|zwölf|\\p{L}*(?:zehn|zwanzig|drei(?:ss|ß)ig|(?:vier|fünf|sech|sieb|acht|neun)zig)(?:mal|fach\\p{L}*|er\\p{L}*)?|dutzend\\p{L}*|(?!jahrhundert|jahrtausend)\\p{L}*(?:hundert|tausend)\\p{L}*|(?:million|milliarde|billion)(?:en|n)?";
const wholeWords = (words) => new RegExp(`(?<![\\p{L}-])(?:${words})(?!\\p{L})`, "giu");

/** Amounts in words that somebody could want to look up. */
export const amountWords = wholeWords(`${FROM_TEN_ON}|(?:\\p{L}+ )?(?:prozent\\p{L}*|promille)`);

/** Small numbers, shares and multiples. They may be a claim, or count what the picture shows. */
export const smallNumberWords = wholeWords(`(?:${TWO_TO_NINE})(?:mal|fach\\p{L}*|einhalb\\p{L}*)?|eineinhalb\\p{L}*|anderthalb|(?:drei)?(?:drit|vier|fünf|sechs|sieb|ach|neun|zehn)tel[ns]?|(?:zweit|dritt|viert|fünft|sechst|siebt|acht|neunt|zehnt)e[nrsm]?|hälften?|halb(?:e[nrsm]?|ier\\p{L}*)?|(?:ver)?doppel\\p{L}*|ver(?:${TWO_TO_NINE}|zehn)fach\\p{L}*`);

/** Short forms every reader knows. The voice speaks units in full. */
export const familiarShortForms = [...unitsInFull, "US", "USA", "UK", "EU", "TV", "OK", "Chr", "Dr", "Nr", "St", "Mt", "Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

/** Short words that often follow a number, so that nobody takes them for a unit. */
export const shortWords = (
  "ab als am an auch auf aus bei bis da das dem den der des die doch ein eine er es für hat im in ist je kann mal man mehr mit nach nur ob oder pro sie sind so um und vom von vor war wenn wer wie wird wo zu zum zur " +
  "Euro Eier Grad Jahr Kilo Mal Mann Rad Tag Tage Teil Uhr"
).split(" ");
