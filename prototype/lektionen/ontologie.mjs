// Die Lektion zu Ontologien. Jeder Satz hat seine eigene Tonspur und kann das Bild verändern.
// `show` gilt ab diesem Satz, bis ein späterer Satz etwas anderes zeigt.
export default {
  id: "ontologie",
  title: "Wie eine KI mit einer Ontologie arbeitet",
  scene: "../../ai-ontologie/ai-ontologie.scene.mjs",
  frame: { width: 14.4, height: 7.7 },
  parts: {
    maschine: "Begriff Maschine", pumpe: "Begriff Pumpe", auftrag: "Begriff Auftrag", kunde: "Begriff Kunde",
    regel: "Regel «ist eine»", beziehungen: "Beziehungen fertigt und gehört", zuordnung: "Schienen vom Begriff zur Tabellenzeile",
    geraete: "Pumpe 7 und Presse 2", auftraege: "Aufträge 118, 121, 125 und 130", kunden: "Keller, Rossi und Weber",
    weg: "Verbindungen zwischen den Einträgen", frage: "Frage an die KI", antwort: "Antwort der KI",
  },
  controls: {
    view: "0 Tabellen, 1 Begriffe, 2 Beziehungen, 3 Zuordnung, 4 Regel, 5 Antwort",
    links: "bekannte Beziehungen, 0 bis 2", press: "1 heisst: Presse 2 fällt aus statt Pumpe 7",
    norule: "1 heisst: die Regel fehlt", wrong: "1 heisst: Auftrag 125 ist falsch bei Weber eingetragen",
  },
  start: { view: 0, links: 2, press: 0, norule: 0, wrong: 0, plain: 0 },
  steps: [
    [
      { text: "Ein Betrieb fragt seine KI: Wer wartet, wenn Pumpe 7 ausfällt?", show: { view: 0 }, focus: ["frage"] },
      { text: "Die Antwort steckt in drei Tabellen.", focus: ["geraete", "auftraege", "kunden"] },
      { text: "Dort steht aber nur EQ-07 statt Pumpe 7, und nichts sagt der KI, was solche Kürzel bedeuten und wie sie zusammenhängen." },
    ],
    [
      { text: "Eine Ontologie beschreibt genau, was es in einem Bereich gibt.", show: { view: 1 }, focus: ["maschine", "pumpe", "auftrag", "kunde"] },
      { text: "Hier sind das Maschinen, Pumpen, Aufträge und Kunden." },
      { text: "So meinen Menschen und Programme mit einem Wort dasselbe." },
    ],
    [
      { text: "Dann wird festgelegt, wie diese Begriffe zusammenhängen.", show: { view: 2 }, focus: ["beziehungen", "maschine", "auftrag", "kunde"] },
      { text: "Eine Maschine fertigt einen Auftrag, und der Auftrag gehört einem Kunden." },
    ],
    [
      { text: "Eine Zuordnung verbindet nun jede Tabellenzeile mit ihrem Begriff.", show: { view: 3 }, focus: ["zuordnung", "maschine", "pumpe", "auftrag", "kunde"] },
      { text: "Aus EQ-07 wird Pumpe 7, und aus einzelnen Zeilen wird ein Netz." },
    ],
    [
      { text: "In den Daten steht nur, dass Pumpe 7 eine Pumpe ist.", focus: ["geraete", "pumpe"] },
      { text: "Die Ontologie sagt dazu: Jede Pumpe ist eine Maschine.", show: { view: 4 }, focus: ["regel", "pumpe", "maschine", "geraete"] },
      { text: "Daraus schliesst das System selbst, dass auch Pumpe 7 eine Maschine ist.", focus: ["regel", "pumpe", "maschine", "geraete"] },
    ],
    [
      { text: "Jetzt übersetzt die KI die Frage in eine Abfrage mit diesen Begriffen.", focus: ["frage"] },
      { text: "Der Weg führt von Pumpe 7 über drei Aufträge zu zwei Kunden.", show: { view: 5 } },
      { text: "Keller und Rossi warten.", focus: ["antwort", "kunden"] },
    ],
  ],
  asides: [
    {
      question: "Was, wenn die Regel fehlt?",
      beats: [
        { text: "Dann weiss niemand mehr, dass Pumpe 7 eine Maschine ist.", show: { view: 5, norule: 1 }, focus: ["geraete", "pumpe", "maschine"] },
        { text: "«Fertigt» gilt aber nur für Maschinen, also findet die KI keine Aufträge und keine Kunden." },
        { text: "Die Daten sind alle noch da. Es fehlt nur ein Satz." },
      ],
    },
    {
      question: "Was, wenn ein Eintrag falsch ist?",
      beats: [
        { text: "Auftrag 125 gehört Rossi, ist hier aber bei Weber eingetragen.", show: { view: 5, wrong: 1 }, focus: ["auftraege", "kunden", "weg"] },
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
  credits: "Stimmen: Pocket TTS von Kyutai mit Vorlagen aus dem VCTK-Datensatz der Universität Edinburgh. Spracherkennung: Parakeet von NVIDIA. Alle drei unter CC BY 4.0. Zeichnung: Visualize von Aaryan, MIT.",
};
