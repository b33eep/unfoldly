// Every sentence has its own audio and can change the picture.
// `show` holds from its sentence on, until a later sentence shows something else.
import shared from "./shared.mjs";

export default {
  ...shared,
  language: "de",
  title: "Wie eine KI mit einer Ontologie arbeitet",
  words: {
    machine: "Maschine", pump: "Pumpe", order: "Auftrag", customer: "Kunde",
    isA: "ist eine", processes: "fertigt", belongsTo: "gehört",
    conclusion: ["Also ist Pumpe 7", "eine Maschine"],
    tables: ["T_EQP", "T_AUF", "T_KND"],
    machines: ["Pumpe 7", "Presse 2"],
    numberedOrder: "Auftrag {number}",
    questions: ["Wer wartet, wenn Pumpe 7 ausfällt?", "Wer wartet, wenn Presse 2 ausfällt?"],
    waiting: "Es warten: {customers}", and: " und ",
    oneOrder: "1 Auftrag, aber kein Kunde", severalOrders: "{count} Aufträge, aber keine Kunden", nothing: "Dazu finde ich nichts",
  },
  parts: {
    machine: "Begriff Maschine", pump: "Begriff Pumpe", order: "Begriff Auftrag", customer: "Begriff Kunde",
    rule: "Regel «ist eine»", relations: "Beziehungen fertigt und gehört", mapping: "Schienen vom Begriff zur Tabellenzeile",
    machines: "Pumpe 7 und Presse 2", orders: "Aufträge 118, 121, 125 und 130", customers: "Keller, Rossi und Weber",
    path: "Verbindungen zwischen den Einträgen", question: "Frage an die KI", answer: "Antwort der KI",
  },
  controls: {
    view: "0 Tabellen, 1 Begriffe, 2 Beziehungen, 3 Zuordnung, 4 Regel, 5 Antwort",
    links: "bekannte Beziehungen, 0 bis 2", press: "1 heisst: Presse 2 fällt aus statt Pumpe 7",
    norule: "1 heisst: die Regel fehlt", wrong: "1 heisst: Auftrag 125 ist falsch bei Weber eingetragen",
  },
  /** Every abbreviation and code, with the words of the lesson that explain it. */
  abbreviations: {
    KI: "eine künstliche Intelligenz", "EQ-07": "statt Pumpe 7", "EQ-02": "solche Kürzel", T_EQP: "solche Kürzel", T_AUF: "solche Kürzel", T_KND: "solche Kürzel",
    "K-4711": "solche Kürzel", "K-4720": "solche Kürzel", "K-4733": "solche Kürzel",
  },
  /** Names with a number that need no source, because this lesson made them up. */
  invented: ["Pumpe 7", "Presse 2", "118", "121", "125", "130"],
  steps: [
    [
      { text: "Ein Betrieb fragt seine KI, eine künstliche Intelligenz: Wer wartet, wenn Pumpe 7 ausfällt?", show: { view: 0 }, focus: ["question"] },
      { text: "Die Antwort steckt in drei Tabellen.", focus: ["machines", "orders", "customers"] },
      { text: "Dort steht aber nur EQ-07 statt Pumpe 7, und nichts sagt der KI, was solche Kürzel bedeuten und wie sie zusammenhängen." },
    ],
    [
      { text: "Eine Ontologie beschreibt genau, was es in einem Bereich gibt.", show: { view: 1 }, focus: ["machine", "pump", "order", "customer"] },
      { text: "Hier sind das Maschinen, Pumpen, Aufträge und Kunden." },
      { text: "So meinen Menschen und Programme mit einem Wort dasselbe." },
    ],
    [
      { text: "Dann wird festgelegt, wie diese Begriffe zusammenhängen.", show: { view: 2 }, focus: ["relations", "machine", "order", "customer"] },
      { text: "Eine Maschine fertigt einen Auftrag, und der Auftrag gehört einem Kunden." },
    ],
    [
      { text: "Eine Zuordnung verbindet nun jede Tabellenzeile mit ihrem Begriff.", show: { view: 3 }, focus: ["mapping", "machine", "pump", "order", "customer"] },
      { text: "Aus EQ-07 wird Pumpe 7, und aus einzelnen Zeilen wird ein Netz." },
    ],
    [
      { text: "In den Daten steht nur, dass Pumpe 7 eine Pumpe ist.", focus: ["machines", "pump"] },
      { text: "Die Ontologie sagt dazu: Jede Pumpe ist eine Maschine.", show: { view: 4 }, focus: ["rule", "pump", "machine", "machines"] },
      { text: "Daraus schliesst das System selbst: Pumpe 7 ist eine Maschine.", focus: ["rule", "pump", "machine", "machines"] },
    ],
    [
      { text: "Jetzt übersetzt die KI die Frage in eine Abfrage mit diesen Begriffen.", focus: ["question"] },
      { text: "Der Weg führt von Pumpe 7 über drei Aufträge zu zwei Kunden.", show: { view: 5 } },
      { text: "Keller und Rossi warten.", focus: ["answer", "customers"] },
    ],
  ],
  asides: [
    {
      question: "Was, wenn die Regel fehlt?",
      beats: [
        { text: "Dann weiss niemand mehr, dass Pumpe 7 eine Maschine ist.", show: { view: 5, norule: 1 }, focus: ["machines", "pump", "machine"] },
        { text: "Aufträge fertigen aber nur Maschinen, also findet die KI weder Aufträge noch Kunden." },
        { text: "Die Daten sind alle noch da. Es fehlt nur ein Satz." },
      ],
    },
    {
      question: "Was, wenn ein Eintrag falsch ist?",
      beats: [
        { text: "Auftrag 125 gehört Rossi, ist hier aber bei Weber eingetragen.", show: { view: 5, wrong: 1 }, focus: ["orders", "customers", "path"] },
        { text: "Die KI folgt dem Eintrag und nennt den falschen Kunden." },
        { text: "Eine Ontologie macht falsche Daten also nicht richtig." },
      ],
    },
  ],
  sources: [
    { title: "W3C · OWL 2 Primer", url: "https://www.w3.org/TR/owl2-primer/", note: "Was eine Ontologie ist und wie Programme daraus schliessen" },
    { title: "W3C · R2RML", url: "https://www.w3.org/TR/r2rml/", note: "Zuordnung von Tabellen zu Begriffen" },
    { title: "Palantir · Ontology, Core concepts", url: "https://www.palantir.com/docs/foundry/ontology/core-concepts/", note: "Begriffe und Beziehungen in einem Firmensystem" },
    { title: "Allemang, Sequeda 2024", url: "https://arxiv.org/abs/2405.11706", note: "Wie eine KI Abfragen schreibt und die Ontologie sie prüft" },
  ],
  note: "Der Betrieb und seine Daten sind erfunden.",
};
