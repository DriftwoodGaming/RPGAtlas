/* RPGAtlas — src/editor/tools/text-lines.ts
   Lines of dialogue that come and go in Tools ▸ Edit Game Text: a Show Text
   before or after another one, a line taken out, someone else who says it. Works
   in event pages (as a list or as a graph), common events, battles and the steps
   of Dialogue & Cutscenes. Only the page or dialogue around the line is touched.
   Pure data in, data out — no DOM. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { addNode, compileGraph, deleteNode, GRID_X } from "../../shared/event-graph";
import type { EventGraph } from "../../shared/schema";
import { findAt, listsIn, type LineSpot } from "./game-text";

const arr = (v: any): any[] => (Array.isArray(v) ? v : []);
/** What adding, removing or moving lines can change in a page or dialogue. */
const PARTS = ["commands", "graph", "nodes", "startNodeId", "topics", "speakers"];

/** Those parts of a page or dialogue, as an object undo can copy and restore. */
export function partsAt(p: any, root: string): any {
  const owner = findAt(p, root), view = {};
  for (const key of PARTS) if (owner && owner[key] !== undefined)
    Object.defineProperty(view, key, { enumerable: true, configurable: true, get: () => owner[key], set(v) { owner[key] = v; } });
  return view;
}

/** The list a command stands in, however deep. */
function listOf(lists: any[][], cmd: any): any[] | null {
  for (const list of lists) {
    if (list.includes(cmd)) return list;
    for (const c of list) {
      const found = c && listOf(listsIn(c), cmd);
      if (found) return found;
    }
  }
  return null;
}
const nodeOf = (owner: any, cmd: any) => owner.graph && arr(owner.graph.nodes).find((n) => n.cmd === cmd);
const listAround = (owner: any, cmd: any) => listOf(
  owner.graph ? arr(owner.graph.nodes).filter((n) => n.cmd).flatMap((n) => listsIn(n.cmd))
    : owner.commands ? [owner.commands] : arr(owner.nodes).map((n) => arr(n.commands)), cmd);

/** The list the game runs is made from the graph. With a mistake in the graph
 *  the page keeps its last good list, as in the event editor. */
function recompile(owner: any): void {
  if (!owner.graph) return;
  const made = compileGraph(owner.graph);
  if (!made.issues.some((i) => i.level === "error")) owner.commands = made.commands;
}

function addToGraph(g: EventGraph, node: any, cmd: any, below: boolean): void {
  const x = node.x;
  for (const n of g.nodes) if (below ? n.x > x : n.x >= x) n.x += GRID_X; // make room in the drawing
  const made = addNode(g, cmd, below ? x + GRID_X : x, node.y);
  if (below) { made.out[0] = node.out[0] ?? null; node.out[0] = made.id; return; }
  if (g.entry === node.id) g.entry = made.id;
  for (const n of g.nodes) n.out = n.out.map((to: number | null) => (to === node.id ? made.id : to));
  made.out[0] = node.id;
}

/** Everything in a dialogue that leads to one of its steps: who points, and how to point elsewhere. */
function waysTo(d: any, id: number): { from: any; lead(to: number): void }[] {
  const ways: { from: any; lead(to: number): void }[] = [];
  const see = (from: any, at: any) => { if (Number(at.nextId) === id) ways.push({ from, lead(to) { at.nextId = to; } }); };
  for (const n of arr(d.nodes)) { see(n, n); for (const o of arr(n.options)) see(n, o); }
  for (const topic of arr(d.topics)) see(arr(d.nodes).find((n) => n.kind === "hub") || null, topic);
  if (Number(d.startNodeId) === id) ways.push({ from: null, lead(to) { d.startNodeId = to; } });
  return ways;
}
/** Every step the talk can come to after this one. */
function stepsAfter(d: any, step: any): Set<any> {
  const seen = new Set<any>(), next = [step];
  while (next.length) {
    const n = next.pop();
    for (const at of [n, ...arr(n.options), ...(n.kind === "hub" ? arr(d.topics) : [])]) {
      const to = arr(d.nodes).find((x) => x.id === Number(at.nextId));
      if (to && !seen.has(to)) { seen.add(to); next.push(to); }
    }
  }
  return seen;
}
function addStep(d: any, step: any, below: boolean): any {
  const id = d.nodes.reduce((most: number, n: any) => Math.max(most, Number(n.id) || 0), 0) + 1;
  // The same person goes on talking.
  const made = { id, kind: "line", speakerId: step.speakerId || 0, portrait: step.portrait || "", voice: "", text: "", key: "", nextId: below ? step.nextId || 0 : step.id };
  if (below) step.nextId = id;
  else {
    // A talk that comes back to the line comes back to it, not to the new one.
    const later = stepsAfter(d, step), ways = waysTo(d, step.id), first = ways.filter((w) => !later.has(w.from));
    for (const way of first.length ? first : ways) way.lead(id);
  }
  d.nodes.splice(d.nodes.indexOf(step) + (below ? 1 : 0), 0, made);
  return made;
}

/** Puts an empty line before or after this one and returns it (the command or
 *  step), or null when this line is no longer there. */
export function addLine(p: any, { root, at, kind }: LineSpot, below: boolean): any {
  const owner = findAt(p, root);
  if (!owner) return null;
  if (kind === "step") return arr(owner.nodes).includes(at) ? addStep(owner, at, below) : null;
  const made = { ...JSON.parse(JSON.stringify(at)), text: "" }; // same person, same window
  const node = nodeOf(owner, at), list = node ? null : listAround(owner, at);
  if (node) addToGraph(owner.graph, node, made, below);
  else if (list) list.splice(list.indexOf(at) + (below ? 1 : 0), 0, made);
  else return null;
  recompile(owner);
  return made;
}

/** Takes a line out; what led to it leads to what came after it. */
export function removeLine(p: any, { root, at, kind }: LineSpot): boolean {
  const owner = findAt(p, root);
  if (!owner) return false;
  if (kind === "step") {
    const i = arr(owner.nodes).indexOf(at);
    if (i < 0) return false;
    const after = Number(at.nextId) === at.id ? 0 : Number(at.nextId) || 0;
    for (const way of waysTo(owner, at.id)) way.lead(after);
    owner.nodes.splice(i, 1);
    if (!owner.startNodeId && owner.nodes[0]) owner.startNodeId = owner.nodes[0].id;
    return true;
  }
  const node = nodeOf(owner, at), list = node ? null : listAround(owner, at);
  if (node) deleteNode(owner.graph, node.id);
  else if (list) list.splice(list.indexOf(at), 1);
  else return false;
  recompile(owner);
  return true;
}

/** Gives a line to someone else; no name = nobody. A dialogue has a list of its
 *  speakers, and gets a new one for a new name. */
export function giveLine(p: any, { root, at, kind }: LineSpot, name: string, face = ""): boolean {
  const owner = findAt(p, root);
  if (!owner) return false;
  if (kind === "command") {
    at.name = name;
    at.face = face;
    recompile(owner);
    return true;
  }
  const people = owner.speakers = arr(owner.speakers);
  let who = people.find((s) => s.name === name);
  if (!who && name) people.push(who = { id: people.reduce((most, s) => Math.max(most, Number(s.id) || 0), 0) + 1, name, portrait: face });
  at.speakerId = who ? who.id : 0;
  at.portrait = ""; // the one of the speaker
  return true;
}
