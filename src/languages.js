import { readdir } from "node:fs/promises";
import english from "../languages/en/index.js";

const SHIPPED = new URL("../languages/", import.meta.url);
const LANGUAGE_CODE = /^[a-z]{2,3}(-[A-Za-z0-9]+)*$/;

/** English is the measure: a language is complete when it has every part and every text that English has. */
function missingParts(language) {
  const isMissing = (value) => value === undefined || value === "" || value?.length === 0;
  return [
    ...Object.keys(english).filter((part) => isMissing(language[part])),
    ...Object.keys(english.texts).filter((name) => isMissing(language.texts?.[name])).map((name) => `texts.${name}`),
  ];
}

/** A language is a folder: texts of the page, voices, and how to speak numbers and abbreviations. */
export async function loadLanguage(code, { folder = SHIPPED } = {}) {
  if (!LANGUAGE_CODE.test(code)) throw new Error(`"${code}" is not a language code.`);
  const known = (await readdir(folder)).filter((name) => LANGUAGE_CODE.test(name)).sort();
  if (!known.includes(code)) throw new Error(`There is no language "${code}". There are: ${known.join(", ")}.`);

  const { default: language } = await import(new URL(`${code}/index.js`, folder));
  if (language.code !== code) throw new Error(`The language in the folder "${code}" calls itself "${language.code}".`);
  const missing = missingParts(language);
  if (missing.length) throw new Error(`The language "${code}" is not complete. Missing: ${missing.join(", ")}.`);
  return language;
}
