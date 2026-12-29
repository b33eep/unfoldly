// Every sentence has its own audio and can change the picture.
// `show` holds from its sentence on, until a later sentence shows something else.
import shared from "./shared.mjs";

export default {
  ...shared,
  language: "en",
  title: "How an AI works with an ontology",
  words: {
    machine: "Machine", pump: "Pump", order: "Order", customer: "Customer",
    isA: "is a", processes: "processes", belongsTo: "belongs to",
    conclusion: ["So pump 7 is", "a machine"],
    tables: ["T_EQP", "T_ORD", "T_CUS"],
    machines: ["Pump 7", "Press 2"],
    numberedOrder: "Order {number}",
    questions: ["Who has to wait if pump 7 fails?", "Who has to wait if press 2 fails?"],
    waiting: "Waiting: {customers}", and: " and ",
    oneOrder: "1 order, but no customer", severalOrders: "{count} orders, but no customers", nothing: "I find nothing about that",
  },
  parts: {
    machine: "concept machine", pump: "concept pump", order: "concept order", customer: "concept customer",
    rule: "rule \"is a\"", relations: "relations processes and belongs to", mapping: "rails from a concept to the rows of its table",
    machines: "pump 7 and press 2", orders: "orders 118, 121, 125 and 130", customers: "Keller, Rossi and Weber",
    path: "links between the entries", question: "question to the AI", answer: "answer of the AI",
  },
  controls: {
    view: "0 tables, 1 concepts, 2 relations, 3 mapping, 4 rule, 5 answer",
    links: "known relations, 0 to 2", press: "1 means: press 2 fails instead of pump 7",
    norule: "1 means: the rule is missing", wrong: "1 means: order 125 is wrongly entered under Weber",
  },
  /** Every abbreviation and code, with the words of the lesson that explain it. */
  abbreviations: {
    AI: "artificial intelligence", "EQ-07": "instead of pump 7", "EQ-02": "such codes", T_EQP: "such codes", T_ORD: "such codes", T_CUS: "such codes",
    "K-4711": "such codes", "K-4720": "such codes", "K-4733": "such codes",
  },
  /** Names with a number that need no source, because this lesson made them up. */
  invented: ["pump 7", "press 2", "118", "121", "125", "130"],
  steps: [
    [
      { text: "A company asks its artificial intelligence, or AI: Who has to wait if pump 7 fails?", show: { view: 0 }, focus: ["question"] },
      { text: "The answer is in three tables.", focus: ["machines", "orders", "customers"] },
      { text: "But they only say EQ-07 instead of pump 7, and nothing tells the AI what such codes mean and how they are connected." },
    ],
    [
      { text: "An ontology describes exactly what there is in one area.", show: { view: 1 }, focus: ["machine", "pump", "order", "customer"] },
      { text: "Here, that is machines, pumps, orders and customers." },
      { text: "This way, people and programs mean the same thing by the same word." },
    ],
    [
      { text: "Next, it says how these concepts are connected.", show: { view: 2 }, focus: ["relations", "machine", "order", "customer"] },
      { text: "A machine processes an order, and the order belongs to a customer." },
    ],
    [
      { text: "A mapping now links every row of the tables to its concept.", show: { view: 3 }, focus: ["mapping", "machine", "pump", "order", "customer"] },
      { text: "EQ-07 becomes pump 7, and single rows become a network." },
    ],
    [
      { text: "The data only says that pump 7 is a pump.", focus: ["machines", "pump"] },
      { text: "The ontology adds: Every pump is a machine.", show: { view: 4 }, focus: ["rule", "pump", "machine", "machines"] },
      { text: "From this, the system works out by itself: Pump 7 is a machine.", focus: ["rule", "pump", "machine", "machines"] },
    ],
    [
      { text: "Now the AI turns the question into a query with these concepts.", focus: ["question"] },
      { text: "The path leads from pump 7 through three orders to two customers.", show: { view: 5 } },
      { text: "Keller and Rossi have to wait.", focus: ["answer", "customers"] },
    ],
  ],
  asides: [
    {
      question: "What if the rule is missing?",
      beats: [
        { text: "Then nobody knows any more that pump 7 is a machine.", show: { view: 5, norule: 1 }, focus: ["machines", "pump", "machine"] },
        { text: "But only machines process orders, so the AI finds no orders and no customers." },
        { text: "All the data is still there. Only one sentence is missing." },
      ],
    },
    {
      question: "What if an entry is wrong?",
      beats: [
        { text: "Order 125 belongs to Rossi, but here it is entered under Weber.", show: { view: 5, wrong: 1 }, focus: ["orders", "customers", "path"] },
        { text: "The AI follows the entry and names the wrong customer." },
        { text: "So an ontology does not make wrong data right." },
      ],
    },
  ],
  sources: [
    { title: "W3C · OWL 2 Primer", url: "https://www.w3.org/TR/owl2-primer/", note: "What an ontology is and how programs draw conclusions from it" },
    { title: "W3C · R2RML", url: "https://www.w3.org/TR/r2rml/", note: "Mapping tables to concepts" },
    { title: "Palantir · Ontology, Core concepts", url: "https://www.palantir.com/docs/foundry/ontology/core-concepts/", note: "Concepts and relations in a company system" },
    { title: "Allemang, Sequeda 2024", url: "https://arxiv.org/abs/2405.11706", note: "How an AI writes queries and the ontology checks them" },
  ],
  note: "The company and its data are invented.",
};
