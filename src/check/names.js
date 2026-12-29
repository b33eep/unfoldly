/** What is left of a text without these names, such as "Boeing 747" and "pump 7". */
export function withoutNames(text, names) {
  // The longest first, or "Boeing 747" would leave a number behind from "Boeing 747-400".
  return names.toSorted((a, b) => b.length - a.length)
    .reduce((rest, name) => rest.replace(new RegExp(`(?<![\\p{L}\\p{N}])${RegExp.escape(name)}(?![\\p{L}\\p{N}])`, "giu"), " "), text);
}
