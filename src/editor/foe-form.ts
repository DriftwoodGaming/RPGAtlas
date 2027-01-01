/* RPGAtlas — src/editor/foe-form.ts
   How an enemy behaves on the map, as a form: pick a character, read in one sentence what
   it does, see how far it sees and strikes, and change any part of it. Database > Enemies
   uses it for an enemy wherever it appears, the event window for one single event. Only
   what differs from the chosen character is written into the project.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "./i18n";
import { RA, editorState as S } from "./editor-state";
import { chk, dbOpts, field, group, h, MUSIC_OPTS, nIn, row, sel, tick, ticks, tIn } from "./dom";
import { modal } from "./modals";
import { touch } from "./persistence";
import { rangePicture, RANGE_COLORS } from "./foe-picture";
import { walkerOf } from "./database/monster-words";
import {
  attacksOf, BOSS_HP, dangerOf, enemyFoe, FIGHT, FOE_ATTACKS, FOE_KINDS, foeOf, foeSentence, IDLE, newPhase, PACES, phaseNow, SPEEDS, type Foe,
} from "../shared/map-foe";

/** Where a form reads and writes. */
export interface FoeStore {
  enemy: any;
  /** What is written down so far. */
  own(): any;
  write(own: any): void;
  /** The usual settings of `kind` here. */
  usual(kind: string): Foe;
  now(): Foe;
  charset(): string;
}
/** The enemy itself, for every event it appears in. */
export const enemyStore = (enemy: any): FoeStore => ({
  enemy,
  own: () => (enemy.map && enemy.map.kind ? enemy.map : { ...enemyFoe(enemy) }),
  write: (own) => { enemy.map = own; },
  usual: (kind) => foeOf({ ...enemy, map: { kind } }),
  now: () => foeOf(enemy),
  charset: () => walkerOf(enemy),
});
/** One event page, which may differ from its enemy. */
export const eventStore = (enemy: any, page: any): FoeStore => ({
  enemy,
  own: () => ({ ...(page.combat.own || {}) }),
  write(own) {
    if (own.kind === foeOf(enemy).kind) delete own.kind;
    if (Object.keys(own).length) page.combat.own = own; else delete page.combat.own;
  },
  usual: (kind) => foeOf(enemy, { own: { kind } }),
  now: () => foeOf(enemy, page.combat),
  charset: () => page.charset,
});

// ---- how strong is it? ----
const POWER = [["atk", 4, 0.8], ["def", 3, 0.7], ["mat", 2, 0.5], ["mdf", 1, 0.4]] as const;
/** The first hero of the game at a level, with the gear that comes with it. */
function heroAt(level: number): any {
  const a = (S.proj.actors || [])[0], c: any = a && RA.byId(S.proj.classes || [], a.classId);
  const at = (k: string) => (c ? (Number(c.base && c.base[k]) || 0) + (Number(c.growth && c.growth[k]) || 0) * (level - 1) : 10 + level * 2);
  const out: any = { mhp: Math.max(1, at("mhp")) };
  for (const [k, base, more] of POWER) out[k] = at(k) + base + more * level;
  return out;
}
/** "A fair fight from about level 6: falls after about 4 hits, …" */
export function strengthWords(enemy: any, foe: Foe): string {
  const first = dangerOf(enemy, foe, heroAt(1));
  if (first.word === "Harmless") return t("Harmless. It {text}.", { text: first.text });
  const fair = ["Harmless", "Very easy", "Easy", "Fair"];
  let level = 1;
  while (level < 99 && !fair.includes(dangerOf(enemy, foe, heroAt(level)).word)) level++;
  const d = dangerOf(enemy, foe, heroAt(level));
  if (!fair.includes(d.word)) return t("Too strong for any hero of this game.");
  return (level === 1 ? t("{word} from the start: {text}.", { word: t(d.word), text: d.text }) : t("A fair fight from about level {level}: {text}.", { level, text: d.text }));
}

