// An ontology over three small tables. Concepts stand on top, records below.
// Rails say which record means which concept. Links between records carry the
// question of the AI from a machine over its orders to the customers.
import * as THREE from "three";
import { createStudioStage, lettering, linkArc, tile } from "unfoldly/drawing";

const CONCEPT = 0x1f8a7d, RULE = 0xb98212, RECORD = 0x5d6673, PATH = 0xf07a2c, ASK = 0x3565c9, WRONG = 0xc93a3a, QUIET = 0x8b94a1, EMPTY = 0x424a56;
const COL = { machine: -5, order: 0, customer: 5 }, TOP = 2.75, W = 1.95, H = 0.62, FOOT = -3.15;
const skin = (color, more = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...more }); m.userData.lockColor = m.userData.glows = true; return m; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** The records, as a table shows them. What people call them stands in the words of the lesson. */
export const MACHINES = [{ code: "EQ-07", y: 0.1 }, { code: "EQ-02", y: -1.75 }];
export const ORDERS = [
  { code: "118", y: 0.65, machine: 0, customer: 0 },
  { code: "121", y: -0.15, machine: 0, customer: 0 },
  { code: "125", y: -0.95, machine: 0, customer: 1 },
  { code: "130", y: -1.75, machine: 1, customer: 2 },
];
export const CUSTOMERS = [{ code: "K-4711", name: "Keller", y: 0.35 }, { code: "K-4720", name: "Rossi", y: -0.75 }, { code: "K-4733", name: "Weber", y: -1.75 }];

/** Follow the described relations from the failed machine, one hop for each relation. */
export function follow({ links = 2, press = 0, norule = 0, wrong = 0 } = {}) {
  const start = press > 0 ? 1 : 0, known = start === 1 || !(norule > 0);
  const orders = known && links > 0 ? ORDERS.map((o, i) => (o.machine === start ? i : -1)).filter((i) => i >= 0) : [];
  const target = (i) => (wrong > 0 && i === 2 ? 2 : ORDERS[i].customer);
  const customers = links > 1 ? [...new Set(orders.map(target))].sort() : [];
  const right = customers.filter((c) => orders.some((i) => ORDERS[i].customer === c));
  return { start, known, orders, customers, right, target };
}
export function answerText(found, words) {
  if (found.customers.length) return words.waiting.replace("{customers}", found.customers.map((c) => CUSTOMERS[c].name).join(words.and));
  if (found.orders.length) return found.orders.length === 1 ? words.oneOrder : words.severalOrders.replace("{count}", found.orders.length);
  return words.nothing;
}

function bar(from, to, color = CONCEPT) {
  const thick = 0.07, m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(thick, Math.abs(to[0] - from[0])), Math.max(thick, Math.abs(to[1] - from[1])), thick), skin(color));
  m.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0); return m;
}

/** What a lesson can change in this scene. */
export const controls = ["view", "links", "press", "norule", "wrong"];

/** How much of the world the camera shows at zoom 1, and the size of what is drawn in it. */
export const frame = { visibleHeight: 9.6, width: 14.4, height: 7.7 };

