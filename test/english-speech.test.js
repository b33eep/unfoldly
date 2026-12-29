import assert from "node:assert/strict";
import { test } from "node:test";
import { numberInWords, toSpeech } from "../languages/en/speech.js";

const speaks = (cases) => { for (const [written, spoken] of cases) assert.equal(toSpeech(written), spoken); };

test("English numbers are written out", () => {
  const cases = {
    0: "zero", 7: "seven", 12: "twelve", 21: "twenty-one", 30: "thirty", 101: "one hundred one", 125: "one hundred twenty-five",
    36400: "thirty-six thousand four hundred", 1000000: "one million", 2500000: "two million five hundred thousand", 8000000000: "eight billion", "07": "zero seven",
  };
  for (const [digits, words] of Object.entries(cases)) assert.equal(numberInWords(digits), words);
});

test("English years, decades, dates and ranges", () => speaks([
  ["In 1984 and 1905.", "In nineteen eighty-four and nineteen oh five."],
  ["In 1900, 2000, 2008 and 2026.", "In nineteen hundred, two thousand, two thousand eight and twenty twenty-six."],
  ["In the 1970s and 80s, or the '90s.", "In the nineteen seventies and eighties, or the nineties."],
  ["The 1st, 2nd, 12th and 21st order.", "The first, second, twelfth and twenty-first order."],
  ["On May 3, 2026.", "On May third, twenty twenty-six."],
  ["For 10–20 people and 5-10 km.", "For ten to twenty people and five to ten kilometers."],
  ["From 9:00–17:00, or at 3 A.M.", "From nine o'clock to seventeen o'clock, or at three A.M."],
  ["A ratio from 1:10 to 1:50.", "A ratio from one to ten to one to fifty."],
  ["Open 8:30–11:30 a.m.", "Open eight thirty to eleven thirty a.m."],
  ["On Dec. 7, 1941.", "On December seventh, nineteen forty-one."],
  ["The ratio is 1:10.", "The ratio is one to ten."],
  ["At 2:30 p.m., 2.30 pm, at 9:05 and at 10:00.", "At two thirty p.m., two thirty pm, at nine oh five and at ten o'clock."],
  ["From 1990–2000.", "From nineteen ninety to two thousand."],
  ["In 1969 – 8 years later.", "In nineteen sixty-nine – eight years later."],
]));

test("English decimals and units", () => speaks([
  ["About 3.5% of 1,200.", "About three point five percent of one thousand two hundred."],
  ["At -5 °C and 300 km/h.", "At minus five degrees Celsius and three hundred kilometers per hour."],
  ["It flies at 30,000–40,000 feet.", "It flies at thirty thousand to forty thousand feet."],
  ["About 20%-30%, or –5 °C.", "About twenty percent to thirty percent, or minus five degrees Celsius."],
  ["CO₂ and 1,200 cm³.", "CO two and one thousand two hundred cubic centimeters."],
  ["Open 24/7.", "Open twenty-four, seven."],
  ["So 5 - 3 = 2, ±0.5 mm, and 10⁻³ m.", "So five minus three equals two, plus or minus zero point five millimeters, and ten to the power of minus three meters."],
  ["So 3 + 4 = 7, and 7/8.", "So three plus four equals seven, and seven over eight."],
  ["Steps 1,2,3.", "Steps one, two, three."],
  ["Chapter 3.2.1 explains it.", "Chapter three point two point one explains it."],
  ["After 1 km and 2.05 m.", "After one kilometer and two point zero five meters."],
  ["Light travels 300,000 km/s.", "Light travels three hundred thousand kilometers per second."],
  ["Mach 2 is 1520 mph, not 1,520 m.", "Mach two is one thousand five hundred twenty miles per hour, not one thousand five hundred twenty meters."],
  ["The sun is 150 million km away.", "The sun is one hundred fifty million kilometers away."],
  ["It has 20 m² and falls at 9.81 m/s².", "It has twenty square meters and falls at nine point eight one meters per second squared."],
  ["A 100 W bulb and a 5 km run.", "A one hundred watt bulb and a five kilometer run."],
]));

test("English money", () => speaks([
  ["It costs $5, or $3.5 million.", "It costs five dollars, or three point five million dollars."],
  ["It costs $1 or €20.", "It costs one dollar or twenty euros."],
  ["Bread costs $2.80 or €1.05.", "Bread costs two dollars and eighty cents or one euro and five cents."],
  ["It costs $20B, $500K, $3.5M or $5m.", "It costs twenty billion dollars, five hundred thousand dollars, three point five million dollars or five million dollars."],
  ["From $5M–$10M, or $5 bn, or -$5 billion.", "From five million dollars to ten million dollars, or five billion dollars, or minus five billion dollars."],
  ["It costs $1,234.50.", "It costs one thousand two hundred thirty-four dollars and fifty cents."],
  ["Debt is $36 trillion.", "Debt is thirty-six trillion dollars."],
  ["It takes $20–30 billion, or $5bn.", "It takes twenty to thirty billion dollars, or five billion dollars."],
]));

test("English abbreviations", () => speaks([
  ["A company asks its AI: Who waits if pump 7 fails?", "A company asks its AI: Who waits if pump seven fails?"],
  ["EQ-07 becomes pump 7.", "EQ zero seven becomes pump seven."],
  ["A machine, e.g. a pump, i.e. approx. 3 parts vs. 4.", "A machine, for example a pump, that is approximately three parts versus four."],
  ["See p. 5.", "See page five."],
  ["E.g. Pumps.", "For example Pumps."],
  ["The S&P 500 fell.", "The S and P five hundred fell."],
  ["“Processes” is only for machines.", "Processes is only for machines."],
  ["The machine's part.", "The machine's part."],
]));
