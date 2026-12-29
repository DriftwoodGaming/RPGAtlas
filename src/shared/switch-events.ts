/* RPGAtlas — src/shared/switch-events.ts
   The pages behind two ready-made events: a Switch (a lever or a floor plate that turns a
   switch or changes a variable) and a Gate (it stands in the way until something opens
   it). Plain data in, plain pages out, so they can be tested without a window. An author
   can open the finished event and see how it works: ordinary pages, ordinary commands.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface ReadyPage { [key: string]: any; cond?: Record<string, any>; commands: any[] }

export interface SwitchPlan {
  charset: string;
  /** "press" = the action button, "step" = walking onto it. */
  worked: "press" | "step";
  controls: "switch" | "variable";
  switchId: number;
  /** What being on means for the switch. */
  to: boolean;
  varId: number;
  op: "set" | "add" | "sub";
  val: number;
  /** For "set": the number it goes back to. */
  offVal: number;
  /** "toggle" = on and off; "once" = stays on for good; "spring" = works every time and
   *  springs back at once. */
  use: "toggle" | "once" | "spring";
  startOn: boolean;
  /** Seconds until it turns itself back; 0 = never. */
  back: number;
  itemId: number;
  itemUsed: boolean;
  needText: string;
  sound: string;
  onText: string;
  offText: string;
}
export const newSwitchPlan = (): SwitchPlan => ({
  charset: "lever", worked: "press", controls: "switch", switchId: 1, to: true, varId: 1, op: "add", val: 1, offVal: 0,
  use: "toggle", startOn: false, back: 0, itemId: 0, itemUsed: false, needText: "It won't move. Something is missing.", sound: "lever", onText: "", offText: "",
});

type Say = (text: string) => any;
const plainSay: Say = (text) => ({ t: "text", name: "", face: "", text });
const has = (id: number, then: any[], missing: any[]): any => ({ t: "if", cond: { kind: "item", itemKind: "item", id }, then, else: missing });
const refused = (text: string, say: Say): any[] => [{ t: "se", name: "buzzer" }, ...(text.trim() ? [say(text)] : [])];

export function switchPages(p: SwitchPlan, say: Say = plainSay): ReadyPage[] {
  const step = p.worked === "step";
  const base = { charset: p.charset, dir: 0, trigger: step ? "touch" : "action", priority: step ? "below" : "same" };
  const variable = p.controls === "variable", spring = p.use === "spring";
  const words = (text: string): any[] => (text.trim() ? [say(text)] : []);
  const sound = p.sound ? [{ t: "se", name: p.sound }] : [];
  // A switch that is turned ON shows by itself whether the lever is on, so that two levers
  // for one switch agree. Everything else is remembered in the event's own switch A.
  const own = variable || !p.to;
  const work = (on: boolean): any[] => [
    variable
      ? { t: "var", id: p.varId, ...(on ? { op: p.op, val: p.val } : p.op === "set" ? { op: "set", val: p.offVal } : { op: p.op === "add" ? "sub" : "add", val: p.val }) }
      : { t: "switch", id: p.switchId, val: on ? p.to : !p.to },
    ...(own && !spring ? [{ t: "selfsw", key: "A", val: on }] : []),
  ];
  const guarded = (list: any[]): any[] =>
    p.itemId ? [has(p.itemId, [...(p.itemUsed ? [{ t: "item", kind: "item", id: p.itemId, op: "sub", val: 1 }] : []), ...list], refused(p.needText, say))] : list;

  if (spring) {
    return [{ ...base, pose: 0, commands: guarded([...sound, { t: "openEvent", way: "open", ticks: 20 }, ...work(true), ...words(p.onText), { t: "openEvent", way: "close", ticks: 20 }]) }];
  }
  const isOn = own ? { selfSw: "A" } : { switchId: p.switchId };
  const timed = p.back > 0, once = p.use === "once";
  const turnBack = [...sound, ...work(false), ...(once ? [{ t: "selfsw", key: "C", val: true }] : [])];
  // The last three seconds are heard.
  const waits = Math.max(0, p.back - 3), ticks = Math.min(3, p.back);
  const pages: ReadyPage[] = [];
  if (p.startOn) pages.push({ ...base, pose: 2, trigger: "auto", commands: [{ t: "selfsw", key: "B", val: true }, ...work(true)] });
  pages.push({ ...base, ...(p.startOn ? { cond: { selfSw: "B" } } : {}), pose: 0, play: "close", playTicks: 20, commands: guarded([...sound, ...work(true), ...words(p.onText)]) });
  pages.push({
    ...base, cond: isOn, pose: 2, play: "open", playTicks: 20, ...(timed ? { trigger: "parallel" } : {}),
    commands: timed
      ? [...(waits ? [{ t: "wait", frames: waits * 60 }] : []), ...Array.from({ length: ticks }, () => [{ t: "se", name: "tick" }, { t: "wait", frames: 60 }]).flat(), ...turnBack]
      : once ? [] : [...turnBack, ...words(p.offText)],
  });
  if (timed && once) pages.push({ ...base, cond: { selfSw: "C" }, pose: 0, play: "close", playTicks: 20, commands: [] });
  return pages;
}

export interface GatePlan {
  charset: string;
  opens: "switch" | "variable" | "key" | "press";
  switchId: number;
  varId: number;
  val: number;
  itemId: number;
  itemUsed: boolean;
  /** Afterwards: gone, or open and still to be seen. "fade" suits flames and people. */
  after: "gone" | "stay" | "fade";
  ticks: number;
  sound: string;
  shutText: string;
}
export const newGatePlan = (): GatePlan => ({
  charset: "gate_iron", opens: "switch", switchId: 1, varId: 1, val: 3, itemId: 0, itemUsed: false, after: "gone", ticks: 90, sound: "door",
  shutText: "It won't open. There must be a switch somewhere.",
});
/** `remember` = the switch that keeps a wide gate (two events) open; 0 = the event's own. */
export function gatePages(p: GatePlan, remember = 0, say: Say = plainSay): ReadyPage[] {
  const open = remember ? { t: "switch", id: remember, val: true } : { t: "selfsw", key: "A", val: true };
  const sound = p.sound ? [{ t: "se", name: p.sound }] : [];
  const shut = p.shutText.trim() ? [say(p.shutText)] : [];
  const commands =
    p.opens === "press" ? [...sound, open]
      : p.opens === "key" ? [has(p.itemId, [{ t: "se", name: "unlock" }, ...(p.itemUsed ? [{ t: "item", kind: "item", id: p.itemId, op: "sub", val: 1 }] : []), ...sound, open], refused(p.shutText, say))]
        : shut;
  const cond = p.opens === "switch" ? { switchId: p.switchId } : p.opens === "variable" ? { varId: p.varId, varVal: p.val, cmp: ">=" } : remember ? { switchId: remember } : { selfSw: "A" };
  return [
    { charset: p.charset, ...(p.after === "fade" ? {} : { pose: 0, play: "close", playTicks: p.ticks }), trigger: "action", priority: "same", commands },
    { charset: p.charset, cond, ...(p.after === "fade" ? {} : { pose: 0 }), play: p.after === "gone" ? "openGone" : p.after === "stay" ? "open" : "fade", playTicks: p.ticks, trigger: "action", priority: "same", through: true, commands: [] },
  ];
}
