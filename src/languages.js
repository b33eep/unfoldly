const LANGUAGE_CODE = /^[a-z]{2,3}(-[A-Za-z0-9]+)*$/;

/** A language is a folder under `languages/`: texts of the page, voices, and how to speak numbers and abbreviations. */
export async function loadLanguage(code) {
  if (!LANGUAGE_CODE.test(code)) throw new Error(`"${code}" is not a language code.`);
  const { default: language } = await import(new URL(`../languages/${code}/index.js`, import.meta.url));
  return language;
}
