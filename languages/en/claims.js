// What the check of a lesson has to know about English: which numbers are written in words, and which short forms are familiar.
import { unitsInFull } from "./speech.js";

const FROM_TEN_ON = "ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty(?:-\\p{L}+)?|(?:twen|thir|for|fif|six|seven|eigh|nine)ties|dozens?|hundreds?|thousands?|(?:m|b|tr)illions?";
const wholeWords = (words) => new RegExp(`(?<![\\p{L}-])(?:${words})(?!\\p{L})`, "giu");

/** Amounts in words that somebody could want to look up. */
export const amountWords = wholeWords(`${FROM_TEN_ON}|(?:\\p{L}+ )?per ?cent(?:age points?)?`);

/** Small numbers, shares and multiples. They may be a claim, or count what the picture shows. */
export const smallNumberWords = wholeWords("two|three|four|five|six|seven|eight|nine|half|halves|halv(?:ed|ing)|(?:third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|quarter)s?|every (?:second|other)|twice|\\p{L}+fold|(?:doubl|tripl|trebl|quadrupl)(?:e|es|ed|ing)");

/** Short forms every reader knows. The voice speaks units in full. The endings follow a number, as in "3rd". */
export const familiarShortForms = [
  ...unitsInFull, "US", "USA", "UK", "EU", "TV", "OK", "BC", "AD", "BCE", "CE", "AM", "PM", "pm",
  "Mr", "Mrs", "Ms", "Dr", "Jr", "Sr", "St", "Mt", "vs", "st", "nd", "rd", "th",
  "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun",
];

/** Short words that often follow a number, so that nobody takes them for a unit. */
export const shortWords = (
  "A I a am an and are as at but by can for from had has have if in is it its men more no not of on or per so than that the they this times to up was were who will with " +
  "cars cent cups days eggs feet jobs legs tons year"
).split(" ");
