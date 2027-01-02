/* RPGAtlas — src/shared/sound-picks.ts
   Which built-in sound fits, when the author has not said: a skill by its element or
   name, a weapon by its name, a map's weather, and the list of sounds a project uses
   (so they can be made ready before the game needs them). Pure, no audio here.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import type { AmbienceLayer } from "./audio-math";

const ELEMENTS: [string, RegExp][] = [
  ["fire", /fire|flame|ember|inferno|burn|meteor|blaze|lava/],
  ["ice", /\bice|frost|blizzard|freeze|snow|glaci|chill/],
  ["thunder", /thunder|lightning|static|shock|volt|spark/],
  ["water", /water|wave|tide|aqua|rain|bubble/],
  ["wind", /wind|gale|storm|tornado|gust|\bair\b/],
  ["earth", /earth|quake|rock|stone|boulder/],
  ["holy", /holy|light|divine|smite|moon|star|\bsun/],
  ["dark", /dark|shadow|curse|doom|hex|void|drain/],
  ["poison", /poison|venom|spore|toxic|acid/],
];
const WEAPONS: [string, RegExp][] = [
  ["arrow", /arrow|\bbow|shot|volley|boomerang|pistol/],
  ["claw", /claw|bite|fang|scratch|maul/],
  ["stab", /stab|sting|spear|lance|pierc|thrust|dagger|knife|rapier|trident|halberd/],
  ["slash", /slash|sword|blade|edge|cut|cleave|katana|sabre|saber|axe|scythe|scimitar|cleaver/],
  ["blunt", /crush|hammer|mace|club|staff|\brod\b|\bwand|cudgel|flail|knuckle|bash|smash|strike|slam|punch|fist|kick/],
];
const match = (table: [string, RegExp][], text: string): string | null => {
  for (const [sound, words] of table) if (words.test(text)) return sound;
  return null;
};

/** The sound of a skill with no animation of its own. */
export function skillSound(skill: any, critical?: boolean): string {
  if (!skill) return critical ? "crit" : "hit";
  const name = String(skill.name || "").toLowerCase();
  if (skill.type === "heal") return skill.revive ? "revive" : "heal";
  if (skill.type === "phys") return critical ? "crit" : match(WEAPONS, name) || "hit";
  return match(ELEMENTS, String(skill.element || "").toLowerCase()) || match(ELEMENTS, name) || (skill.stateId === 1 ? "poison" : "magic");
}

/** The sound of a plain attack: bows twang, hammers thud. A weapon whose name says
 *  nothing ("Harvest Moon") sounds like others of its type, if the project is given. */
export function weaponSound(weapon: any, critical?: boolean, project?: any): string {
  if (critical) return "crit";
  const types = (project && project.system && project.system.types && project.system.types.weaponTypes) || [];
  const type = weapon && types.find((t: any) => t && t.id === weapon.wtypeId);
  return match(WEAPONS, String((weapon && weapon.name) || "").toLowerCase()) || match(WEAPONS, String((type && type.name) || "").toLowerCase()) || "hit";
}

/** What the weather sounds like: rain patters, a storm thunders, snow brings wind. */
export function weatherLayer(kind: unknown, power?: number): AmbienceLayer | null {
  const found = ({ rain: ["builtin:rain", 0.85], storm: ["builtin:storm", 1], snow: ["builtin:wind", 0.45] } as Record<string, [string, number]>)[String(kind)];
  if (!found) return null;
  const strength = 0.6 + 0.4 * Math.max(0, Math.min(1, (power == null ? 5 : Number(power) || 0) / 9));
  return { key: found[0], vol: Math.round(found[1] * strength * 100) / 100 };
}

/** Names of sounds, jingles and themes the project's data plays. The player renders these
 *  ahead of time; a name that is no sound is ignored there, so this can be generous. */
export function soundsUsedBy(project: any): string[] {
  const found = new Set<string>();
  const add = (v: unknown) => { if (typeof v === "string" && v && !v.startsWith("asset:")) found.add(v); };
  const sys = (project && project.system) || {};
  for (const v of Object.values(sys.sounds || {})) add(v);
  for (const v of Object.values(sys.music || {})) add(v);
  add(sys.textSound && sys.textSound.se);
  const walk = (node: any): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { if (typeof node[0] !== "number") node.forEach(walk); return; }
    if (node.t === "se" || node.k === "se") add(node.name);
    if (node.t === "me" || node.t === "jingle") add(node.key);
    if (node.t === "battleMusic") add(node.theme);
    if (node.type === "sound") add(node.se);
    if (node.voice !== "off") add(node.voice);
    for (const key of Object.keys(node)) if (node[key] && typeof node[key] === "object") walk(node[key]);
  };
  for (const part of ["maps", "commonEvents", "troops", "animations"]) walk(project && project[part]);
  const start = ((project && project.maps) || []).find((m: any) => m && m.id === sys.startMapId);
  if (start) { add(start.music); for (const l of start.ambience || []) add(l && l.key); }
  for (const s of (project && project.skills) || []) if (s && !s.animationId) { found.add(skillSound(s)); if (s.type !== "phys") found.add("magic"); }
  for (const w of (project && project.weapons) || []) if (w && !w.animationId) found.add(weaponSound(w, false, project));
  return [...found];
}