// ---- the form ----
export function foeForm(store: FoeStore, changed: () => void = () => {}): any {
  const root = h("div", { class: "foe-form" }), form = h("div", { class: "foe-fields" }), side = h("div", { class: "foe-side" });
  root.append(form, side);
  const set = (key: keyof Foe, v: any): void => {
    const own = { ...store.own() }, kind = store.now().kind, usual: any = store.usual(kind);
    if (JSON.stringify(v) === JSON.stringify(usual[key])) delete own[key]; else own[key] = v;
    own.kind = kind;
    store.write(own);
    told();
  };
  /** One setting, for the helpers of dom.ts. */
  const at = (key: keyof Foe, text = false): any => ({
    get v() { const v: any = store.now()[key]; return text ? String(v) : v; },
    set v(v: any) { set(key, text ? Number(v) : v); },
  });
  const words = (key: keyof Foe): any => ({ get v() { return store.now()[key]; }, set v(v: any) { set(key, v); } });
  const list = (o: readonly { v: string; l: string }[]): any => { const out: any = o.slice(); out.stringValues = true; return out; };
  const num = (label: string, key: keyof Foe, max: number, tip: string): any => { const f = field(label, nIn(at(key), "v", 0, max)); f.title = tip; return f; };

  function told(): void {
    changed();
    drawSide();
  }
  let drawn = "";
  function drawSide(): void {
    const foe = store.now(), sig = JSON.stringify([foe, store.charset(), store.enemy.stats]);
    if (sig === drawn) return;
    drawn = sig;
    const fights = foe.fight !== "ignore", mark = (color: string, text: string) => h("span", null, h("i", { style: "background:" + color }), text);
    side.replaceChildren(
      rangePicture(foe, store.charset(), 300),
      h("div", { class: "foe-legend" },
        fights ? mark(RANGE_COLORS.sight, t("Sees the hero")) : null,
        fights && attacksOf(foe).some((a) => a.shape) ? mark(RANGE_COLORS.attack, t("Strikes")) : null,
        foe.idle !== "stand" && foe.idle !== "hide" ? mark(RANGE_COLORS.way, t("Walks")) : null,
        fights && foe.leash > 0 && foe.fight !== "stay" ? mark(RANGE_COLORS.leash, t("Turns back")) : null),
      h("p", { class: "foe-says" }, foeSentence(store.enemy.name, foe)),
      h("p", { class: "foe-hard" }, strengthWords(store.enemy, foe)));
  }

  function draw(): void {
    const foe = store.now();
    const kinds = h("div", { class: "foe-kinds", role: "listbox", "aria-label": t("Character") }, ...FOE_KINDS.map((k) => h("button", {
      type: "button", class: k.id === foe.kind ? "sel" : "", role: "option", "aria-selected": String(k.id === foe.kind), "data-kind": k.id,
      onclick(e: any) {
        e.preventDefault();
        if (k.id === store.now().kind) return;
        store.write({ kind: k.id });
        touch();
        told();
        draw();
      },
    }, h("b", null, k.name), h("span", null, k.hint))));
    const own = store.own(), differs = Object.keys(own).some((key) => key !== "kind");
    const roam = field("How far (tiles)", nIn(at("roam"), "v", 0, 20)), leash = num(t("Turns back after (tiles)"), "leash", 99, t("So many tiles from its place it gives up and walks home. 0 = it never gives up."));
    const show = () => {
      const f = store.now();
      roam.hidden = f.idle === "stand" || f.idle === "hide";
      fighting.hidden = f.fight === "ignore";
      leash.hidden = f.fight === "stay";
    };
    const fighting = h("div", null,
      row(field("Speed", sel(at("speed", true), "v", list(SPEEDS))), leash,
        num(t("Runs away below (% HP)"), "fleeAt", 99, t("0 = it fights to the end.")),
        num(t("Calls friends within (tiles)"), "call", 20, t("Other enemies this near join the fight when it sees the hero. 0 = it fights alone."))),
      group("Its attacks", attackTicks(() => store.now().attacks, (v) => set("attacks", v)),
        row(field("How quick", sel(at("pace", true), "v", list(PACES))),
          num(t("Damage (%)"), "power", 1000, t("100 = what its stats do in a battle, 50 = half of it.")),
          num(t("Or always exactly"), "damage", 9999, t("0 = its stats decide. Any other number: every blow takes exactly this much.")))));
    form.replaceChildren(
      group("Its character", kinds, differs ? h("button", { type: "button", class: "mini", onclick(e: any) { e.preventDefault(); store.write({ kind: store.now().kind }); touch(); told(); draw(); } }, t("Undo my changes to this character")) : null),
      group("Before it notices the hero",
        row(field("It", sel(words("idle"), "v", list(IDLE), show)), roam,
          num(t("Sees this far (tiles)"), "sight", 30, t("Hiding ones jump out at this distance."))),
        ticks(tick("Walls are in the way of its eyes", chk(at("walls"), "v")), tick("Touching it hurts", chk(at("touch"), "v")))),
      group("When it has seen the hero", row(field("It", sel(words("fight"), "v", list(FIGHT), show))), fighting),
      group("How much it takes",
        row(num("HP", "hp", 999999, t("0 = as in Database. A Boss has {BOSS_HP} times that on the map, because blows come fast there.", { BOSS_HP })),
          num(t("Pushed back (tiles)"), "push", 6, t("By blows that push. 0 = it stands like a rock.")),
          num(t("Safe after a hit (ticks)"), "solid", 180, t("60 ticks are one second. 0 = every blow counts, so that quick weapons can shine."))),
        ticks(tick("Blows don't interrupt it", chk(at("steady"), "v"), "It finishes what it has begun, whatever hits it."))),
      phases(), group("Music", field("While it fights", sel(words("music"), "v", [{ v: "", l: t("(the music goes on)") }, ...MUSIC_OPTS().filter((o: any) => o.v)]))));
    show();
  }
  function attackTicks(get: () => string[], write: (v: string[]) => void): any {
    return ticks(...FOE_ATTACKS.map((a) => tick(a.name, chk({
      get v() { return get().includes(a.id); },
      set v(on: boolean) { write(FOE_ATTACKS.map((x) => x.id).filter((id) => (id === a.id ? on : get().includes(id)))); },
    }, "v"), a.hint)));
  }
  /** What changes as it gets weaker. */
  function phases(): any {
    const box = h("div");
    const write = (next: any[]) => { set("phases", next); touch(); fill(); };
    const edit = (i: number, key: string, usual: any): any => ({
      get v() { const v = (store.now().phases[i] as any)[key]; return v == null ? usual : v; },
      set v(v: any) {
        const next: any[] = RA.clone(store.now().phases);
        if (v === usual || v === "" || v === 0) delete next[i][key]; else next[i][key] = typeof usual === "string" && key !== "say" ? Number(v) : v;
        set("phases", next);
      },
    });
    const same: any = (o: any) => list([{ v: "", l: t("(as before)") }, ...o]);
    function fill(): void {
      const all = store.now().phases;
      box.replaceChildren(...all.map((p, i) => {
        const some = h("details", null, h("summary", null, t("Other attacks from then on")), attackTicks(() => p.attacks && p.attacks.length ? p.attacks : phaseNow(store.now(), Number(p.below) + 0.01).foe.attacks, (v) => { p.attacks = v; edit(i, "attacks", null).v = v.length ? v : ""; }));
        if (p.attacks && p.attacks.length) some.setAttribute("open", "");
        const below = { get v() { return store.now().phases[i].below; }, set v(v: any) { const next: any[] = RA.clone(store.now().phases); next[i].below = Number(v) || 0; set("phases", next); } };
        const text = tIn(edit(i, "say", ""), "v");
        text.placeholder = t("Nothing special");
        const pick = (key: string, o: any) => { const e = edit(i, key, ""); return sel({ get v() { return String(e.v); }, set v(v: any) { e.v = v; } }, "v", same(o)); };
        return h("div", { class: "foe-phase" },
          h("div", { class: "minirow" }, h("b", null, t("With")), nIn(below, "v", 1, 99), h("b", null, t("% HP or less")),
            h("button", { type: "button", class: "mini danger", title: t("Delete this change"), "aria-label": t("Delete this change"), onclick(e: any) { e.preventDefault(); write(store.now().phases.filter((_p, k) => k !== i)); } }, "✕")),
          row(field("It says", text), field("Attacks", pick("pace", PACES)), field("Speed", pick("speed", SPEEDS))),
          row(field("Calls for help", sel(edit(i, "helper", 0), "v", dbOpts(S.proj.enemies, "(nobody)"))), field("How many", nIn(edit(i, "count", 1), "v", 1, 4))), some);
      }), h("button", { type: "button", class: "mini", onclick(e: any) { e.preventDefault(); write([...RA.clone(store.now().phases), { ...newPhase(), below: Math.max(10, (all.length ? all[all.length - 1].below : 75) - 25) }]); } }, t("+ change when it gets weaker")));
    }
    fill();
    return group("When it gets weaker", box);
  }
  draw();
  drawSide();
  return root;
}

/** The form in a window of its own, for one event. Cancel puts everything back. */
export function openFoeDialog(enemy: any, page: any, done: () => void): void {
  const before = RA.clone(page.combat.own || null);
  modal({
    title: t("How this {name} behaves", { name: enemy.name }), class: "roomy foe-modal", draft: true, content: foeForm(eventStore(enemy, page)),
    buttons: [
      { label: "OK", primary: true, onClick(close: any) { close(); done(); } },
      { label: "Cancel", onClick(close: any) { if (before) page.combat.own = before; else delete page.combat.own; close(); done(); } },
    ],
  });
}
