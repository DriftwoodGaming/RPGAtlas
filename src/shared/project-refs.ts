/* RPGAtlas — src/shared/project-refs.ts
   Everything in a project that points at something else by number: which
   events, common events, dialogues, quests and database entries use Switch 5,
   the Potion, or the Forest map. One walk serves two tools: "where is this
   used?" (Event Searcher) and Check My Project (project-check.ts).
   Pure data in, data out — no DOM. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "./words.js";
import { slotDefs } from "./equip-slots.js";

export type RefKind =
  | "switch" | "var" | "item" | "weapon" | "armor" | "map" | "commonEvent"
  | "troop" | "enemy" | "actor" | "class" | "skill" | "state" | "animation"
  | "quest" | "dialogue";

/** Somewhere an author can go and look. */
export interface Place {
  /** "Town → Guard (page 2)", "Quest: Lost Cat" */
  label: string;
  mapId?: number;
  eventId?: number;
  /** The event's page, counted from 0. */
  page?: number;
  dialogueId?: number;
  nodeId?: number;
  /** Database tab, by its caption, and the entry on it. */
  tab?: string;
  entryId?: number;
}

export interface ProjectRef {
  kind: RefKind;
  id: number;
  /** What the place does with it: "Control Switch", "Page condition". */
  what: string;
  place: Place;
  /** Changes the switch or variable. */
  writes?: boolean;
  /** Waits for the switch to be ON, or the variable to be above zero. */
  waits?: boolean;
}

/** Project list and Database tab for each kind (switches and variables are
 *  name lists on the System record, and maps are not in the Database). */
export const REF_LISTS: Record<Exclude<RefKind, "switch" | "var">, { list: string; label: string; tab?: string }> = {
  item: { list: "items", label: "Item", tab: "Items" },
  weapon: { list: "weapons", label: "Weapon", tab: "Weapons" },
  armor: { list: "armors", label: "Armor", tab: "Armors" },
  map: { list: "maps", label: "Map" },
  commonEvent: { list: "commonEvents", label: "Common Event", tab: "Common Events" },
  troop: { list: "troops", label: "Troop", tab: "Troops" },
  enemy: { list: "enemies", label: "Enemy", tab: "Enemies" },
  actor: { list: "actors", label: "Actor", tab: "Actors" },
  class: { list: "classes", label: "Class", tab: "Classes" },
  skill: { list: "skills", label: "Skill", tab: "Skills" },
  state: { list: "states", label: "State", tab: "States" },
  animation: { list: "animations", label: "Animation", tab: "Animations" },
  quest: { list: "quests", label: "Quest", tab: "Quests" },
  dialogue: { list: "dialogues", label: "Dialogue" },
};

const arr = (v: any): any[] => (Array.isArray(v) ? v : []);

/** Depth-first over a command list and every branch inside it. */
export function walkCommandTree(list: any, visit: (cmd: any) => void): void {
  for (const c of arr(list)) {
    if (!c) continue;
    visit(c);
    for (const branch of [c.then, c.else, c.body, c.onWin, c.onEscape, c.onLose]) walkCommandTree(branch, visit);
    for (const branch of arr(c.branches)) walkCommandTree(branch, visit);
  }
}

/** Every command list in the project, with where it lives. */
export function eachCommandList(p: any, visit: (commands: any[], place: Place, page?: any) => void): void {
  for (const m of arr(p.maps))
    for (const ev of arr(m.events))
      arr(ev.pages).forEach((pg: any, i: number) => visit(arr(pg.commands), eventPlace(m, ev, i), pg));
  for (const ce of arr(p.commonEvents)) visit(arr(ce.commands), dbPlace("commonEvent", ce));
  for (const tr of arr(p.troops))
    for (const pg of arr(tr.pages)) visit(arr(pg.commands), dbPlace("troop", tr));
  for (const d of arr(p.dialogues))
    for (const n of arr(d.nodes)) if (n.commands) visit(arr(n.commands), dialoguePlace(d, n));
}

