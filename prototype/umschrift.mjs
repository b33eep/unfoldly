// Schreibt Zahlen und Abkürzungen so aus, wie man sie spricht. Das Sprachmodell verschluckt sie sonst.
const ONES = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"];
const TENS = ["", "", "zwanzig", "dreissig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig"];
const SIGNS = { "%": "Prozent", "&": "und", "°C": "Grad", "€": "Euro", "km/h": "Kilometer pro Stunde" };
// Diese liest man als Wort, nicht Buchstabe für Buchstabe.
const READ_AS_WORD = new Set(["NASA", "NATO", "AIDS", "UNO", "SIM", "PIN", "RAM"]);

// Ein Q spricht das Modell nur als «Ku» deutlich, und dann nur ohne Punkte.
const spellOut = (letters) => (letters.includes("Q") ? [...letters].map((letter) => (letter === "Q" ? "Ku" : letter)).join(" ") : `${[...letters].join(".")}.`);

const joined = (n) => (n === 1 ? "ein" : belowMillion(n));

function belowMillion(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return (n % 10 ? `${joined(n % 10)}und` : "") + TENS[Math.floor(n / 10)];
  if (n < 1000) return `${joined(Math.floor(n / 100))}hundert${n % 100 ? belowMillion(n % 100) : ""}`;
  return `${joined(Math.floor(n / 1000))}tausend${n % 1000 ? belowMillion(n % 1000) : ""}`;
}

export function numberInWords(digits) {
  if (/^0\d/.test(digits) || digits.length > 6) return [...digits].map((digit) => ONES[digit]).join(" ");
  const n = Number(digits);
  if (n >= 1100 && n < 2000) return `${belowMillion(Math.floor(n / 100))}hundert${n % 100 ? belowMillion(n % 100) : ""}`;
  return belowMillion(n);
}

export function toSpeech(text) {
  return text
    .replace(/[«»„“”"]/g, "")
    .replace(/(\d)['’ ](?=\d{3}\b)/g, "$1")
    .replace(/(?<=\d)\s*(%|°C|€|km\/h)/g, (_, sign) => ` ${SIGNS[sign]}`)
    .replace(/&/g, SIGNS["&"])
    .replace(/\b([A-ZÄÖÜ]{2,5})(?:-(?=\d))?(?![a-zäöü])/g, (all, letters) => (READ_AS_WORD.has(letters) ? letters : spellOut(letters)) + (all.endsWith("-") ? " " : ""))
    .replace(/(\d+)[.,](\d+)/g, (_, whole, part) => `${numberInWords(whole)} Komma ${[...part].map((digit) => ONES[digit]).join(" ")}`)
    .replace(/\d+/g, (digits, at, all) => ` ${numberInWords(digits)}${/[a-zäöü]/i.test(all[at + digits.length] ?? "") ? " " : ""}`)
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .trim();
}
