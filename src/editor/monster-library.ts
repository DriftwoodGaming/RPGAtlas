/* RPGAtlas — src/editor/monster-library.ts
   The built-in monsters (RA.MONSTER_ROWS in js/data.js) and this project. A new
   project starts with all of them. An older one keeps its own list, and takes the
   ones its author picks in the galleries: a copy brings along whatever it needs
   (skills, states, animations, the friends it calls), found again by name, because
   ids differ from game to game.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { DataDefaults, RA } from "../shared/deps.js";
import { addBuiltIn } from "./animation-library";
import { addBuiltInStates } from "./state-library";

let made: any = null;
/** A new project, which has every built-in enemy, troop and skill in it. */
export function monsterStock(): any {
  return made || (made = DataDefaults.newProject());
}

const copyOf = (x: any): any => JSON.parse(JSON.stringify(x));
const nextId = (list: any[]): number => list.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
const without = (own: any[], stock: any[]): any[] => {
  const names = new Set((own || []).map((x) => x.name));
  return stock.filter((x) => !names.has(x.name));
};
export const missingEnemies = (project: any, stock: any): any[] => without(project.enemies, stock.enemies);
export const missingTroops = (project: any, stock: any): any[] => without(project.troops, stock.troops);

/** Looks things of the stock up in the project by name, and brings what is missing. */
export function porter(project: any, stock: any) {
  const list = (key: string): any[] => (project[key] = project[key] || []);
  const elements = new Set(RA.typeList(project, "elements").map((e: any) => e.key));
  const same = (key: string, id: any): [any, any] => {
    const theirs = RA.byId(stock[key] || [], Number(id));
    return [theirs, theirs && list(key).find((x) => x.name === theirs.name)];
  };
  function state(id: any): number {
    const [theirs, own] = same("states", id);
    return own ? own.id : theirs ? addBuiltInStates(project, [theirs], stock.states)[0] : 0;
  }
  function animation(id: any): number {
    const [theirs, own] = same("animations", id);
    return own ? own.id : theirs ? addBuiltIn(project, theirs) : 0;
  }
  function skill(id: any): number {
    const [theirs, own] = same("skills", id);
    if (own || !theirs) return own ? own.id : 0;
    const s = { ...copyOf(theirs), id: nextId(list("skills")) };
    list("skills").push(s);
    if (s.stateId) s.stateId = state(s.stateId);
    if (s.animationId) s.animationId = animation(s.animationId);
    if (s.element && !elements.has(s.element)) delete s.element;
    return s.id;
  }
  function category(id: any): number {
    const name = (RA.byId(RA.typeList(stock, "enemyCategories"), Number(id)) || {}).name;
    if (!name) return 0;
    const own = RA.typeList(project, "enemyCategories"), there = own.find((c: any) => c.name === name);
    if (there) return there.id;
    if (!project.system || !project.system.types || !Array.isArray(project.system.types.enemyCategories)) return 0;
    const c = { id: nextId(own), name };
    project.system.types.enemyCategories.push(c);
    return c.id;
  }
  function trait(t: any): any[] {
    const [, head, key] = /^(?:(\w+):)?(.*)$/.exec(String(t.key))!;
    if (t.type === "element") return elements.has(key) ? [t] : [];
    if (t.type === "special" && (key === "fallSkill" || key === "attackSkill")) { const id = skill(t.value); return id ? [{ ...t, value: id }] : []; }
    if (t.type !== "state") return [t];
    const id = state(key);
    return id ? [{ ...t, key: (head ? head + ":" : "") + id }] : [];
  }
  /** Always a new copy: two of the same name can be wanted. */
  function enemy(theirs: any): number {
    const e = { ...copyOf(theirs), id: nextId(list("enemies")) };
    list("enemies").push(e); // before its friends, who may call it back
    e.categoryId = category(e.categoryId);
    e.traits = (e.traits || []).flatMap(trait);
    for (const a of e.actions || []) {
      if (a.skillId) a.skillId = skill(a.skillId);
      if (a.enemyId) a.enemyId = enemyNamed(a.enemyId);
      if (a.cond && a.cond.stateId) a.cond.stateId = state(a.cond.stateId);
    }
    // Loot the game has nothing like stays behind.
    const kinds: Record<string, string> = { item: "items", weapon: "weapons", armor: "armors" };
    e.drops = (e.drops || []).flatMap((d: any) => { const [, own] = same(kinds[d.kind] || "items", d.id); return own ? [{ ...d, id: own.id }] : []; });
    if (!e.drops.length) delete e.drops;
    return e.id;
  }
  function enemyNamed(id: any): number {
    const [theirs, own] = same("enemies", id);
    return own ? own.id : theirs ? enemy(theirs) : 0;
  }
  return { enemy, enemyNamed, skill, trait };
}

/** Copy built-in enemies into the project. Returns the ids they got. */
export function addBuiltInEnemies(project: any, wanted: any[], stock: any): number[] {
  const bring = porter(project, stock), at = new Map<any, number>();
  // One may already have come along as a friend of an earlier one.
  const before = new Set((project.enemies || []).map((e: any) => e.name));
  for (const e of wanted) {
    const came = before.has(e.name) ? null : (project.enemies || []).find((x: any) => x.name === e.name);
    at.set(e, came ? came.id : bring.enemy(e));
  }
  return wanted.map((e) => at.get(e)!);
}
/** Copy built-in troops, with the enemies in them the project does not have. */
export function addBuiltInTroops(project: any, wanted: any[], stock: any): number[] {
  const bring = porter(project, stock), list = (project.troops = project.troops || []);
  return wanted.map((t) => {
    const troop = { ...copyOf(t), id: nextId(list), enemies: t.enemies.map(bring.enemyNamed) };
    if (!troop.pages) troop.pages = [];
    list.push(troop);
    return troop.id;
  });
}
