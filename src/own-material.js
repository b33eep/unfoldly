// A page can be made from documents of one's own. Then a source is a `file` in place of an address, and the lesson or the tour says `isFromOwnMaterial: true`.

const nameInPath = (file) => file.trim().split(/[\\/]/).filter(Boolean).at(-1);

export const isOwnFile = ({ file }) => typeof file === "string" && file.trim() !== "";

/** Only the name of a file may get into a page: its folders tell about the person whose machine it is, and so would its address. */
export const withOnlyFileNames = (sources) => sources.map((source) => (isOwnFile(source) ? { ...source, url: undefined, file: nameInPath(source.file) } : source));

/** Whether any of these, a tour, a lesson or a chapter, says so itself or has a file as a source. */
export const isFromOwnMaterial = (told) => told.some(({ isFromOwnMaterial: saysSo, sources = [] }) => saysSo || sources.some(isOwnFile));