function eventPlace(m: any, ev: any, page: number): Place {
  return {
    label: m.name + " → " + (ev.name || say("Event") + " " + ev.id) + (arr(ev.pages).length > 1 ? " " + say("(page {n})", { n: page + 1 }) : ""),
    mapId: m.id, eventId: ev.id, page,
  };
}
function dbPlace(kind: Exclude<RefKind, "switch" | "var">, entry: any): Place {
  const meta = REF_LISTS[kind];
  return { label: say(meta.label) + ": " + (entry.name || "#" + entry.id), tab: meta.tab, entryId: entry.id };
}
function dialoguePlace(d: any, node?: any): Place {
  return { label: say("Dialogue") + ": " + d.name, dialogueId: d.id, nodeId: node && node.id };
}

export function collectRefs(p: any): ProjectRef[] {
  const refs: ProjectRef[] = [];
  let place: Place = { label: "" };
  /** 0, blank and negative ids mean "none" / "everyone" throughout. */
  const add = (kind: RefKind, id: any, what: string, extra?: Partial<ProjectRef>) => {
    const n = Number(id);
    if (Number.isInteger(n) && n > 0) refs.push({ kind, id: n, what: say(what), place, ...extra });
  };
  /** Items, weapons and armors share one field pair; missing kind = item. */
  const goods = (kind: any, id: any, what: string) =>
    add(kind === "weapon" || kind === "armor" ? kind : "item", id, what);

  const condition = (c: any, what: string, depth = 0): void => {
    if (!c || depth > 16) return;
    switch (c.kind) {
      case "all": case "any":
        for (const sub of arr(c.conds)) condition(sub, what, depth + 1);
        break;
      case "switch": add("switch", c.id, what, { waits: c.val !== false }); break;
      case "var":
        add("var", c.id, what, {
          waits: !(Number(c.valVarId) > 0) && Number(c.val) > 0 && (c.cmp == null || [">=", ">", "=="].includes(c.cmp)),
        });
        add("var", c.valVarId, what);
        break;
      case "quest": add("quest", c.questId, what); break;
      case "item": goods(c.itemKind, c.id, what); break;
      case "actor":
        add("actor", c.actorId, what);
        if (c.check === "weapon" || c.check === "armor") add(c.check, c.itemId, what);
        break;
      case "mzScript": code(c.code, what); break;
    }
  };

  /** Numbers written out in a script. Anything computed can't be seen. */
  const code = (src: any, what: string): void => {
    for (const m of String(src || "").matchAll(
      /\b(setSwitch|getSwitch|setVar|getVar|callCommonEvent|callDialogue|(?:start|complete|fail|abandon)Quest|questStatus)\(\s*(\d+)|\$game(Switches|Variables)\.(value|setValue)\(\s*(\d+)/g)) {
      const fn = m[1];
      if (!fn) add(m[3] === "Switches" ? "switch" : "var", m[5], what, { writes: m[4] === "setValue" });
      else if (fn.endsWith("Switch")) add("switch", m[2], what, { writes: fn === "setSwitch" });
      else if (fn.endsWith("Var")) add("var", m[2], what, { writes: fn === "setVar" });
      else if (fn === "callCommonEvent") add("commonEvent", m[2], what);
      else if (fn === "callDialogue") add("dialogue", m[2], what);
      else add("quest", m[2], what);
    }
  };

  const text = (s: any, what: string): void => {
    for (const m of String(s || "").matchAll(/\\([vn])\[(\d+)\]/gi))
      add(m[1].toLowerCase() === "v" ? "var" : "actor", m[2], what);
  };

  const command = (c: any): void => {
    switch (c.t) {
      case "text": text(c.text, "Show Text"); text(c.name, "Show Text"); break;
      case "scrollText": text(c.text, "Scrolling Text"); break;
      case "choices":
        for (const o of arr(c.options)) text(o, "Show Choices");
        for (const k of arr(c.conditions)) condition(k, "Show Choices condition");
        break;
      case "if": condition(c.cond, "Conditional Branch"); break;
      case "switch": add("switch", c.id, "Control Switch", { writes: true }); break;
      case "var":
        add("var", c.id, "Control Variable", { writes: true });
        add("var", c.valVarId, "Control Variable");
        break;
      case "getData":
        add("var", c.varId, "Get Game Data", { writes: true });
        if (c.what === "item") goods(c.kind, c.id, "Get Game Data");
        if (c.what === "hero") add("actor", c.actorId, "Get Game Data");
        break;
      case "banner": text(c.title, "Show Banner"); text(c.sub, "Show Banner"); break;
      case "eventPlace": if (c.byVar) for (const v of [c.x, c.y]) add("var", v, "Set Event Location"); break;
      case "changeHp": case "changeMp":
        add("actor", c.actorId, "Change Actor"); add("var", c.valVarId, "Change Actor"); break;
      case "heal": add("actor", c.actorId, "Heal Party"); break;
      case "inputNumber": add("var", c.varId, "Input Number", { writes: true }); break;
      case "selectItem": add("var", c.varId, "Select Item", { writes: true }); break;
      case "getLocationInfo": add("var", c.varId, "Get Location Info", { writes: true }); break;
      case "questStart": case "questAdvanceObj": case "questSetObj": case "questComplete": case "questFail":
        add("quest", c.questId, "Quest command"); break;
      case "commonEvent": add("commonEvent", c.commonEventId, "Call Common Event"); break;
      case "dialogue": add("dialogue", c.dialogueId, "Play Dialogue"); break;
      case "transfer": add("map", c.mapId, "Transfer Player"); break;
      case "setVehiclePos":
        if (!c.byVar) add("map", c.mapId, "Set Vehicle Location");
        else for (const v of [c.mapId, c.x, c.y]) add("var", v, "Set Vehicle Location");
        break;
      case "gold": add("var", c.valVarId, "Change Gold"); break;
      case "item": goods(c.kind, c.id, "Change Items"); add("var", c.valVarId, "Change Items"); break;
      case "shop": for (const g of arr(c.goods)) goods(g.kind, g.id, "Open Shop"); break;
      case "battle": add("troop", c.troopId, "Start Battle"); break;
      case "playAnim": add("animation", c.animationId, "Play Animation"); break;
      case "timer": add("commonEvent", c.common, "Timer"); break;
      case "party": add("actor", c.actorId, "Change Party"); break;
      case "changeSkill": add("actor", c.actorId, "Change Skill"); add("skill", c.skillId, "Change Skill"); break;
      case "changeEquip":
        add("actor", c.actorId, "Change Equipment");
        add(Number(c.slot) ? (slotDefs(p).find((s) => s.typeId === Number(c.slot)) || { kind: "armor" as const }).kind
          : c.slot === "armor" ? "armor" : "weapon", c.itemId, "Change Equipment");
        break;
      case "changeClass": add("actor", c.actorId, "Change Class"); add("class", c.classId, "Change Class"); break;
      case "changeState": add("actor", c.actorId, "Change State"); add("state", c.stateId, "Change State"); break;
      case "changeEnemyState": add("state", c.stateId, "Change Enemy State"); break;
      case "enemyTransform": add("enemy", c.enemyId, "Enemy Transform"); break;
      case "forceAction": add("skill", c.skillId, "Force Action"); break;
      case "nameInput": add("actor", c.actorId, "Name Input"); text(c.prompt, "Name Input"); break;
      case "changeExp": case "changeLevel": case "changeParam": case "changeName":
      case "partyLead": case "changeActorImage": case "changeNickname": case "changeProfile": case "changeTp":
        add("actor", c.actorId, "Change Actor"); break;
      case "script": case "mzScript": code(c.code, "Script"); break;
      case "move":
        for (const s of arr(c.route)) if (s && s.k === "switch") add("switch", s.id, "Set Move Route", { writes: true });
        break;
    }
  };

  // ---- maps ----
  for (const m of arr(p.maps)) {
    place = { label: m.name + " " + say("(map)"), mapId: m.id };
    const enc = m.encounters || {};
    const pools = [enc.troops, enc.byTime && enc.byTime.night, ...Object.values(enc.byRegion || {})];
    for (const id of new Set(pools.flatMap(arr))) add("troop", id, "Random encounters");
    for (const z of arr(m.zones)) {
      place = { label: m.name + " → " + (z.name || say("Zone {n}", { n: z.id })), mapId: m.id };
      if (z.kind === "transfer" && z.transfer) add("map", z.transfer.mapId, "Transfer zone");
      if (z.kind === "encounter" && z.encounter) for (const id of arr(z.encounter.troops)) add("troop", id, "Encounter zone");
    }
  }

  // ---- command lists, and the pages that hold them ----
  eachCommandList(p, (commands, at, page) => {
    place = at;
    if (page) {
      const c = page.cond || {};
      add("switch", c.switchId, "Page condition", { waits: true });
      add("var", c.varId, "Page condition", {
        waits: Number(c.varVal) > 0 && [">=", ">", "=="].includes(c.cmp || ">="),
      });
      add("quest", c.questId, "Page condition");
      add("quest", c.objectiveQuestId, "Page condition");
      if (page.combat && page.combat.enabled) {
        add("enemy", page.combat.enemyId, "Enemy on the map");
        add("switch", page.combat.defeatSwitch, "When the enemy is beaten", { writes: true });
        for (const ph of arr((page.combat.own || {}).phases)) add("enemy", ph.helper, "Calls for help on the map");
      }
    }
    walkCommandTree(commands, command);
  });

  // ---- dialogues ----
  for (const d of arr(p.dialogues)) {
    for (const n of arr(d.nodes)) {
      place = dialoguePlace(d, n);
      text(n.text, "Dialogue line");
      condition(n.condition, "Dialogue condition");
      for (const o of arr(n.options)) { text(o.text, "Dialogue choice"); condition(o.condition, "Dialogue choice condition"); }
      for (const id of arr(n.includeIds)) add("dialogue", id, "Shared topics");
    }
    place = dialoguePlace(d);
    for (const tp of arr(d.topics)) { text(tp.text, "Dialogue topic"); condition(tp.condition, "Dialogue topic condition"); }
  }

  // ---- database ----
  for (const ce of arr(p.commonEvents)) {
    place = dbPlace("commonEvent", ce);
    if (ce.trigger && ce.trigger !== "none") add("switch", ce.switchId, "Common event condition", { waits: true });
  }
  const traits = (list: any) => {
    for (const t of arr(list)) {
      if (!t) continue;
      const key = String(t.key), after = key.slice(key.indexOf(":") + 1);
      if (t.type === "state") add("state", after, "Trait");
      else if (t.type === "skill" && /^(add|seal):/.test(key)) add("skill", after, "Trait");
      else if (key === "fallSkill" || key === "attackSkill") add("skill", t.value, "Trait");
    }
  };
  const unleashes = (piece: any) => { for (const u of arr(piece.unleash)) if (u) add("skill", u.skillId, "Unleashed skill"); };
  for (const a of arr(p.actors)) {
    place = dbPlace("actor", a);
    add("class", a.classId, "Class");
    add("weapon", a.weaponId, "Starting equipment");
    add("weapon", a.weapon2Id, "Starting equipment");
    add("armor", a.armorId, "Starting equipment");
    for (const s of slotDefs(p)) if (a.equips && s.key.startsWith("slot:")) add(s.kind, a.equips[s.key], "Starting equipment");
    traits(a.traits);
  }
  for (const c of arr(p.classes)) {
    place = dbPlace("class", c);
    for (const l of arr(c.learnings)) add("skill", l.skillId, "Learned skill");
    traits(c.traits);
  }
  for (const kind of ["skill", "item"] as const)
    for (const s of arr(p[REF_LISTS[kind].list])) {
      place = dbPlace(kind, s);
      add("state", s.stateId, "State effect");
      add("animation", s.animationId, "Animation");
      add("commonEvent", s.commonEventId, "Common event effect");
      for (const id of arr(s.learn)) add("skill", id, "Teaches skill");
    }
  for (const x of arr(p.gearParts && p.gearParts.list)) { place = { label: "Prefix or suffix: " + x.name, tab: "Prefixes & Suffixes" }; traits(x.traits); }
  for (const w of arr(p.weapons)) { place = dbPlace("weapon", w); add("animation", w.animationId, "Animation"); traits(w.traits); unleashes(w); }
  for (const a of arr(p.armors)) { place = dbPlace("armor", a); traits(a.traits); unleashes(a); }
  for (const s of arr(p.states)) { place = dbPlace("state", s); traits(s.traits); add("state", s.becomes, "Turns into"); for (const id of arr(s.replaces)) add("state", id, "Replaces"); }
  for (const e of arr(p.enemies)) {
    place = dbPlace("enemy", e);
    for (const ph of arr((e.map || {}).phases)) add("enemy", ph.helper, "Calls for help on the map");
    for (const a of arr(e.actions)) {
      if (a.act === "call") add("enemy", a.enemyId, "Calls for help");
      if (!a.act) add("skill", a.skillId, "Enemy action");
      const c = a.cond || {};
      if (c.kind === "switch") add("switch", c.switchId, "Enemy action condition", { waits: true });
      if (c.kind === "stateSelf") add("state", c.stateId, "Enemy action condition");
    }
    for (const d of arr(e.drops)) goods(d.kind, d.id, "Enemy drop");
    traits(e.traits);
  }
  for (const tr of arr(p.troops)) {
    place = dbPlace("troop", tr);
    for (const id of new Set(arr(tr.enemies))) add("enemy", id, "Troop member");
    for (const pg of arr(tr.pages)) {
      const c = pg.cond || {};
      add("switch", c.switchId, "Battle event condition", { waits: true });
      if (c.actorHpBelow) add("actor", c.actorHpBelow.actorId, "Battle event condition");
    }
  }
  for (const q of arr(p.quests)) {
    place = dbPlace("quest", q);
    for (const o of arr(q.objectives)) {
      if (o.kind === "kill") add("enemy", o.enemyId, "Objective");
      if (o.kind === "fetch") goods(o.itemKind, o.id, "Objective");
      add("map", o.targetMapId, "Objective");
    }
    const on = (v: any) => v === true || v === "true"; // as js/quests.js reads it
    for (const r of arr(q.startReqs)) {
      if (r.kind === "quest") add("quest", r.questId, "Requirement");
      if (r.kind === "switch") add("switch", r.id, "Requirement", { waits: on(r.val) });
      if (r.kind === "var") add("var", r.id, "Requirement", { waits: Number(r.val) > 0 && r.cmp !== "<=" });
    }
    for (const f of arr(q.failConditions)) {
      if (f.kind === "switch" || f.kind === "var") add(f.kind, f.id, "Fail condition");
      if (f.kind === "battleLose") add("troop", f.troopId, "Fail condition");
      if (f.kind === "enemyDefeatCount") add("enemy", f.enemyId, "Fail condition");
    }
    for (const r of arr(q.rewards)) if (r.kind === "item") goods(r.itemKind, r.id, "Reward");
    for (const f of arr(q.failEffects)) {
      if (f.kind === "switch" || f.kind === "var") add(f.kind, f.id, "Fail effect", { writes: true });
      if (f.kind === "item") goods(f.itemKind, f.id, "Fail effect");
      if (f.kind === "questUnlock" || f.kind === "questLock") add("quest", f.questId, "Fail effect");
    }
    for (const id of arr(q.nextQuestIds)) add("quest", id, "Next quest");
  }

  // ---- system ----
  const sys = p.system || {};
  place = { label: say("System"), tab: "System" };
  add("map", sys.startMapId, "Start position");
  for (const id of arr(sys.party)) add("actor", id, "Starting party");
  for (const v of Object.values(sys.vehicles || {}) as any[]) if (v && v.charset) add("map", v.mapId, "Vehicle start");
  for (const w of arr(sys.hudDesign && sys.hudDesign.widgets)) {
    if (w.binding === "variable") add("var", w.bindingId, "HUD widget");
    if (w.binding === "switch") add("switch", w.bindingId, "HUD widget");
    for (const it of arr(w.menuItems)) if (it.action === "commonEvent") add("commonEvent", it.commonEventId, "HUD menu");
  }
  return refs;
}

/** Every use of one thing, grouped so a place appears once per kind of use. */
export function findUses(p: any, kind: RefKind, id: number): ProjectRef[] {
  const seen = new Set<string>();
  return collectRefs(p).filter((r) => {
    if (r.kind !== kind || r.id !== id) return false;
    const key = r.place.label + "|" + r.place.mapId + "|" + r.place.eventId + "|" + r.place.nodeId + "|" + r.what;
    return seen.has(key) ? false : !!seen.add(key);
  });
}
