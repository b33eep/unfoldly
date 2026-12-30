// A lesson and its chapter, both with something to try.
import inner from "./inner.mjs";

export default { ...inner, id: "trial", title: "A block that grows", deeper: [{ question: "How large can it be?", step: 1, lesson: "./inner.mjs" }] };
