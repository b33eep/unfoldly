/** Puts values into a text such as "Step {number}". */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => values[name]);