export function mount(canvas, { words, ...ctx }) {
  const stage = createStudioStage(canvas, {
    theme: ctx.theme === "dark" ? "dark" : "light", frustumSize: frame.visibleHeight, initialCamera: "hero", pixelRatioCap: 2,
    cameraPresets: {
      hero: { position: [-2.4, 3.2, 15], target: [0, 0.05, 0], zoom: 1 },
    },
  });
  let theme = ctx.theme === "dark" ? "dark" : "light";
  const ids = ["machine", "order", "customer", "pump", "rule", "relations", "mapping", "machines", "orders", "customers", "path", "question", "answer"];
  const parts = Object.fromEntries(ids.map((id) => [id, new THREE.Group()]));

  // Concepts.
  const concept = (id, text, x, y, color = CONCEPT, width = 2.7, height = 0.82, letters = 0.46) => { const t = tile({ text, width, height, depth: 0.5, color, letters }); t.group.position.set(x, y, 0); parts[id].add(t.group); return t; };
  concept("machine", words.machine, COL.machine, TOP); concept("order", words.order, COL.order, TOP); concept("customer", words.customer, COL.customer, TOP);
  const pump = concept("pump", words.pump, COL.machine, 1.36, CONCEPT, 1.95, 0.62, 0.38);
  const isA = linkArc({ color: RULE, beads: 3 }); isA.set({ from: [COL.machine, 1.67, 0], to: [COL.machine, TOP - 0.42, 0], lift: 0, width: 0.05 });
  const isAWord = lettering({ text: words.isA, width: 1.5, height: 0.4, letters: 0.3, ink: RULE }); isAWord.mesh.position.set(COL.machine + 0.75, 2.0, 0.2); parts.rule.add(isA.group, isAWord.mesh);
  // What follows from the rule. It is not written in any table.
  const follows = words.conclusion.map((text, i) => { const l = lettering({ text, width: 2.6, height: 0.42, letters: 0.31, ink: RULE }); l.mesh.position.set(COL.machine + 2.45, 1.5 - i * 0.42, 0.2); parts.rule.add(l.mesh); return { l, text }; });

  // Relations between concepts, each with its verb.
  const relations = [[COL.machine, COL.order, words.processes], [COL.order, COL.customer, words.belongsTo]].map(([from, to, verb]) => {
    const arc = linkArc({ color: 0x2fb3a3, beads: 5 }), word = lettering({ text: verb, width: 2.2, height: 0.5, letters: 0.36, ink: 0x2fb3a3 }), g = new THREE.Group();
    arc.set({ from: [from + 1.35, TOP, 0], to: [to - 1.35, TOP, 0], lift: 0.3, width: 0.07 }); word.mesh.position.set((from + to) / 2, TOP - 0.22, 0.1); g.add(arc.group, word.mesh); parts.relations.add(g);
    return { arc, word, g, verb };
  });

  // Records.
  const record = (row, x, part) => { const t = tile({ text: row.code, width: W, height: H, depth: 0.36, color: RECORD, letters: 0.33 }); t.group.position.set(x, row.y, 0); parts[part].add(t.group); return t; };
  const machines = MACHINES.map((r) => record(r, COL.machine, "machines")), orders = ORDERS.map((r) => record(r, COL.order, "orders")), customers = CUSTOMERS.map((r) => record(r, COL.customer, "customers"));
  const heads = [[words.tables[0], COL.machine, "machines"], [words.tables[1], COL.order, "orders"], [words.tables[2], COL.customer, "customers"]].map(([text, x, part]) => { const l = lettering({ text, width: 2, height: 0.5, letters: 0.32, ink: QUIET }); l.mesh.position.set(x, 1.35, 0.1); parts[part].add(l.mesh); return { l, text }; });

  // Rails from each concept down to its records.
  const rail = (x, rows, inner) => { parts.mapping.add(bar([x, TOP - 0.4], [x, Math.min(...rows.map((r) => r.y))])); for (const r of rows) parts.mapping.add(bar([Math.min(x, inner), r.y], [Math.max(x, inner), r.y])); };
  rail(COL.machine - 1.2, [MACHINES[1]], COL.machine - W / 2);
  rail(COL.order - 1.2, ORDERS, COL.order - W / 2);
  rail(COL.customer + 1.2, CUSTOMERS, COL.customer + W / 2);
  parts.mapping.add(bar([COL.machine, 1.06], [COL.machine, 0.4]));

  // Links between records.
  const link = () => { const a = linkArc({ color: QUIET, beads: 5 }); parts.path.add(a.group); return a; };
  const first = ORDERS.map(link), second = ORDERS.map(link);

  // The question and the answer.
  const question = tile({ text: "", width: 7.1, height: 0.78, depth: 0.42, color: ASK, letters: 0.38 }); question.group.position.set(-3.05, FOOT, 0); parts.question.add(question.group);
  const answer = tile({ text: "?", width: 5.6, height: 0.78, depth: 0.42, color: EMPTY, letters: 0.38 }); answer.group.position.set(3.75, FOOT, 0); parts.answer.add(answer.group);
  const asks = linkArc({ color: ASK, beads: 5 }); parts.question.add(asks.group);
  const replies = CUSTOMERS.map(() => { const a = linkArc({ color: PATH, beads: 5 }); parts.answer.add(a.group); return a; });

  const anchors = {
    machine: [[COL.machine - 0.9, TOP + 0.4, 0.2], "teal"], order: [[COL.order, TOP + 0.4, 0.2], "teal"], customer: [[COL.customer + 0.9, TOP + 0.4, 0.2], "teal"],
    pump: [[COL.machine + 0.95, 1.36, 0.25], "teal"], rule: [[COL.machine, 2.0, 0.1], "gold"], relations: [[2.5, TOP + 0.3, 0.05], "teal"], mapping: [[COL.customer + 1.2, 1.4, 0], "teal"],
    machines: [[COL.machine + 0.92, 0.38, 0.18], "cobalt"], orders: [[COL.order + 0.6, 0.95, 0.18], "cobalt"], customers: [[COL.customer + 0.92, 0.63, 0.18], "cobalt"],
    path: [[-2.5, 0.52, 0.1], "ember"], question: [[-6.2, FOOT + 0.38, 0.2], "cobalt"], answer: [[6.1, FOOT + 0.38, 0.2], "ember"],
  };
  for (const [id, [anchor, accent]] of Object.entries(anchors)) stage.registerPart(id, parts[id], { anchor, accent });
  const show = (id, on) => { parts[id].userData.hiddenBySim = !on; };
  const now = {};
  const slow = (key, to, k) => { now[key] = now[key] === undefined ? to : Math.abs(to - now[key]) < 1e-3 ? to : now[key] + (to - now[key]) * k; return now[key]; };

  return {
    getRegisteredIds: () => stage.getRegisteredIds(),
    setFocus: (list, accents) => stage.setFocus(list ?? null, accents || undefined),
    setCamera: (preset, zoom) => stage.goToCamera(preset || "hero", zoom),
    setTheme: (next) => { theme = next === "dark" ? "dark" : "light"; stage.setTheme(theme); },
    resize: () => stage.resize(),
    update(dt, sim = {}) {
      const step = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0.016, k = step > 0 ? 1 - Math.exp(-step * 5) : 1, dark = theme === "dark";
      const links = sim.links ?? 2, press = sim.press ?? 0, norule = sim.norule ?? 0, wrong = sim.wrong ?? 0;
      const changed = links !== 2 || press > 0 || norule > 0 || wrong > 0;
      // A change always shows its result, whichever step it is made from.
      const view = changed ? 5 : sim.view ?? 5, found = follow({ links, press, norule, wrong }), named = view >= 3, asked = view >= 5, ruled = view >= 4 && !(norule > 0);

      machines.forEach((t, i) => { t.write(named ? words.machines[i] : MACHINES[i].code); t.paint(asked && i === found.start ? PATH : view === 4 && i === 0 ? RULE : RECORD); });
      pump.paint(view === 4 ? RULE : CONCEPT); follows.forEach(({ l, text }) => { l.mesh.visible = view === 4; l.write(text, dark ? 0xe9b949 : 0x8a5f08); });
      orders.forEach((t, i) => { t.write(named ? words.numberedOrder.replace("{number}", ORDERS[i].code) : ORDERS[i].code); t.paint(asked && found.orders.includes(i) ? PATH : RECORD); });
      customers.forEach((t, i) => { t.write(named ? CUSTOMERS[i].name : CUSTOMERS[i].code); t.paint(asked && found.customers.includes(i) ? (found.right.includes(i) ? PATH : WRONG) : RECORD); });
      heads.forEach((h) => { h.l.mesh.visible = view === 0; h.l.write(h.text, dark ? 0xaab4c1 : 0x5d6673); });
      relations.forEach((r, i) => { r.g.visible = links > i; r.arc.update(step, 0.9); r.word.write(r.verb, dark ? 0x5fd3c4 : 0x146b60); });
      isA.update(step, 0.7); isAWord.write(words.isA, dark ? 0xe9b949 : 0x8a5f08);

      ORDERS.forEach((o, i) => {
        const on = asked && found.orders.includes(i), hop = on && links > 1, bad = wrong > 0 && i === 2;
        first[i].set({ from: [COL.machine + W / 2, MACHINES[o.machine].y, 0], to: [COL.order - W / 2, o.y, 0], lift: 0.12, width: slow("a" + i, links > 0 ? (on ? 0.075 : 0.022) : 0, k), color: on ? PATH : QUIET });
        second[i].set({ from: [COL.order + W / 2, o.y, 0], to: [COL.customer - W / 2, CUSTOMERS[found.target(i)].y, 0], lift: 0.12, width: slow("b" + i, links > 1 ? (hop ? 0.075 : 0.022) : 0, k), color: bad ? WRONG : hop ? PATH : QUIET });
        first[i].update(step, on ? 1.5 : 0); second[i].update(step, hop ? 1.5 : 0);
      });

      question.write(words.questions[found.start]);
      answer.write(asked ? answerText(found, words) : "?"); answer.paint(!asked || !found.customers.length ? EMPTY : found.right.length < found.customers.length ? WRONG : PATH);
      asks.set({ from: [-3.55, FOOT + 0.4, 0.12], to: [COL.machine + W / 2 - 0.15, MACHINES[found.start].y - H / 2, 0.12], lift: 0, width: slow("ask", asked ? 0.06 : 0, k) }); asks.update(step, 1.5);
      replies.forEach((a, i) => { const on = asked && found.customers.includes(i); a.set({ from: [COL.customer - W / 2 + 0.06, CUSTOMERS[i].y - H / 2 + 0.04, 0.2], to: [2.5 + i * 0.4, FOOT + 0.4, 0.12], lift: 0, width: slow("r" + i, on ? 0.06 : 0, k), color: on && !found.right.includes(i) ? WRONG : PATH }); a.update(step, 1.5); });

      for (const id of ["machine", "pump", "order", "customer"]) show(id, view >= 1);
      show("relations", view >= 2 && links > 0); show("mapping", view >= 3);
      show("rule", ruled); show("path", view >= 3 && links > 0);
      stage.render(step);
    },
  };
}
