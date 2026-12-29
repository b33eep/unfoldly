// Compares what Chrome saw with what the lesson says about its picture.

/** The lists a scene has to give, so that a lesson can be compared with them. */
const LISTS = { parts: "getRegisteredIds() returns", controls: "the export controls is" };

export function brokenScene({ errors, scene }) {
  const wrongLists = scene ? Object.keys(LISTS).filter((name) => !Array.isArray(scene[name])) : [];
  return [...errors, ...wrongLists.map((name) => ({ place: "scene", message: `A lesson needs a list of names, but ${LISTS[name]} something else.` }))];
}

export function notInScene({ lesson, scene }) {
  const missing = (name) => (Array.isArray(scene?.[name]) ? Object.keys(lesson[name]).filter((listed) => !scene[name].includes(listed)) : []);
  return [
    ...missing("parts").map((part) => ({ place: "parts", message: `The scene does not draw "${part}".` })),
    ...missing("controls").map((control) => ({ place: "controls", message: `The scene has no control "${control}".` })),
  ];
}

export function samePictures({ images }) {
  return images.flatMap((image, i) => {
    const first = images.indexOf(image);
    return !image || first === i ? [] : [{ place: `step ${i + 1}`, message: `The picture is the same as in step ${first + 1}.` }];
  });
}
