/* RPGAtlas — src/shared/schema.ts
   Typed project-document schema (Phase 1 Stage D). This file is the contract
   every later phase builds against: the full types are derived from js/data.js
   defaults + Atlas_Quest.json ground truth, with lightweight hand-rolled
   runtime guards used at project load/import boundaries only.

   Design notes:
   - The types describe the document as today's engine and editor actually read
     and write it. Where a field is optional in practice (author-set only, or
     backfilled by RA.migrateProject), it is optional here.
   - Fields the code reads with `|| default` or `== null` fallbacks are still
     typed as present-or-optional to match reality, never widened to `any`
     unless the underlying data genuinely has no fixed shape (tileProps maps,
     free-form asset blobs, plugin params).
   - The AnyCommand union enumerates every event command: the CMD_DEFS in
     src/editor/event-editor/command-defs.ts, which are exactly the types
     registered in src/engine/interpreter/commands/*.ts (43 as of Project
     Compass M2·A, which added the presentation family: pictures, tint, timer,
     scroll, balloons, scrolling text; M2·C added the actor-data family,
     M3·B the TP pair changeTp/changeEnemyTp, and M4·A the map-feature five:
     setVehiclePos/vehicle/vehicleImage/battleback/parallax) — plus `mzTodo`, the
     MZ/MV-importer placeholder (Project Compass M1·C): editor-rendered,
     preserved for re-import, and deliberately WITHOUT an interpreter handler
     so the engine silently skips it.
   - Guards WARN + pass through on unknown shapes; they never reject a project
     today's code accepts (behavior-frozen). See isProjectLike / assertProject.

   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

// ============================================================================
// Primitives / shared shapes
// ============================================================================

/** Grid/facing direction: 0=down, 1=left, 2=right, 3=up,
 *  4=down-left, 5=down-right, 6=up-left, 7=up-right. Four-row character
 *  sheets render diagonal facings with their matching left/right row. */
import type { PartChoice, PartRules } from "./gear-parts.js";
import type { CustomAnswers, CustomValue } from "./custom-values.js";
export type Dir = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Item bucket kind used across inventory, shop goods, change-items, etc. */
export type ItemKind = "item" | "weapon" | "armor";

/** The eight battle parameters keyed on class base/growth and equip params.
 *  `luk` (post-1.1) nudges state/debuff chances in battle (MZ luk semantics);
 *  unlike the others it floors at 0, so untouched projects read 0 = neutral. */
export interface Params {
  mhp?: number;
  mmp?: number;
  atk?: number;
  def?: number;
  mat?: number;
  mdf?: number;
  agi?: number;
  luk?: number;
}

/** A class trait row (Database ▸ Classes). `key` is a string even when it
 *  logically references a numeric id (state id / equip id) — the migration
 *  stores it as `String(t.key)`. */
export interface Trait {
  type: "param" | "element" | "state" | "skill" | "equip" | "special";
  key: string;
  value: number;
  /** Heroes and classes only: the level it starts at. Absent = from the beginning. */
  level?: number;
}

// ============================================================================
// System / meta
// ============================================================================

export interface ProjectMeta {
  /** "rpgatlas" (current) or "driftwood" (pre-rebrand, adopted on migrate). */
  engine: "rpgatlas" | "driftwood";
  /** Legacy content version stamp (RA._migrateV0toV1 sets it to 3). */
  version?: number;
  /** True once the engine's bundled plugins have been seeded (one-time). */
  builtinsSeeded?: boolean;
  /** True once our old plugins were taken out of this project, because the engine does
   *  their work itself (AtlasBuiltins.convert, js/plugins.js). */
  builtinsInEngine?: boolean;
  /** Integer schema version; missing == 0. Stamped to RA.FORMAT_VERSION. */
  formatVersion?: number;
}

/** Tiled-style user properties (Phase 8). Type is carried by the JS value. */
export type TypedProps = Record<string, string | number | boolean>;

/** A named type-list entry with a stable string key (elements, skillTypes). */
export interface KeyedType {
  key: string;
  name: string;
}
/** A named type-list entry with a numeric id (weapon/armor/equip types). */
export interface IdType {
  id: number;
  name: string;
}

/** A place on the body: one entry of Equipment Types is one slot (or `count`
 *  of them) in the Equip menu. See shared/equip-slots.ts. */
export interface EquipType extends IdType {
  /** What goes there. Absent: type 1 holds weapons, every other type armor. */
  holds?: "weapon" | "armor";
  /** How many can be worn at once, 1 to 4. Absent = 1. */
  count?: number;
}
/** What an actor or class cannot wear. Absent = nothing is ruled out. */
export interface GearLimits { slots?: number[]; weaponTypes?: number[]; armorTypes?: number[] }

export interface SystemTypes {
  elements: KeyedType[];
  skillTypes: KeyedType[];
  weaponTypes: IdType[];
  armorTypes: IdType[];
  equipTypes: EquipType[];
  /** Organisational planning lists (currencies / enemy families / loot tiers).
   *  Optional because importers and older saves may omit them —
   *  RA.migrateProject backfills the defaults at every load boundary. */
  currencyTypes?: IdType[];
  enemyCategories?: IdType[];
  /** `color` tints the names of such items; "" = none, absent = the usual one (shared/rarity.ts). */
  itemRarities?: (IdType & { color?: string })[];
}

/** Per-action binding arrays (KeyboardEvent.code / PAD_BUTTONS names). */
export interface InputBindings {
  keyboard: Record<string, string[]>;
  gamepad: Record<string, string[]>;
  stickDeadzone?: number;
}

/** Live value sources exposed by the visual HUD designer. */
export type HudBindingKind =
  | "none"
  | "variable"
  | "switch"
  | "gold"
  | "actorHp"
  | "actorMp"
  | "actorTp"
  | "actorLevel"
  | "steps"
  | "mapName";

export interface HudMenuItem {
  label: string;
  action: "menu" | "commonEvent";
  commonEventId?: number;
}

/** A screen-relative HUD rectangle. x/y/w/h are percentages of the game area. */
export interface HudWidget {
  id: string;
  type: "minimap" | "quests" | "text" | "gauge" | "menu";
  x: number;
  y: number;
  w: number;
  h: number;
  visible: boolean;
  label?: string;
  text?: string;
  binding?: HudBindingKind;
  bindingId?: number;
  max?: number;
  color?: string;
  questLimit?: number;
  menuItems?: HudMenuItem[];
}

export interface HudTheme {
  preset: "atlas" | "parchment" | "neon" | "custom" | string;
  panel: string;
  border: string;
  text: string;
  accent: string;
  muted: string;
}

export interface MessageWindowLayout {
  enabled: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  padding: number;
  textAlign: "left" | "center" | "right" | string;
}

export interface HudDesign {
  enabled: boolean;
  widgets: HudWidget[];
  messageWindow: MessageWindowLayout;
  theme: HudTheme;
}

/** Database ▸ System tab: presentation, party start, audio, input.
 *
 *  Fields below the party block are all backfilled by RA._migrateV0toV1 and
 *  set by DataDefaults.newProject, so they are present on ANY loaded project
 *  document (migration runs before the schema guard / any read). They are
 *  typed as required to match how the editor's System tab and the engine's
 *  applyScreenSettings actually consume them; a raw pre-migration blob is not
 *  a valid `SystemData` until migrateProject has run. */
export interface SystemData {
  title: string;
  /** The language of the built-in words of the finished game: menus, battles,
   *  shops (src/words/). Absent = English. */
  language?: string;
  startMapId: number;
  startX: number;
  startY: number;
  startDir: Dir;
  party: number[];
  startGold: number;
  currency: string;
  /** Parallel arrays: switch/variable display names (index = id - 1). */
  switches: string[];
  variables: string[];
  startTransparent: boolean;
  battleView: "side" | string;
  screenWidth: number;
  screenHeight: number;
  uiWidth: number;
  uiHeight: number;
  /** How the game fills a window bigger than itself (shared/screen-fit.ts). */
  screenFit?: "fit" | "wide" | "whole" | "limit";
  /** Biggest size when screenFit is "limit". */
  screenScale: number;
  /** Action Combat: fights right on the map. */
  abs?: AbsSettings;
  /** How flat pictures are shown on 3D maps (shared/billboard.ts), for everyone
   *  without a choice of their own. Absent = they stand in the world. `player`
   *  (with friends and other players online) falls back to `characters`. */
  billboard?: { props?: Billboard; characters?: Billboard; player?: Billboard };
  /** Players start in full screen, from their first key press or click. */
  startFullscreen?: boolean;
  fontText: string;
  fontMenu: string;
  fontSize: number;
  windowOpacity: number;
  windowColor: string;
  /** Colors of HP, MP, TP and EXP, words and bars; a missing one is the
   *  built-in color (shared/ui-colors.ts). */
  uiColors?: Partial<Record<"hpText" | "hpBar" | "mpText" | "mpBar" | "tpText" | "tpBar" | "expText" | "expBar", string>>;
  /** The picture on every bar: a BAR_STYLES key (shared/bar-art.ts), or the
   *  author's own picture instead. */
  barStyle?: string;
  barPicture?: string;
  /** logical system-sound key -> procedural SE name. */
  sounds: Record<string, string>;
  /** logical music slot (title/battle/…) -> theme name. */
  music: Record<string, string>;
  /** false = rain, storms and snow are silent; absent = they are heard on maps
   *  with no background sound of their own. */
  weatherSound?: boolean;
  /** Switched off in this game, because it was off when these were plugins. */
  builtinsOff?: BuiltinFeature[];
  /** The sound letters make while a message is typed. Absent = none. Percent. */
  textSound?: { se?: string; pitch?: number; vary?: number; vol?: number };
  /** Real minutes in one full day of the game's clock; 0/absent = the clock
   *  stands still (src/shared/day-clock.ts). */
  dayLength?: number;
  /** The hour a new game starts at, 0–23; absent = noon. */
  startHour?: number;
  types: SystemTypes;
  input: InputBindings;
  /** Allow simultaneous horizontal + vertical input to take one diagonal
   *  grid step. Off by default so existing projects keep four-way movement. */
  eightDirectionMovement?: boolean;
  // ---- Phase 5 (all backfilled by the v2 migration) ----
  /** Battle scheduling mode. "turn" = the classic Phase 1 round loop. */
  battleSystem?: "turn" | "atb" | "ctb";
  /** ATB flavor (reserved; v1 always waits during command input). */
  atbWait?: boolean;
  /** Party followers trail the player on the map (Stage C). */
  followers?: boolean;
  /** Corner minimap in play (Stage D). */
  minimap?: boolean;
  /** Visual UI/HUD Designer layout. Additive; absent projects use the classic
   *  corner minimap + three-quest arrangement until opened in the editor. */
  hudDesign?: HudDesign;
  /** Vehicle definitions (Stage C); an absent entry = vehicle unused. */
  vehicles?: {
    boat?: VehicleDef;
    ship?: VehicleDef;
    airship?: VehicleDef;
  };
  /** Show the TP gauge in battle (Project Compass M3·B, MZ optDisplayTp).
   *  Also one of the two switches that activate the TP mechanics — the other
   *  is any skill carrying tpCost/gainTp. Absent = classic no-TP battles. */
  displayTp?: boolean;
  /** RPG Maker battle pacing (Project Compass M3·C): preemptive/surprise
   *  rolls on random encounters and the MZ escape ratio (0.5 × party AGI /
   *  troop AGI, +0.1 per failed try). The importer always sets it; absent =
   *  the classic Atlas flow, byte-identical draws. */
  mzBattleFlow?: boolean;
  /** Damage-floor lethality (Project Compass M4·A, MZ optFloorDeath): true =
   *  step damage can kill; absent/false = HP floors at 1. */
  optFloorDeath?: boolean;
  /** Map slip-damage lethality (M4·A, MZ optSlipDeath): true = the 20-step
   *  regen tick can kill; absent/false = HP floors at 1. The tick itself runs
   *  only under mzBattleFlow. */
  optSlipDeath?: boolean;
  /** Default battle background (M4·A, MZ System battleback1/2Name): asset
   *  keys or built-in "atlas:scene/…" names; a map's own `battleback` wins.
   *  Absent = the scene matching the ground under the party ("atlas:none"
   *  keeps the see-through backdrop). */
  battleback?: { back1?: string; back2?: string };
  /** Title screen picture: an asset key, a built-in "atlas:scene/…" or a URL.
   *  Absent = the built-in sunrise valley. */
  titlePicture?: string;
  /** The screen effects between the map and a battle
   *  (shared/battle-transitions.ts). Whatever is absent takes its default. */
  battleTransition?: { start?: string; end?: string; speed?: "fast" | "normal" | "slow"; sound?: boolean };
  /** false = victories are told line by line; absent = the victory screen. */
  victoryScreen?: boolean;
  /** When enemies show a health bar: absent = always, "hurt" = once they lost
   *  some (and while aimed at), "never" = not at all, not even as a number. */
  enemyHp?: "always" | "hurt" | "never";
  /** false = nothing calls out a hit that an enemy is weak against or resists. */
  hitWords?: boolean;
  // ---- post-1.1 (MZ System options that finally have an Atlas home) ----
  /** Autosave (MZ optAutosave): the game writes the dedicated Autosave slot
   *  after map transfers and won random battles. Absent/false = off. */
  autosave?: boolean;
  /** Pause-menu command visibility (MZ System menuCommands). Absent = every
   *  command shows; a key set to false hides that entry. Journal/Options/
   *  Load/To Title always show. */
  menuCommands?: {
    item?: boolean;
    skill?: boolean;
    equip?: boolean;
    status?: boolean;
    formation?: boolean;
    save?: boolean;
  };
  /** Item-menu categories (MZ System itemCategories). Absent = the classic
   *  single item list; present = the item menu opens with category tabs for
   *  the categories set true (key items need `Item.keyItem`). */
  itemCategories?: {
    item?: boolean;
    weapon?: boolean;
    armor?: boolean;
    keyItem?: boolean;
  };
  /** Online multiplayer (Project Beacon MP7·A, backfilled by
   *  RA.normalizeMultiplayer at every load boundary). Inert at its default —
   *  `enabled:false` keeps the game byte-identical (no "Play Together" entry).
   *  `relayUrl:""` ⇒ the built-in Driftwood relay. `chatMode` follows D4
   *  (emotes + presets always on; free text off by default). `spawns` maps a
   *  mapId to where joining players appear (absent ⇒ the project start). */
  multiplayer?: MultiplayerConfig;
}

/** Per-map spawn placement for joining players (Beacon MP7·A). */
export interface MultiplayerSpawn {
  x: number;
  y: number;
  dir: Dir;
}

/** A project's online-multiplayer settings (Beacon MP7·A). */
export interface MultiplayerConfig {
  enabled: boolean;
  /** Room capacity for a friend room (2–16). */
  maxPlayers: number;
  /** Relay server override; "" = the built-in Driftwood relay. */
  relayUrl: string;
  /** Communication mode (D4): "off" = emotes+presets only, "presets" = same
   *  (reserved for future preset-only nuance), "text" = filtered free text. */
  chatMode: "off" | "presets" | "text";
  /** Author-written preset phrases (the always-on preset layer, D4). */
  presets: string[];
  /** mapId -> spawn point for joining players on that map. */
  spawns: Record<number, MultiplayerSpawn>;
}

/** One vehicle's charset + starting placement (Phase 5 Stage C). */
export interface VehicleDef {
  charset: string;
  mapId: number;
  x: number;
  y: number;
  music?: string;
}

// ============================================================================
// Database entities
// ============================================================================

export interface Actor {
  id: number;
  name: string;
  custom?: CustomAnswers;
  classId: number;
  level?: number;
  charset?: string;
  weaponId?: number;
  armorId?: number;
  icon?: number;
  /** Starting battle row (Phase 5). Absent = "front". */
  row?: "front" | "back";
  /** Starting gear in every other slot, by slot key ("slot:2", "slot:5:2"). */
  equips?: Record<string, number>;
  /** The hero's own traits. They stay when the hero changes class. */
  traits?: Trait[];
  cannotWear?: GearLimits;
  /** Shown under the name in the Status menu. */
  nickname?: string;
  /** A few lines about the hero for the Status menu. */
  profile?: string;
  /** The highest level they can reach. Absent = no limit of their own. */
  maxLevel?: number;
  /** Second weapon (post-1.1 two-weapon fighting). Only read when the hero or
   *  their class carries the `special`/`dualWield` trait; absent = classic. */
  weapon2Id?: number;
}

export interface Learning {
  level: number;
  skillId: number;
}

export interface ClassDef {
  id: number;
  name: string;
  custom?: CustomAnswers;
  icon?: number;
  base: Params;
  growth: Params;
  traits: Trait[];
  cannotWear?: GearLimits;
  learnings?: Learning[];
}

export type SkillScope = "enemy" | "enemies" | "ally" | "allies" | "self" | string;

export interface Skill {
  id: number;
  name: string;
  custom?: CustomAnswers;
  icon?: number;
  type: string; // skillType key: "phys" | "magic" | "heal" | custom
  power?: number;
  mp?: number;
  /** One line shown to the player while choosing the skill in battle. */
  desc?: string;
  scope?: SkillScope;
  color?: string;
  element?: string;
  stateId?: number;
  stateChance?: number;
  /** What happens to states: "add" (default) or "remove" the one in `stateId`,
   *  "cure" every bad one, or "dispel" every good one. */
  stateOp?: "add" | "remove" | "cure" | "dispel" | string;
  /** Battle animation played on use (Phase 5). Absent = the legacy
   *  painted effect its element or name asks for (battle-effects.ts). */
  animationId?: number;
  /** Action Combat: seconds until it can be used again on the map. Absent = by its MP. */
  mapCooldown?: number;
  /** Number of damage applications per use (Phase 5). Absent = 1. */
  hits?: number;
  /** Common event run after the skill resolves in battle (Phase 5) — the
   *  action-sequence escape hatch, graph-authorable. Absent/0 = none. */
  commonEventId?: number;
  /** Revive: a heal-type skill that can target fallen (0 HP) allies and
   *  brings them back to life (HP restored by the usual heal formula). Absent
   *  = false — ordinary heals never touch the fallen. */
  revive?: boolean;
  /** RPG Maker MZ/MV damage formula string (Project Compass, decision D1).
   *  Stored verbatim at import since M1·A; since M3·A the sandboxed evaluator
   *  (src/shared/formula.ts) runs it in battle — a compilable formula replaces
   *  the structured `power` curve; a rejected one falls back to it. Absent on
   *  Atlas-native skills unless authored in the editor's Advanced damage box. */
  formula?: string;
  /** MZ damage variance % (0–100), applied by the M3·A formula pipeline.
   *  Absent = 0 (the formula hits for exactly its value). */
  variance?: number;
  /** MZ "can critical" flag — a formula hit may crit (×3, MZ order) against
   *  the attacker's critChance trait sum. Absent = formula hits never crit. */
  critical?: boolean;
  /** MZ damage-type variants (M3·A): "mp" damages/heals MP instead of HP,
   *  "hpDrain"/"mpDrain" give the dealt amount to the attacker. Absent = HP. */
  dmgType?: "mp" | "hpDrain" | "mpDrain";
  /** Heals also restore this % of the target's max HP (MZ Recover-HP effect
   *  value1, M3·A). Absent = 0. */
  powerPct?: number;
  // ---- Project Compass M3·B (all optional — absent = classic behavior) ----
  /** Imported MZ skill-type key, kept when `type` was rewritten to "heal" so
   *  add/seal-type traits can still gate the skill (a sealed "Magic" must
   *  silence magic heals too). Gating reads `stype || type`. */
  stype?: string;
  /** TP cost (MZ). Only enforced while the project's TP system is active
   *  (see battle-logic tpActive) — never gates Atlas-native projects. */
  tpCost?: number;
  /** TP granted to the user on use (MZ effect 13 / tpGain). */
  gainTp?: number;
  /** MZ effect 21 dataId 0 ("normal attack"): landing hits also roll the
   *  attacker's on-attack state traits (`state`/`attack:<id>`). */
  attackStates?: boolean;
  /** MZ damage elementId −1: the hit uses the attacker's attack-element
   *  traits (MZ elementsMaxRate) instead of a fixed element. */
  attackElement?: boolean;
  /** Buff/debuff effects (MZ 31–34): each stat's buff level is −2…+2, ±25%
   *  per level, ticking down at round end and cleared after battle. */
  buffs?: BuffEffect[];
  /** Permanent stat growth on the target (MZ effect 42) — rides the same
   *  per-actor `paramPlus` bonus as the Change Parameters command. */
  grow?: GrowEffect[];
  /** Skills the target permanently learns (MZ effect 43). */
  learn?: number[];
  // ---- Project Compass M3·C ----
  /** MZ effect 41 (escape): a party member's use flees the whole battle; an
   *  enemy's use makes that one enemy flee (no rewards from it). */
  escapeBattle?: boolean;
}

/** One buff/debuff effect row (MZ effect codes 31–34, M3·B). */
export interface BuffEffect {
  /** Battle param key ("atk", "def", …). */
  stat: string;
  op: "buff" | "debuff" | "removeBuff" | "removeDebuff";
  /** Duration in rounds (add ops; MZ value1). */
  turns?: number;
}

/** One permanent-growth effect row (MZ effect 42, M3·B). */
export interface GrowEffect {
  stat: string;
  amount: number;
}

export interface StateDef {
  id: number;
  name: string;
  custom?: CustomAnswers;
  icon?: number;
  color?: string;
  /** Who decides what the fighter does: "act" = can't act at all; "foe", "any",
   *  "ally" = attacks by itself (the other side, anyone, its own side). */
  restrict?: "none" | "act" | "foe" | "any" | "ally" | string;
  hpTurn?: number;
  minTurns?: number;
  maxTurns?: number;
  removeAtEnd?: boolean;
  // ---- Project Compass M3·B (all optional) ----
  /** Walk-off removal (MZ stepsToRemove/removeByWalking): the state falls off
   *  after this many map steps. Absent/0 = walking never cures it. */
  stepsToRemove?: number;
  /** Chance % (0–100) the state is shed when the battler takes HP damage
   *  (MZ removeByDamage + chanceByDamage). Absent = damage never cures it. */
  removeByDamage?: number;
  /** Shed when a restricting ("can't act") state lands on the battler. */
  removeByRestriction?: boolean;
  /** How the battler looks while the state is on them (STATE_LOOKS in
   *  state-rules.ts): "float" lifts them off the ground, "stone" turns them grey...
   *  Absent = they stand and breathe as usual. Looks only. */
  motion?: string;
  /** Trait rows active while the state is on the battler (MZ state traits —
   *  how Silence/Blind work). Joined with the class/enemy traits. */
  traits?: Trait[];
  // ---- the state library (all optional; the rules are in state-rules.ts) ----
  /** Heading in the editor's lists (STATE_GROUPS). Organisational only. */
  group?: string;
  /** Good to have? Decides what "cure every bad state" and "remove every good
   *  state" take. Absent = judged by what the state does (isGoodState). */
  good?: boolean;
  /** One line for the player, shown in the Status menu. */
  desc?: string;
  /** How often `restrict` takes hold, in % of turns. Absent = always. */
  restrictChance?: number;
  /** Element of the damage each turn, so resistances count. Absent = poison for
   *  state 1, else magic (for party members only, as ever). */
  element?: string;
  /** Damage of these elements ends the state (fire melts Frozen). */
  endedBy?: string[];
  /** States that go away when this one lands (Haste ends Slow). */
  replaces?: number[];
  /** Turns don't count down: it lasts until cured or removed some other way. */
  forever?: boolean;
  /** "Cure every bad state" and "remove every good state" leave it alone. */
  stays?: boolean;
  /** Chance % each turn that every friend catches it too. */
  spread?: number;
  /** Soaks up damage worth this % of max HP, then breaks. */
  absorb?: number;
  /** A blow that would end the fighter leaves them this % of max HP, once. */
  lastStand?: number;
  /** HP change in % of max HP when the time runs out; -100 or less = they fall. */
  endHp?: number;
  /** State they get when this one's time runs out (Frozen after Chilled). */
  becomes?: number;
  /** Painted effect shown when it lands (a key of EFFECTS, battle-effects.ts). */
  effect?: string;
  /** Show the turns left on its icon. */
  showTurns?: boolean;
  /** Own lines when it lands, when it decides a turn, and when it ends; "{name}"
   *  stands for the fighter. Absent = the standard lines (stateLine). */
  msgAdd?: string;
  msgHeld?: string;
  msgEnd?: string;
}

export interface Item {
  id: number;
  name: string;
  /** Never gets a prefix or suffix. */
  noParts?: boolean;
  /** Answers to the author's Custom Values, by their number. */
  custom?: CustomAnswers;
  icon?: number;
  price?: number;
  hp?: number;
  mp?: number;
  desc?: string;
  /** Revive: an item that can only be used on a fallen (0 HP) ally, bringing
   *  them back to life with `hp` HP restored. Absent = false — ordinary
   *  restoratives never revive. */
  revive?: boolean;
  /** Key item (post-1.1, MZ itypeId 2): a story item. Shown under the "Key
   *  Items" tab when `system.itemCategories` is on; otherwise cosmetic. */
  keyItem?: boolean;
  /** RPG Maker MZ/MV damage formula string (decision D1) — see
   *  `Skill.formula`. Since M3·A a compilable heal-type formula adds to the
   *  item's recovery (evaluated with a = b = target). */
  formula?: string;
  /** MZ damage variance % applied to the item's formula part (M3·A). */
  variance?: number;
  /** Also restores this % of the target's max HP / max MP (MZ Recover effect
   *  value1, M3·A). Absent = 0. */
  hpPct?: number;
  mpPct?: number;
  // ---- Project Compass M3·B (all optional) ----
  /** State add/remove on use (MZ item effects 21/22) — cures at last. Same
   *  vocabulary as the Skill fields. */
  stateId?: number;
  stateChance?: number;
  stateOp?: "add" | "remove" | "cure" | "dispel" | string;
  /** TP granted to the user (MZ effect 13). */
  gainTp?: number;
  /** Buff/debuff effects (MZ 31–34). */
  buffs?: BuffEffect[];
  /** Permanent stat growth (MZ effect 42). */
  grow?: GrowEffect[];
  /** Skills the target learns (MZ effect 43). */
  learn?: number[];
  /** MZ effect 41 (escape, M3·C) — using it in battle flees the fight. */
  escapeBattle?: boolean;
  /** Item rarity tag (system.types.itemRarities id). It colors the
   *  name in menus (shared/rarity.ts). Absent/0 = no rarity. */
  rarityId?: number;
}

/** Gear that uses a skill by itself now and then (src/shared/unleash.ts). */
export interface Unleash {
  skillId: number;
  /** 0-100. */
  chance: number;
  /** Weapons: "" in place of an attack, "after" one, or on a "defeat". Armor: "" when hit
   *  by anything, "phys", "magic", "guard" (hit while guarding), "dodge" or "fall". */
  when?: string;
  /** Armor: only for a hit of this element. */
  element?: string;
  /** "" as the skill says, "self" (the wearer) or "all" (everybody on that side). */
  aim?: string;
  /** How much of the gear's own strength counts, in percent. Absent = 100. */
  gear?: number;
  /** Damage and healing in percent. Absent = 100. */
  power?: number;
  /** Only while the wearer has this much HP or less, in percent. 0 = always. */
  lowHp?: number;
  /** At most this often in one battle. 0 = no limit. */
  times?: number;
  /** Said instead of the usual line. {name}, {gear} and {skill} are filled in. */
  say?: string;
}

export interface Weapon {
  id: number;
  name: string;
  /** Never gets a prefix or suffix. */
  noParts?: boolean;
  /** Answers to the author's Custom Values, by their number. */
  custom?: CustomAnswers;
  icon?: number;
  price?: number;
  wtypeId?: number;
  /** The equipment type it is worn as. Absent = the first weapon slot. */
  etypeId?: number;
  params?: Params;
  /** What wearing it does besides its stats. */
  traits?: Trait[];
  /** Skills it unleashes in battle. */
  unleash?: Unleash[];
  /** A sentence about it, for the shop and the menus. */
  desc?: string;
  /** Battle animation played on normal attacks (Phase 5). Absent = legacy FX. */
  animationId?: number;
  /** Item rarity tag (system.types.itemRarities id). It colors the name in menus. */
  rarityId?: number;
  /** How it fights on the map (shared/weapon-moves.ts). Absent = like its type. */
  mapStyle?: string;
  /** Which way its icon points (shared/weapon-aim.ts). Absent = worked out from the icon. */
  mapAim?: string;
}

export interface Armor {
  id: number;
  name: string;
  /** Never gets a prefix or suffix. */
  noParts?: boolean;
  /** Answers to the author's Custom Values, by their number. */
  custom?: CustomAnswers;
  icon?: number;
  price?: number;
  atypeId?: number;
  etypeId?: number;
  params?: Params;
  /** What wearing it does besides its stats. */
  traits?: Trait[];
  /** Skills it unleashes in battle. */
  unleash?: Unleash[];
  /** A sentence about it, for the shop and the menus. */
  desc?: string;
  /** Item rarity tag (system.types.itemRarities id). It colors the name in menus. */
  rarityId?: number;
}

/** Condition gating one enemy action row (Phase 5; the M3·C kinds are the MZ
 *  refinements — MP, party level, switch). Absent = always valid —
 *  pre-Phase-5 action lists pick identically. */
export interface EnemyActionCond {
  kind:
    | "always" | "turn" | "hpBelow" | "hpAbove" | "random" | "stateSelf"
    | "mpBelow" | "partyLevel" | "switch"
    | "friendHurt" | "heroHurt" | "alone" | "notAlone" | string;
  /** turn: fires on turn a + b·x (b=0: exactly turn a).
   *  partyLevel: valid while the highest party level ≥ a (M3·C). */
  a?: number;
  b?: number;
  /** hpBelow/hpAbove/random/mpBelow: percentage 0–100. */
  pct?: number;
  /** stateSelf: the state that must be on this enemy. */
  stateId?: number;
  /** switch: the game switch that must be ON (M3·C). */
  switchId?: number;
}

export interface EnemyAction {
  skillId: number;
  weight: number;
  cond?: EnemyActionCond;
  /** Something other than a skill or a plain attack; "call" brings `enemyId` in. */
  act?: "guard" | "wait" | "flee" | "call";
  enemyId?: number;
  /** At most this often in one battle. Absent/0 = as often as it likes. */
  times?: number;
  /** Whom it picks: the hero with the least HP, the most HP, the most Magic, or one
   *  without the skill's state. Absent = by chance. */
  aim?: "weak" | "strong" | "magic" | "fresh";
  /** Spends a turn getting ready, so players can see it coming. */
  ready?: boolean | number;
  /** Said first; {name} is the enemy's name. */
  say?: string;
}

/** One victory-loot row (MZ dropItems, Project Compass M3·C): a 1-in-
 *  `denominator` chance the defeated enemy leaves this item behind. */
export interface EnemyDrop {
  kind: "item" | "weapon" | "armor" | string;
  id: number;
  denominator: number;
  /** Its prefix and suffix (gear-parts.ts). Absent = the usual chance. */
  parts?: PartChoice;
}

/** One per-victory currency reward row (multi-currency wallet): the defeated
 *  enemy pays `amount` of Currency Types id `currencyId`, always (no roll).
 *  Id 1 pays classic gold on top of the enemy's `gold` field. */
export interface CurrencyReward {
  currencyId: number;
  amount: number;
}

export interface Enemy {
  id: number;
  name: string;
  custom?: CustomAnswers;
  sprite?: string;
  color?: string;
  stats: Params;
  exp?: number;
  gold?: number;
  actions?: EnemyAction[];
  /** Trait rows (Project Compass M3·B) — enemies are their own effective
   *  battler (D6), so element/state rates and combat specials live here.
   *  Absent = the exact pre-M3·B neutral behavior. */
  traits?: Trait[];
  /** Victory loot (M3·C). Absent/empty = no drop rolls at all. */
  drops?: EnemyDrop[];
  /** Enemy category tag (system.types.enemyCategories id). Organisational
   *  only — nothing in the engine reads it. Absent/0 = no category. */
  categoryId?: number;
  /** Per-victory wallet payouts on top of `gold`. The Gold Double party
   *  ability doubles only the classic `gold` field, never these rows.
   *  Absent/empty = the exact pre-wallet rewards. */
  currencyRewards?: CurrencyReward[];
  /** A boss: a wide health bar at the top, a first line with its name, and a
   *  bigger end. Changes nothing about how strong it is. */
  boss?: boolean;
  /** What it is like as an enemy on the map. Absent = guessed (shared/map-foe.ts). */
  map?: FoeSettings;
}

/** A troop battle-event page condition (Phase 5). An empty cond never fires. */
export interface TroopPageCond {
  /** Fires on turn a + b·x (b=0: exactly turn a). */
  turn?: { a: number; b: number };
  /** Troop-slot `index`'s HP fell to `pct`% or below. */
  enemyHpBelow?: { index: number; pct: number };
  /** Actor `actorId`'s HP fell to `pct`% or below. */
  actorHpBelow?: { actorId: number; pct: number };
  switchId?: number;
  /** MZ "Turn End" (M3·C): fires only on the end-of-round boundary check. */
  turnEnd?: boolean;
}

/** A troop battle-event page (Phase 5): commands run mid-battle through the
 *  ordinary interpreter while the loop pauses. span gates re-firing. */
export interface TroopPage {
  cond: TroopPageCond;
  span: "battle" | "turn" | "moment";
  commands: AnyCommand[];
}

export interface Troop {
  id: number;
  name: string;
  /** enemy ids composing the troop. */
  enemies: number[];
  /** Battle-event pages (Phase 5). Backfilled to [] by the v2 migration. */
  pages?: TroopPage[];
  /** 0-based member slots hidden at battle start (MZ `hidden`, M3·C) —
   *  revealed by the Enemy Appear command. Absent = everyone starts visible. */
  hiddenSlots?: number[];
  /** Its own screen effect when the battle starts; absent = the System tab's. */
  transition?: string;
  /** Its own battle song; absent = the System tab's battle theme. */
  music?: string;
}

// ============================================================================
// Battle animations (Phase 5 Stage A)
// ============================================================================

/** One timed effect on a battle animation's timeline. `at` is in engine ticks
 *  (1/60 s). Effect durations follow the unit conventions of what they drive:
 *  particle/flash/projectile/flipbook durations are in MILLISECONDS (the
 *  battle-fx Web-Animations convention), shake power/speed/duration match the
 *  `shake` event command (1–9 / 1–9 / frames). */
export interface AnimItem {
  /** Start tick (60/s) on the timeline. */
  at: number;
  type: "particles" | "flash" | "shake" | "sound" | "projectile" | "flipbook" | "effect";
  /** particles/flash/projectile anchor override; absent = the animation's. */
  anchor?: "target" | "source" | "screen";
  // -- particles --
  /** battle-fx palette key (hit/crit/fire/ice/thunder/heal/poison/status/
   *  death/item/dust); empty + `color` = single-color burst. */
  kind?: string;
  color?: string;
  count?: number;
  radius?: number;
  size?: number;
  /** milliseconds (particles/flash/projectile/flipbook). */
  duration?: number;
  /** Emitter pattern. Default "burst" (the classic battle-fx radial). */
  shape?: "burst" | "ring" | "rain" | "spiral";
  // -- effect --
  /** A painted effect: a key of EFFECTS in battle-effects.ts ("fire", "slash"…).
   *  Uses `color`, `scale` and `duration` (absent = its own length). */
  effect?: string;
  /** What a "bolt" effect is made of: "fire", "ice", "arrow", "dark", "magic"… or,
   *  for "pictures", which one: a key of ART in effect-art.ts, or "icon:12". */
  of?: string;
  /** "pictures" only: how they move (MOTIONS in effects-aid.ts); `count` = how many. */
  motion?: string;
  // -- flash --
  opacity?: number; // 0..1
  // -- shake (same units as the `shake` command) --
  power?: number;
  speed?: number;
  // -- sound --
  se?: string;
  // -- projectile --
  /** Glow trail (default true). */
  trail?: boolean;
  // -- flipbook --
  /** "icons" (built-in icon strip), an "asset:characters/…" library sheet
   *  (Phase 6 importers), or an image URL/data URL sheet. */
  sheet?: string;
  cols?: number;
  rows?: number;
  from?: number;
  to?: number;
  fps?: number;
  scale?: number;
  /** Display-only record of the importer frame tag that filled from/to/fps
   *  (Phase 6); the runtime reads only the numeric range. */
  tag?: string;
}

/** A keyframed battle animation (Database ▸ Animations). Played over the
 *  battle window by skills/weapons (`animationId`) and on the map by the
 *  `playAnim` event command. */
export interface BattleAnimation {
  id: number;
  name: string;
  /** Default anchor for items without their own `anchor`. */
  target: "target" | "source" | "screen";
  /** Heading it is listed under ("Fire", "Ailments"…); free text, absent = none. */
  group?: string;
  items: AnimItem[];
}

// ============================================================================
// Quests (Database ▸ Quests; runtime in js/quests.js)
// ============================================================================

export type QuestStatus =
  | "inactive"
  | "active"
  | "completed"
  | "failed"
  | "abandoned";

export interface QuestObjective {
  kind: "event" | "fetch" | "kill" | string;
  label?: string;
  count?: number;
  enemyId?: number;
  itemKind?: ItemKind;
  id?: number;
  targetMapId?: number;
  targetEventId?: number;
  consumeOnComplete?: boolean;
}

export interface QuestReq {
  kind: "quest" | string;
  questId?: number;
  status?: QuestStatus;
}

export interface QuestFailCondition {
  kind: "manual" | "enemyDefeatCount" | string;
  id?: number;
  val?: boolean;
  cmp?: string;
  troopId?: number;
  enemyId?: number;
  count?: number;
}

export interface QuestReward {
  kind: "gold" | "exp" | "item" | string;
  amount?: number;
  itemKind?: ItemKind;
  id?: number;
  count?: number;
  /** Its prefix and suffix (gear-parts.ts). Absent = the usual chance. */
  parts?: PartChoice;
}

export interface QuestFailEffect {
  kind: "switch" | "questUnlock" | string;
  id?: number;
  val?: boolean | string;
  questId?: number;
}

export interface Quest {
  id: number;
  name: string;
  shortDesc?: string;
  desc?: string;
  category?: "side" | "main" | string;
  visible?: boolean;
  objectives: QuestObjective[];
  startReqs: QuestReq[];
  failConditions: QuestFailCondition[];
  rewards: QuestReward[];
  failEffects: QuestFailEffect[];
  failText?: string;
  nextQuestIds: number[];
  autoStartNext?: boolean;
  allowRestartOnFail?: boolean;
  canAbandon?: boolean;
}

// ============================================================================
// Event commands — the AnyCommand discriminated union (66 types + mzTodo)
// ============================================================================

/** Conditional-branch condition (the `if` command / quest requirements). */
export interface Condition {
  kind:
    | "switch"
    | "var"
    | "selfsw"
    | "quest"
    | "item"
    | "gold"
    | "actor"
    | "mzScript"
    | "all"
    | "any"
    | string;
  /** kinds "all"/"any": a GROUP of conditions rather than a single test.
   *  "all" passes when every member passes (AND), "any" when at least one
   *  does (OR); members may themselves be groups, so authors can nest
   *  "A and (B or C)". An empty/absent list reads as "always true", matching
   *  the no-condition case. The editor only ever writes a group when an
   *  author adds a SECOND condition — one condition is still stored as the
   *  bare shape it always had, so existing projects are byte-identical. */
  conds?: Condition[];
  id?: number;
  /** kind "mzScript" (Project Compass M5·B): a read-only RPG Maker
   *  Conditional-Branch "Script" expression, evaluated through the same
   *  `$game*` compatibility shim as the `mzScript` command
   *  (src/shared/mz-script.ts). Only set when the importer verified the
   *  expression against the D5 read-only subset. */
  code?: string;
  val?: boolean | number;
  cmp?: string;
  /** kind "var": compare against another game variable instead of the
   *  constant `val`. ids ≥ 1 read that variable at run time and `val` is
   *  ignored — the same amount-from-variable pattern as CmdGold/CmdItem.
   *  Absent/0 = the constant `val` (exact pre-upgrade shape). */
  valVarId?: number;
  key?: string; // selfsw
  questId?: number;
  status?: QuestStatus;
  /** kind "item": when `count` is present the condition compares the owned
   *  count (`cmp`, default ">=") against it. A dedicated field — NOT `val` —
   *  because kind-flipping in the editor can leave stale val/cmp on a
   *  condition; absent `count` keeps the classic "owns at least one" check,
   *  byte-identical for existing projects. */
  count?: number;
  itemKind?: ItemKind;
  actorId?: number;
  check?: "inParty" | "weapon" | "armor" | string;
  itemId?: number;
  /** kind "time": clock window [from, to) in hours, wrap-around ok. */
  from?: number;
  to?: number;
  /** kind "gold": Currency Types list id to compare. Absent/0/1 = classic
   *  gold; ids ≥ 2 read that wallet balance. */
  currencyId?: number;
}

export interface CmdText {
  t: "text";
  name?: string;
  face?: string;
  text: string;
  /** Window backdrop (Project Compass M2·B, RM 101): 0 window (default),
   *  1 dim, 2 transparent. Omitted = window. Additive/optional. */
  background?: number;
  /** Window position (RM 101): 0 top, 1 middle, 2 bottom (default). Omitted
   *  = bottom. Additive/optional. */
  position?: number;
  /** Auto-shrink: the window is only as wide / as tall as its words need. The
   *  editor turns both on for every new Show Text. Omitted = the classic
   *  full-size window, so messages made before this existed look the same as ever. */
  shrinkWidth?: boolean;
  shrinkHeight?: boolean;
  /** Text sound of this message (shared/text-sound.ts): absent = the game's, "off" =
   *  silent, or a sound of its own; pitch 50 to 200 and variance 0 to 50, in percent. */
  voice?: string;
  voicePitch?: number;
  voiceVary?: number;
}
export interface CmdChoices {
  t: "choices";
  options: string[];
  branches: AnyCommand[][];
  /** Per-option show conditions, parallel to `options`. An option whose
   *  condition is unmet is hidden at run time; its branch keeps its authored
   *  index (the interpreter maps the pick back). null/absent entries always
   *  show; an absent array = every option shows (the exact pre-upgrade shape,
   *  so untouched projects stay byte-identical). If every option is hidden the
   *  whole command is skipped. Additive/optional. */
  conditions?: (Condition | null)[];
  /** When true the player may close the choice window (Esc/B) without picking;
   *  no branch runs and the event continues. Absent = cancel disallowed (the
   *  pre-upgrade behavior). Additive/optional. */
  cancelable?: boolean;
}
export interface CmdIf {
  t: "if";
  cond: Condition;
  then: AnyCommand[];
  else: AnyCommand[];
}
export interface CmdQuestStart {
  t: "questStart";
  questId: number;
}
export interface CmdQuestAdvanceObj {
  t: "questAdvanceObj";
  questId: number;
  objIndex: number;
  amount?: number;
}
export interface CmdQuestSetObj {
  t: "questSetObj";
  questId: number;
  objIndex: number;
  value?: number;
}
export interface CmdQuestComplete {
  t: "questComplete";
  questId: number;
}
export interface CmdQuestFail {
  t: "questFail";
  questId: number;
}
export interface CmdCommonEvent {
  t: "commonEvent";
  commonEventId: number;
}
export interface CmdDialogue {
  t: "dialogue";
  dialogueId: number;
}
export interface CmdSwitch {
  t: "switch";
  id: number;
  val: boolean;
}
export interface CmdSelfSw {
  t: "selfsw";
  key: string;
  val: boolean;
  /** Another event of this map. Absent/0 = this event. */
  eventId?: number;
}
export interface CmdVar {
  t: "var";
  id: number;
  /** "div" and "mod" (the rest of a division) leave the variable alone when the
   *  number is 0. Results are whole numbers, as in RPG Maker. */
  op: "set" | "add" | "sub" | "mul" | "div" | "mod" | "rnd";
  val: number;
  val2?: number;
  /** ≥ 1: take the number from this variable instead of `val` (not for "rnd"). */
  valVarId?: number;
  /** Read this Custom Value instead of `val`, of this hero (0 = the highest in the party). */
  customId?: number;
  customActor?: number;
}
export interface CmdTransfer {
  t: "transfer";
  mapId: number;
  x: number;
  y: number;
  dir?: Dir;
}
export interface CmdGold {
  t: "gold";
  op: "add" | "sub";
  val: number;
  /** Amount-from-variable: ids ≥ 1 read the amount from that game variable at
   *  run time and `val` is ignored. Absent/0 = the constant `val` (the exact
   *  pre-upgrade shape, so untouched projects stay byte-identical). */
  valVarId?: number;
  /** Currency Types list id (system.types.currencyTypes). Absent/0/1 = the
   *  classic gold purse (G.gold); ids ≥ 2 change that wallet balance. */
  currencyId?: number;
}
export interface CmdItem {
  t: "item";
  kind: ItemKind;
  id: number;
  op: "add" | "sub";
  val: number;
  /** Amount-from-variable: ids ≥ 1 read the amount from that game variable at
   *  run time and `val` is ignored. Absent/0 = the constant `val` (the exact
   *  pre-upgrade shape, so untouched projects stay byte-identical). */
  valVarId?: number;
  /** Prefix and suffix of what is gained (gear-parts.ts). Absent = the usual chance. */
  parts?: PartChoice;
}
export interface CmdParty {
  t: "party";
  op: "add" | "remove";
  actorId: number;
}
export interface CmdHeal {
  t: "heal";
  /** Only this hero. Absent/0 = the whole party. */
  actorId?: number;
  full?: boolean;
  hp?: number;
  mp?: number;
}
export interface CmdBattle {
  t: "battle";
  troopId: number;
  escape?: boolean;
  lose?: boolean;
  /** Battle-result branches (RM 601/602/603, Project Compass M3·C). Absent =
   *  the classic flow (win continues, loss game-overs unless `lose`).
   *  `onLose` runs only when `lose` is set, exactly like RM's Can Lose. */
  onWin?: AnyCommand[];
  onEscape?: AnyCommand[];
  onLose?: AnyCommand[];
}
export interface ShopGood {
  kind: ItemKind;
  id: number;
  /** Sold with a prefix or suffix (gear-parts.ts). Absent = plain. */
  parts?: PartChoice;
}
export interface CmdShop {
  t: "shop";
  goods: ShopGood[];
  /** Pieces with a prefix or suffix offered besides the goods, and after how many
   *  minutes of play there are others (0 = every visit, -1 = never). Absent = none. */
  special?: { count: number; every: number };
  /** Currency Types list id the shop trades in. Absent/0/1 = classic gold
   *  (the exact pre-wallet shop); ids ≥ 2 price every good in that wallet
   *  currency, shown with the list entry's name instead of system.currency. */
  currencyId?: number;
}
/** The blacksmith: makes the prefix or suffix of a weapon or armor anew, for money. */
export interface CmdForge {
  t: "forge";
  before?: boolean;
  after?: boolean;
  /** Also give one to a piece that has none. */
  add?: boolean;
  /** Price for each, and a share (%) of what the plain piece costs on top. */
  price?: number;
  rate?: number;
  currencyId?: number;
}
export interface CmdWait {
  t: "wait";
  frames: number;
}
export interface CmdSe {
  t: "se";
  /** Procedural SE name, or an "asset:audio/…" library key (Phase 6). */
  name: string;
  /** Positional playback origin (Phase 6): "event" pans/attenuates an
   *  imported SE by the firing event's offset from the player. Absent =
   *  centered, exactly as before. */
  at?: "event" | "player";
  /** Playback options (M4·B, RM 250): volume 0–1, pitch rate (1 = normal),
   *  stereo pan −1…1. Absent = the exact pre-M4·B playback. Streamed assets
   *  only; procedural SEs ignore them. */
  vol?: number;
  pitch?: number;
  pan?: number;
}
export interface CmdMusic {
  t: "music";
  /** Procedural theme, "none", or an "asset:audio/…" key (Phase 6). */
  theme: string;
  /** Streamed-BGM crossfade length, ms (Phase 6; default 800). */
  fadeMs?: number;
  /** Playback options (M4·B, RM 241): volume 0–1, pitch rate (1 = normal),
   *  stereo pan −1…1. Replaying the current BGM with options retunes it in
   *  place (MZ parameter-update semantics). Streamed assets only. */
  vol?: number;
  pitch?: number;
  pan?: number;
}
/** Looping background sound on the ambience bus (M4·B, RM 245/246). One
 *  command-owned layer, merged with the map's own ambience; `key` "" stops it
 *  (with `fadeMs`). Persists across maps until a map with its own ambience
 *  autoplays (MZ replace rule). */
export interface CmdBgs {
  t: "bgs";
  key: string;
  vol?: number;
  pitch?: number;
  pan?: number;
  fadeMs?: number;
}
/** One-shot musical effect (M4·B, RM 249): pauses a streamed BGM and resumes
 *  it when the jingle ends (MZ ME semantics). */
export interface CmdMe {
  t: "me";
  key: string;
  vol?: number;
  pitch?: number;
  pan?: number;
}
/** Remember the playing BGM + position (M4·B, RM 243). Saved with the game. */
export interface CmdSaveBgm {
  t: "saveBgm";
}
/** Replay the remembered BGM from its saved position (M4·B, RM 244). */
export interface CmdResumeBgm {
  t: "resumeBgm";
}
/** Stop all playing streamed sound effects (M4·B, RM 251). */
export interface CmdStopSe {
  t: "stopSe";
}
/** Swap the victory/defeat jingle (M4·B, RM 133/139). `key` "" silences the
 *  channel; the override persists with the save. */
export interface CmdJingle {
  t: "jingle";
  channel: "victory" | "defeat";
  key: string;
}
export interface CmdMove {
  t: "move";
  target: "this" | "player";
  steps: string[];
  wait?: boolean;
}
/** Plays an event's pictures once: a door opens, a lever is pulled, a gate opens and
 *  is gone (shared/picture-play.ts). It stays so until the event turns to another page or
 *  the player leaves the map. */
export interface CmdOpenEvent {
  t: "openEvent";
  /** 0 or absent = this event. */
  eventId?: number;
  way: "open" | "openGone" | "close" | "fade";
  ticks?: number;
  /** Absent = the event waits until it is done. */
  wait?: boolean;
}
export interface CmdCameraZoom {
  t: "cameraZoom";
  zoom: number;
  frames: number;
}
export interface CmdTransparency {
  t: "transparency";
  val: boolean;
}
export interface CmdShake {
  t: "shake";
  power: number;
  speed: number;
  duration: number;
  wait?: boolean;
}
export interface CmdWeather {
  t: "weather";
  kind: "none" | "rain" | "storm" | "snow" | "fog" | string;
  power: number;
}
export interface CmdFlash {
  t: "flash";
  color: string;
  opacity: number;
  duration: number;
  wait?: boolean;
}
/** Move the game's clock to an hour (0–23). */
export interface CmdTime {
  t: "time";
  hour: number;
}
export interface CmdErase {
  t: "erase";
  /** Another event of this map. Absent/0 = this event. */
  eventId?: number;
}
export interface CmdSave {
  t: "save";
}
export interface CmdGameover {
  t: "gameover";
}
export interface CmdToTitle {
  t: "totitle";
}
export interface CmdScript {
  t: "script";
  code: string;
}
/** A read-only RPG Maker Script command the importer verified against the
 *  M5·B compatibility subset (Project Compass, mig-0 D5): it reads only
 *  `$gameSwitches`/`$gameVariables`/`$gameParty` and runs under the same
 *  sandbox as `script`, through the `$game*` shim (src/shared/mz-script.ts).
 *  Scripts that write game state or reach other `$game*`/globals never become
 *  this — they stay `mzTodo` + a report line. Additive/optional
 *  (FORMAT_VERSION stays 2). */
export interface CmdMzScript {
  t: "mzScript";
  code: string;
}
/** Repeats `body` until a breakLoop command unwinds it (Phase 4). The
 *  interpreter awaits one frame every 1000 iterations so a wait-less loop
 *  can never freeze the tab. */
export interface CmdLoop {
  t: "loop";
  body: AnyCommand[];
  /** How often. Absent = until a Break Loop. */
  times?: number;
}
/** Breaks out of the innermost enclosing loop (Phase 4). Outside a loop it
 *  ends the current command-list run (editor validation flags this). */
export interface CmdBreakLoop {
  t: "breakLoop";
}
/** Plays a battle animation on the map (Phase 5): over the player, this
 *  event, or the screen center. A no-op outside the map scene or when the
 *  animation id doesn't resolve. Target "enemy" (M3·C, RM Show Battle
 *  Animation 337) plays over troop slot `enemyIndex` (−1 = every living
 *  enemy) through the battle bridge; a no-op outside battle. */
export interface CmdPlayAnim {
  t: "playAnim";
  animationId: number;
  target: "player" | "this" | "screen" | "enemy";
  wait?: boolean;
  enemyIndex?: number;
}
/** An RPG Maker MZ/MV command the importer couldn't translate yet (Project
 *  Compass, M1·C). `code`+`params` preserve the raw MZ command verbatim so a
 *  re-import after a later phase ships upgrades it in place; `label` is the
 *  kid-friendly summary the event editor shows ("Show a picture — coming in a
 *  later update"). Additive + optional (FORMAT_VERSION stays 2). It has NO
 *  registered interpreter handler, so the engine silently skips it (the
 *  registry's unknown-type default) — it never changes play behavior. */
export interface CmdMzTodo {
  t: "mzTodo";
  code: number;
  params: unknown[];
  label: string;
}

// --- Presentation commands (Project Compass, M2·A) ---------------------------
// The on-screen presentation family: pictures, screen tint, timer, map scroll,
// balloon icons, scrolling text. All additive/optional — old projects never see
// them. A screen colour tone is [red, green, blue, gray]: r/g/b in -255..255,
// gray 0..255 (RM's Tone). Picture `name` is an "asset:*" key OR a direct image
// URL/data-URL (see presentation-runtime.resolvePictureSrc). `blend` maps to a
// canvas composite: 0 normal, 1 add, 2 multiply, 3 screen.

/** Show a picture in numbered slot `id` (1–100). `origin` 0 = upper-left,
 *  1 = centered; `x`/`y` are screen pixels; `scaleX`/`scaleY` are percent
 *  (100 = 1:1); `opacity` 0–255. */
export interface CmdShowPic {
  t: "showPic";
  id: number;
  name: string;
  origin: number;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  blend: number;
}
/** Tween a shown picture's position/scale/opacity/blend/origin over `frames`. */
export interface CmdMovePic {
  t: "movePic";
  id: number;
  origin: number;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  blend: number;
  frames: number;
  wait?: boolean;
}
/** Spin a shown picture at `speed` degrees per tick (RM Rotate Picture). */
export interface CmdRotatePic {
  t: "rotatePic";
  id: number;
  speed: number;
}
/** Tween a shown picture's colour tone over `frames`. */
export interface CmdTintPic {
  t: "tintPic";
  id: number;
  tone: [number, number, number, number];
  frames: number;
  wait?: boolean;
}
/** Remove picture slot `id`. */
export interface CmdErasePic {
  t: "erasePic";
  id: number;
}
/** Tween the whole-screen colour tone over `frames` (RM Tint / Fadeout /
 *  Fadein Screen). Fade-out is tone → black, fade-in is tone → normal. */
export interface CmdTint {
  t: "tint";
  tone: [number, number, number, number];
  frames: number;
  wait?: boolean;
}
/** Start or stop the count-down timer. `seconds` seeds a start; `common` is an
 *  optional common-event id fired when the timer reaches 0 (Atlas nicety; the
 *  importer never sets it). */
export interface CmdTimer {
  t: "timer";
  op: "start" | "stop";
  seconds?: number;
  common?: number;
}
/** Scroll the map camera `distance` tiles in `dir` at `speed` (1–6). Always
 *  waits for the scroll to finish (RM's scroll wait-mode). */
export interface CmdScrollMap {
  t: "scrollMap";
  dir: "up" | "down" | "left" | "right";
  distance: number;
  speed: number;
  wait?: boolean;
}
/** Place a vehicle on a map (Project Compass M4·A, RM 202). With `byVar`,
 *  mapId/x/y are variable ids read at run time. */
export interface CmdSetVehiclePos {
  t: "setVehiclePos";
  vehicle: "boat" | "ship" | "airship";
  byVar?: boolean;
  mapId: number;
  x: number;
  y: number;
}
/** Board the vehicle the player faces/stands on, or step off the one being
 *  ridden (M4·A, RM 206 — a toggle, exactly like MZ's). */
export interface CmdVehicle {
  t: "vehicle";
}
/** Swap a vehicle's charset (M4·A, RM 323). Persists with the save. */
export interface CmdVehicleImage {
  t: "vehicleImage";
  vehicle: "boat" | "ship" | "airship";
  charset: string;
}
/** Override the battle background until the next map load (M4·A, RM 283).
 *  back1/back2 are asset keys or URLs; empty strings clear a layer. */
export interface CmdBattleback {
  t: "battleback";
  back1?: string;
  back2?: string;
}
/** Swap the map's parallax background (M4·A, RM 284) until the next map load.
 *  An empty `key` removes it. */
export interface CmdParallax {
  t: "parallax";
  key: string;
  loopX?: boolean;
  loopY?: boolean;
  sx?: number;
  sy?: number;
  /** Scroll 1:1 with the map (RM's `!`-prefixed source names). */
  lock?: boolean;
}
/** Pop a speech-balloon glyph (`balloonId` 1–15) over a target: "player",
 *  "this" event, or an event id. */
export interface CmdBalloon {
  t: "balloon";
  target: "player" | "this" | number;
  balloonId: number;
  wait?: boolean;
}
/** Full-screen scrolling text (credits-style). `speed` 1–8; `noFast` disables
 *  the hold-to-speed-up. */
export interface CmdScrollText {
  t: "scrollText";
  text: string;
  speed: number;
  noFast?: boolean;
}

// --- Message-system input scenes (Project Compass, M2·B) ---------------------
// The three player-input scenes RM offers alongside Show Text. All additive /
// optional (FORMAT_VERSION stays 2) — old projects never see them.

/** Ask the player to type a number into variable `varId` (RM Input Number).
 *  `digits` is the number of digit columns (1–8). */
export interface CmdInputNumber {
  t: "inputNumber";
  varId: number;
  digits: number;
}
/** Let the player pick one of the party's items; its id is stored in variable
 *  `varId` (0 when cancelled). `itemType` mirrors RM's category param (kept for
 *  round-trip fidelity; Atlas lists the party's regular items). */
export interface CmdSelectItem {
  t: "selectItem";
  varId: number;
  itemType?: number;
}
/** Open the on-screen keyboard so the player renames party actor `actorId`
 *  (RM Name Input Processing). `maxChars` caps the length (1–16). `prompt` is
 *  the question over the name; absent = "Enter a name". */
export interface CmdNameInput {
  t: "nameInput";
  actorId: number;
  maxChars: number;
  prompt?: string;
}

// --- Actor/party data, flow labels, system toggles (Project Compass, M2·C) ---
// The "change actor data" family, jump labels, and the map-system access
// toggles RM offers. All additive / optional (FORMAT_VERSION stays 2) — old
// projects never see them. `actorId` 0 means "the whole party" (RM's "Entire
// Party" option) for the commands that support it (exp/level/param/skill/state);
// name/class/nickname/profile/image/equip always target one actor.

/** A named jump target (RM Label). A no-op on its own — `jump` seeks it. */
export interface CmdLabel { t: "label"; name: string; }
/** Jump to the matching `label` in the same command list (RM Jump to Label). */
export interface CmdJump { t: "jump"; name: string; }

/** Add/subtract experience (RM Change EXP). Levels rise as EXP crosses each
 *  curve threshold, learning class skills along the way. */
export interface CmdChangeExp { t: "changeExp"; actorId: number; op: "add" | "sub"; value: number; }
/** Add/subtract levels (RM Change Level). EXP snaps to the new level's floor. */
export interface CmdChangeLevel { t: "changeLevel"; actorId: number; op: "add" | "sub"; value: number; }
/** Add/subtract a permanent bonus to one base parameter (RM Change Parameters).
 *  `param` is an Atlas param key (mhp/mmp/atk/def/mat/mdf/agi/luk). */
export interface CmdChangeParam { t: "changeParam"; actorId: number; param: string; op: "add" | "sub"; value: number; }
/** Teach or remove a skill (RM Change Skills). Stored as an extra learned skill
 *  (learn) or a suppression of an otherwise-known one (forget). */
export interface CmdChangeSkill { t: "changeSkill"; actorId: number; op: "learn" | "forget"; skillId: number; }
/** Force-equip a weapon or armor (RM Change Equipment). itemId 0 unequips.
 *  `slot` can also be an equipment type's id; "armor" with 0 takes off all armor. */
export interface CmdChangeEquip { t: "changeEquip"; actorId: number; slot: "weapon" | "armor" | number; itemId: number; }
/** Rename an actor (RM Change Name). */
export interface CmdChangeName { t: "changeName"; actorId: number; name: string; }
/** Change an actor's class (RM Change Class); HP/MP are re-clamped after. */
export interface CmdChangeClass { t: "changeClass"; actorId: number; classId: number; }
/** Swap an actor's map/face charset (RM Change Actor Images; Atlas faces derive
 *  from the charset). */
export interface CmdChangeActorImage { t: "changeActorImage"; actorId: number; charset: string; }
/** Set an actor's nickname (RM Change Nickname). Stored on the party member. */
export interface CmdChangeNickname { t: "changeNickname"; actorId: number; nickname: string; }
/** Set an actor's profile text (RM Change Profile). Stored on the party member. */
export interface CmdChangeProfile { t: "changeProfile"; actorId: number; profile: string; }
/** Add or remove a state outside battle (RM Change State). */
export interface CmdChangeState { t: "changeState"; actorId: number; op: "add" | "remove"; stateId: number; }
/** Add/subtract TP (RM Change TP, Project Compass M3·B). Works anywhere;
 *  only meaningful while the project's TP system is active. */
export interface CmdChangeTp { t: "changeTp"; actorId: number; op: "add" | "sub"; value: number; }
/** Add/subtract a troop member's TP mid-battle (RM Change Enemy TP, M3·B).
 *  `enemyIndex` is the 0-based troop slot; −1 = the whole troop. No-ops
 *  outside battle (reaches the live battle through the battle bridge). */
export interface CmdChangeEnemyTp { t: "changeEnemyTp"; enemyIndex: number; op: "add" | "sub"; value: number; }

// --- In-troop battle commands (RM 331–340, Project Compass M3·C) ---
// All reach the live battle through the battle bridge (like changeEnemyTp)
// and no-op outside battle. `enemyIndex` −1 = the whole troop.

/** Add/subtract a troop member's HP (RM Change Enemy HP). Without `allowKo`
 *  the value stops at 1 HP, exactly like RM's Allow Knockout box. */
export interface CmdChangeEnemyHp { t: "changeEnemyHp"; enemyIndex: number; op: "add" | "sub"; value: number; allowKo?: boolean; }
/** Add/subtract a troop member's MP (RM Change Enemy MP). */
export interface CmdChangeEnemyMp { t: "changeEnemyMp"; enemyIndex: number; op: "add" | "sub"; value: number; }
/** Add or remove a troop member's state (RM Change Enemy State). */
export interface CmdChangeEnemyState { t: "changeEnemyState"; enemyIndex: number; op: "add" | "remove"; stateId: number; }
/** Fully heal troop member(s) (RM Enemy Recover All). */
export interface CmdEnemyRecoverAll { t: "enemyRecoverAll"; enemyIndex: number; }
/** Reveal a hidden troop member (RM Enemy Appear — pairs with
 *  `Troop.hiddenSlots`). */
export interface CmdEnemyAppear { t: "enemyAppear"; enemyIndex: number; }
/** Transform a troop member into another enemy record (RM Enemy Transform).
 *  HP/MP carry over (clamped); states and buffs stay. */
export interface CmdEnemyTransform { t: "enemyTransform"; enemyIndex: number; enemyId: number; }
/** Make a battler act immediately, costs skipped (RM Force Action). `side`
 *  "enemy" indexes the troop; "actor" is an actor id. `target` is a troop/
 *  party slot for actor-side actions (−1/−2 = the engine picks, like RM's
 *  random/last target). */
export interface CmdForceAction { t: "forceAction"; side: "enemy" | "actor"; index: number; skillId: number; target: number; }
/** End the battle immediately as an escape (RM Abort Battle). */
export interface CmdAbortBattle { t: "abortBattle"; }

/** Toggle a map-system access flag (RM Change Menu/Save/Encounter/Formation
 *  Access). `enabled` false locks the menu, its save/formation entry, or the
 *  random-encounter roll respectively. Round-trips through saves. */
export interface CmdAccess { t: "access"; kind: "menu" | "save" | "encounter" | "formation"; enabled: boolean; }
/** Show or hide the follower trail (RM Change Player Followers). */
export interface CmdFollowers { t: "followers"; show: boolean; }
/** Recolour the message/menu windows live (RM Change Window Color). `tone` is
 *  an [r,g,b] 0–255 base colour; round-trips through saves. */
export interface CmdWindowTone { t: "windowTone"; tone: [number, number, number]; }
/** Read map info at a tile into a variable (RM Get Location Info). `infoType`:
 *  region / terrain tag / event id at the tile / tile id (best-effort). */
export interface CmdGetLocationInfo { t: "getLocationInfo"; varId: number; infoType: "terrain" | "eventId" | "tileId" | "region"; x: number; y: number; }

// --- Staging a scene (interpreter/commands/staging.ts) ---
// `frames` is in 1/60 s. A target is "player", "this" (the running event) or the
// number of an event on the map.
export type SceneTarget = "player" | "this" | number;

/** Cover the whole picture with a color. It stays so, through Transfer Player and
 *  saved games too, until a Fade-In Screen or a battle. Messages stay readable. */
export interface CmdFadeOut { t: "fadeOut"; color?: string; frames?: number; wait?: boolean; }
export interface CmdFadeIn { t: "fadeIn"; frames?: number; wait?: boolean; }
/** The black stripes of a film, above and below. The on-screen display makes way. */
export interface CmdBars { t: "bars"; show: boolean; frames?: number; wait?: boolean; }
/** A title over the map for a moment. An empty `title` is the map's name. */
export interface CmdBanner { t: "banner"; title?: string; sub?: string; at?: "top" | "middle" | "bottom"; frames?: number; wait?: boolean; }
/** Send the camera to the player, an event (it goes along with it) or a tile. */
export interface CmdCamera { t: "camera"; to: SceneTarget | "spot"; x?: number; y?: number; frames?: number; wait?: boolean; }
/** Show or hide the on-screen display (HUD). Saved with the game. */
export interface CmdHud { t: "hud"; show: boolean; }
/** Wait until the player presses OK. */
export interface CmdWaitKey { t: "waitKey"; }
/** Wait until somebody has walked their Set Move Route ("all" = everybody). */
export interface CmdWaitMove { t: "waitMove"; target: SceneTarget | "all"; }
/** Turn somebody to look at somebody else. */
export interface CmdFace { t: "face"; target: SceneTarget; toward: SceneTarget; }
/** Put an event somewhere at once (RM Set Event Location). `byVar`: x and y are
 *  the numbers of variables. `swapId`: it changes places with that event. */
export interface CmdEventPlace { t: "eventPlace"; eventId?: number; x?: number; y?: number; byVar?: boolean; swapId?: number; dir?: Dir; }
/** Undo Erase Event. */
export interface CmdUnerase { t: "unerase"; eventId: number; }
/** End this event here (RM Exit Event Processing); in a common event, that one. */
export interface CmdExitEvent { t: "exitEvent"; }
/** A note for the author. It does nothing in the game. */
export interface CmdNote { t: "note"; text: string; }
/** Add to or take from HP or MP (RM 311 / 312). `actorId` 0 = the whole party. */
export interface CmdChangeHp { t: "changeHp"; actorId: number; op: "add" | "sub"; value: number; valVarId?: number; allowKo?: boolean; }
export interface CmdChangeMp { t: "changeMp"; actorId: number; op: "add" | "sub"; value: number; valVarId?: number; }
/** This hero of the party walks in front. */
export interface CmdPartyLead { t: "partyLead"; actorId: number; }
/** Read a number of the game into a variable. */
export interface CmdGetData {
  t: "getData"; varId: number;
  what: "gold" | "item" | "hero" | "partySize" | "steps" | "playTime" | "timer" | "hour" | "mapId" | "playerX" | "playerY" | "playerDir" | "eventX" | "eventY";
  currencyId?: number; kind?: ItemKind; id?: number; actorId?: number;
  /** "level", "exp", "hp", "mp", "tp" or a stat ("atk"…). */
  stat?: string; eventId?: number;
}
export interface CmdOpenMenu { t: "openMenu"; }
export interface CmdOpenLoad { t: "openLoad"; }
/** Write the Autosave slot now, whatever the System settings say. */
export interface CmdAutosave { t: "autosave"; }
/** Let the music, the background sounds or both die away, in `ms`. */
export interface CmdFadeAudio { t: "fadeAudio"; what: "music" | "bgs" | "all"; ms?: number; }
/** The song of every battle without one of its own. "" = the game's again. */
export interface CmdBattleMusic { t: "battleMusic"; theme: string; }

/** Every built-in event command, discriminated on `t`. Plugin commands add
 *  further `t` values at runtime via the interpreter registry; those aren't in
 *  this union, so widen with `AnyCommand | { t: string; [k: string]: any }` at
 *  a plugin-command boundary if needed. */
export type AnyCommand =
  | CmdText
  | CmdChoices
  | CmdIf
  | CmdQuestStart
  | CmdQuestAdvanceObj
  | CmdQuestSetObj
  | CmdQuestComplete
  | CmdQuestFail
  | CmdCommonEvent
  | CmdDialogue
  | CmdSwitch
  | CmdSelfSw
  | CmdVar
  | CmdTransfer
  | CmdGold
  | CmdItem
  | CmdParty
  | CmdHeal
  | CmdBattle
  | CmdShop
  | CmdForge
  | CmdWait
  | CmdSe
  | CmdMusic
  | CmdBgs
  | CmdMe
  | CmdSaveBgm
  | CmdResumeBgm
  | CmdStopSe
  | CmdJingle
  | CmdMove
  | CmdCameraZoom
  | CmdTransparency
  | CmdShake
  | CmdWeather
  | CmdFlash
  | CmdErase
  | CmdTime
  | CmdSave
  | CmdGameover
  | CmdToTitle
  | CmdScript
  | CmdMzScript
  | CmdLoop
  | CmdBreakLoop
  | CmdPlayAnim
  | CmdShowPic
  | CmdMovePic
  | CmdRotatePic
  | CmdTintPic
  | CmdErasePic
  | CmdTint
  | CmdTimer
  | CmdScrollMap
  | CmdSetVehiclePos
  | CmdVehicle
  | CmdVehicleImage
  | CmdBattleback
  | CmdParallax
  | CmdBalloon
  | CmdOpenEvent
  | CmdScrollText
  | CmdInputNumber
  | CmdSelectItem
  | CmdNameInput
  | CmdLabel
  | CmdJump
  | CmdChangeExp
  | CmdChangeLevel
  | CmdChangeParam
  | CmdChangeSkill
  | CmdChangeEquip
  | CmdChangeName
  | CmdChangeClass
  | CmdChangeActorImage
  | CmdChangeNickname
  | CmdChangeProfile
  | CmdChangeState
  | CmdChangeTp
  | CmdChangeEnemyTp
  | CmdChangeEnemyHp
  | CmdChangeEnemyMp
  | CmdChangeEnemyState
  | CmdEnemyRecoverAll
  | CmdEnemyAppear
  | CmdEnemyTransform
  | CmdForceAction
  | CmdAbortBattle
  | CmdAccess
  | CmdFollowers
  | CmdWindowTone
  | CmdGetLocationInfo
  | CmdFadeOut
  | CmdFadeIn
  | CmdBars
  | CmdBanner
  | CmdCamera
  | CmdHud
  | CmdWaitKey
  | CmdWaitMove
  | CmdFace
  | CmdEventPlace
  | CmdUnerase
  | CmdExitEvent
  | CmdNote
  | CmdChangeHp
  | CmdChangeMp
  | CmdPartyLead
  | CmdGetData
  | CmdOpenMenu
  | CmdOpenLoad
  | CmdAutosave
  | CmdFadeAudio
  | CmdBattleMusic
  | CmdMzTodo;

/** The `t` discriminant of any built-in command. */
export type CommandType = AnyCommand["t"];

// ============================================================================
// Maps / events / pages
// ============================================================================

export interface EventPageCondition {
  switchId?: number;
  varId?: number;
  varVal?: number;
  selfSw?: string;
  questId?: number;
  questStatus?: QuestStatus;
  objectiveQuestId?: number;
  objectiveIndex?: number;
  objectiveStatus?: QuestStatus;
  /** In-game clock band gate (Phase 5): the page is active only during this
   *  band (morning 5–10, day 10–17, evening 17–21, night 21–5). */
  timeBand?: "morning" | "day" | "evening" | "night" | "";
}

/** What an enemy is like on the map (shared/map-foe.ts says what each value means).
 *  Everything but `kind` is only there when it differs from what the kind brings. */
export interface FoeSettings {
  /** wanderer, guard, patroller, chaser, archer, charger, ambusher, coward, turret, boss, dummy */
  kind?: string;
  /** Before it has seen the hero: stand, wander, sides, updown, square, hide. */
  idle?: string;
  /** Tiles it strolls or patrols to each side of its place. */
  roam?: number;
  /** Once it has: chase, distance, stay, flee, ignore. */
  fight?: string;
  /** strike, slam, charge, shot, spread, ring, skill */
  attacks?: string[];
  /** Walking into the hero hurts them. */
  touch?: boolean;
  /** Tiles it sees, and whether walls are in the way. */
  sight?: number;
  walls?: boolean;
  /** 1 to 5, and 1 to 4 for how quick its attacks are. */
  speed?: number;
  pace?: number;
  /** Percent of the damage it would do, or a fixed amount instead (0 = by its stats). */
  power?: number;
  damage?: number;
  /** Tiles from its place before it turns back; 0 = never. */
  leash?: number;
  /** Runs away below this percent of its HP; 0 = never. */
  fleeAt?: number;
  /** Friends within this many tiles join in; 0 = fights alone. */
  call?: number;
  /** HP; 0 = as in Database. */
  hp?: number;
  /** Tiles it is pushed by blows that push. */
  push?: number;
  /** Blows don't interrupt what it is doing. */
  steady?: boolean;
  /** Ticks after a hit in which it can't be hit again. */
  solid?: number;
  /** Music while it fights. */
  music?: string;
  phases?: FoePhase[];
}
/** Below `below` percent HP the enemy changes. */
export interface FoePhase {
  below: number;
  say?: string;
  attacks?: string[];
  pace?: number;
  speed?: number;
  power?: number;
  /** `count` enemies of this kind come to help. */
  helper?: number;
  count?: number;
}

/** An event page that is an enemy, fought right on the map. */
export interface ActionCombat {
  enabled: boolean;
  enemyId: number;
  /** What is different about this one; absent = as its Database entry says. */
  own?: FoeSettings;
  /** Beating it pays the enemy's EXP, gold and drops. Absent = pays nothing. */
  rewards?: boolean;
  /** Once beaten it stays away: "" = until the player comes back to this map,
   *  "ever" = for good, "back" = for `back` seconds. */
  gone?: "" | "ever" | "back";
  back?: number;
  /** Turned on when it is beaten; the event then goes on with the page that needs it. */
  defeatSelfSwitch?: "" | "A" | "B" | "C" | "D" | string;
  defeatSwitch?: number;
  /** The page's commands run when it is beaten, and not when somebody talks to it. */
  runs?: boolean;
}

/** Action Combat for the whole game (Database, System). Absent = nothing was changed. */
export interface AbsSettings {
  /** Which fighting style a weapon type has (shared/weapon-moves.ts). */
  styles?: Record<string, string>;
  /** false = off. */
  guard?: boolean;
  dodge?: boolean;
  charge?: boolean;
  slots?: boolean;
  /** The player may change to another hero in the middle of a fight. */
  switch?: boolean;
  /** Friends who walk along fight as well. */
  helpers?: boolean;
  /** When the fighting display shows: with enemies on the map, only in a fight, never. */
  hud?: "map" | "fight" | "never";
  /** Health bars over enemies: once hurt, always, never. */
  bars?: "hurt" | "always" | "never";
}

// ---- Atlas Graph (Phase 4): node-based visual scripting IR ----
// A graph is an additive, editor-authored representation stored per event
// page; it compiles deterministically into `page.commands` (the only thing
// the runtime ever reads), so graphs cost nothing at play/export time.

/** One node on an event page's Atlas Graph canvas. */
export interface GraphNode {
  id: number; // unique within the graph
  /** "cmd" (default): a command node. "comment": a note/frame (never wired).
   *  "reroute": a pass-through dot for tidying edges. */
  kind?: "cmd" | "comment" | "reroute";
  x: number;
  y: number;
  /** kind "cmd": the payload command. Its own branch arrays (if.then,
   *  choices.branches, loop.body) stay EMPTY in the graph — structure lives
   *  in the `out` edges and is materialized by the compiler. */
  cmd?: AnyCommand;
  text?: string; // kind "comment"
  w?: number; // kind "comment": frame width (a sized comment is a frame)
  h?: number; // kind "comment": frame height
  /** Exec outputs → target node id (null = flow ends). Shape per node type:
   *  if = [Then, Else, After] · choices = [...options, After] ·
   *  loop = [Body, After] · other cmd/reroute = [Next] · comment = []. */
  out: (number | null)[];
}

/** The per-page graph document (EventPage.graph). */
export interface EventGraph {
  nodes: GraphNode[];
  /** The Start pill's target — the first node executed. */
  entry: number | null;
  /** Node-id allocator (next unused id). */
  nextId: number;
}

export interface EventPage {
  name?: string;
  cond?: EventPageCondition;
  charset?: string;
  dir?: Dir;
  /** Which of the three pictures to hold while standing still (a pulled lever,
   *  an open door). Absent/"" = the usual: people stand, objects keep moving, except
   *  built-in doors, levers and gates, which rest shut. "move" = keeps moving anyway. */
  pose?: 0 | 1 | 2 | "" | "move";
  /** Plays the pictures once when the event turns to this page (shared/picture-play.ts). */
  play?: "open" | "openGone" | "close" | "fade";
  /** How many ticks that takes (absent = 45). */
  playTicks?: number;
  moveType?: "fixed" | "random" | "chase" | string;
  /** Movement "chase": from how many tiles away it notices the player (absent = 5). */
  chaseRange?: number;
  /** Wander leash (post-2.0): how many tiles this event may stray from the
   *  spot it was placed on, in any direction. Bounds both the random walk and
   *  a chasing Action-Combat enemy, so a guard stays at its post instead of
   *  following the player to the edge of the map. 0 / absent = unlimited,
   *  which is how every event authored before this behaves. */
  maxDistance?: number;
  trigger?: "action" | "touch" | "auto" | "parallel" | string;
  priority?: "below" | "same" | "above" | string;
  /** How the picture is shown in 3D. Absent = as the game does it
   *  (system.billboard.characters). */
  billboard?: Billboard;
  through?: boolean;
  combat?: ActionCombat;
  commands: AnyCommand[];
  /** Atlas Graph source (Phase 4). When present, `commands` is its compiled
   *  output and the editor treats the graph as the page's source of truth.
   *  Optional and additive: pages without graphs are untouched. */
  graph?: EventGraph;
}

export interface MapEvent {
  id: number;
  name?: string;
  x: number;
  y: number;
  pages: EventPage[];
}

export interface MapLayers {
  ground: number[];
  decor: number[];
  decor2: number[];
  over: number[];
}

// ---- Advanced Map Editor (Phase 8): generalized layers ----
// When map.layersAdv is present it defines the full ordered layer stack
// (bottom → top) for both editors and the renderer composite. Core entries
// REFERENCE the four role arrays in map.layers (which remain the tile storage
// — every existing paint/clipboard/autotile path keeps writing them); "tile"
// entries carry their own data. Absent ⇒ classic stack, byte-identical
// rendering.

export interface AdvLayerBase {
  /** unique within the map. */
  id: number;
  name: string;
  /** default true. */
  visible?: boolean;
  /** editor-only: blocks edits, not rendering. */
  locked?: boolean;
  /** 0..1, default 1. */
  opacity?: number;
  /** default "normal". */
  blend?: "normal" | "add" | "multiply" | "screen";
  /** CSS color multiplied over the layer (editor+2D first). */
  tint?: string;
  props?: TypedProps;
}
export type AdvLayer =
  | (AdvLayerBase & { type: "core"; role: "ground" | "decor" | "decor2" | "over" })
  | (AdvLayerBase & {
      type: "tile";
      /** width*height tile ids. */
      data: number[];
      /** engine composite buffer; default "below". */
      slot?: "below" | "above";
    })
  | (AdvLayerBase & { type: "group"; children: AdvLayer[] });

// ---- Advanced Map Editor (Phase 8): objects & gameplay zones ----

export type ZoneShape =
  | { type: "rect"; x: number; y: number; w: number; h: number } // tile units
  | { type: "ellipse"; cx: number; cy: number; rx: number; ry: number }
  | { type: "poly"; pts: { x: number; y: number }[] }
  | { type: "point"; x: number; y: number };

export interface MapZone {
  id: number;
  name?: string;
  kind:
    | "encounter"
    | "transfer"
    | "sound"
    | "weather"
    | "spawn"
    | "collision"
    | "nav"
    | "custom";
  shape: ZoneShape;
  /** free-form; the whole payload for "custom". */
  props?: TypedProps;
  // per-kind payloads (only the matching one is read):
  encounter?: { troops: number[]; rate: number; regionFilter?: number[] };
  transfer?: { mapId: number; x: number; y: number; dir?: Dir };
  sound?: { key: string; vol?: number; falloff?: "none" | "linear" };
  weather?: { kind: string; power: number };
}

// ---- Advanced Map Editor (Phase 8): visual automapping (editor-only) ----

export type RulePredicate =
  | { kind: "terrainIs"; terrain: number } // autotile group / tile id, ground
  | {
      kind: "tileIs";
      layerId: number | "core:ground" | "core:decor" | "core:decor2" | "core:over";
      tile: number;
    }
  | { kind: "near"; terrain: number; radius: number }
  | { kind: "notNear"; terrain: number; radius: number }
  | { kind: "regionIs"; region: number }
  | { kind: "passable"; value: boolean };
export type RuleAction =
  | { kind: "placeTile"; layerId: number | string; tile: number; probability?: number }
  | { kind: "placeStamp"; stampId: number; probability?: number }
  | { kind: "setRegion"; region: number };

export interface AutomapRule {
  id: number;
  name?: string;
  /** default true. */
  enabled?: boolean;
  /** ANDed. */
  if: RulePredicate[];
  then: RuleAction[];
  /** deterministic preview/apply. */
  seed?: number;
}

export interface MapEncounters {
  troops: number[];
  rate: number;
  /** Region-specific troop pools (Phase 5): when the player's tile carries
   *  region r and byRegion[r] is non-empty, it replaces `troops` for the
   *  roll (the rate is unchanged). Absent/empty = the default list. */
  byRegion?: Record<number, number[]>;
  /** Clock-driven pools (Phase 5): at night (21:00–5:00) a non-empty list
   *  replaces `troops` (a region pool still wins over it). */
  byTime?: { night?: number[] };
}

/** A map light source (HD-2D). rx/ry in tile units. */
export interface MapLight {
  rx: number;
  ry: number;
  color: string;
  radius: number;
}

export interface Hd2dConfig {
  enabled?: boolean;
  tilt?: number;
  /** true = default strength, or an explicit 0..1 strength. */
  bloom?: boolean | number;
  dof?: boolean | number;
  fog?: boolean | { color?: string; near?: number; far?: number };
  lights?: boolean;
  ambient?: number;
  /** Sun shadow maps (three.js renderer, Phase 2 Stage B):
   *  true = default strength, or an explicit 0..1 shadow darkness. */
  shadows?: boolean | number;
  /** Sun position for the shadow pass; Stage D's day/night cycle animates it.
   *  azimuth: compass degrees clockwise from north (default 35);
   *  elevation: degrees above the horizon (default 55, clamped 15–85). */
  sun?: { azimuth?: number; elevation?: number };
  /** Point-light shadows (Stage B.2): the 4 lights nearest the camera cast.
   *  true = full occlusion, or an explicit 0..1 strength. */
  pointShadows?: boolean | number;
  /** Animated water surface over water/deepwater/swamp ground tiles
   *  (Stage C): true = on, or an explicit 0..1 intensity. */
  water?: boolean | number;
  /** Auto-generated normal/specular/emissive maps for terrain (Stage C). */
  materials?: boolean;
  /** Post stack v2 (Stage D). */
  aces?: boolean;
  fxaa?: boolean;
  ssao?: boolean | number;
  vignette?: boolean | number;
  /** Color-grade preset: "warm" | "cool" | "night" | "sepia" | "noir". */
  lut?: string;
  /** Day/night cycle (Stage D): lighting follows the in-game clock. */
  dayNight?: boolean;
  /** Pin the clock (hours 0–24) when entering this map; null/absent = keep. */
  timeOfDay?: number | null;
  /** Weather particles (Stage E): "rain" | "snow" | "motes". */
  weather?: string;
  /** Soft blob shadows under characters (Stage E). */
  dropShadows?: boolean;
  /** What the game shows past the edges of the map. Absent = the fog color, like
   *  a sky; "black" = plain black; "fill" = nothing, the camera looks from far
   *  away and stops at the edges (rooms smaller than the screen sit on black). */
  edge?: "black" | "fill";
}

/** How a flat picture is shown in the 3D view (src/shared/billboard.ts): standing
 *  in the world, turned to face the camera, squarely facing the screen, or that
 *  and always the same size. */
export type Billboard = "stand" | "turn" | "screen" | "same";

/** What a 3D map piece is (Atlas Studio). */
export type PieceKind =
  | "block" | "slope" | "stairs" | "roof" | "column"
  | "fence" | "ladder" | "prop" | "light";

/** One 3D piece placed on a map (Atlas Studio). All measures are in tiles:
 *  x/y = north-west corner, z = base height above the ground plane (half steps),
 *  w/d/h = width (east), depth (south) and height. */
export interface MapPiece {
  id: number;
  kind: PieceKind;
  name?: string;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** 0 south, 1 west, 2 east, 3 north. Slopes, stairs and ladders: the way you
   *  walk to go up. Fences: the edge they stand on. Roofs: 0/3 = ridge runs
   *  west–east, 1/2 = north–south. */
  dir?: 0 | 1 | 2 | 3;
  /** Tile pictures. `side` falls back to `front`, `front` to `top`. */
  top?: number;
  front?: number;
  side?: number;
  /** Pictures laid over single squares (doors, windows, moss): "face:u,v" →
   *  tile. Face is t/s/n/w/e; u counts from the west (or north) end; v counts
   *  up from the bottom, or southward from the north edge on top. */
  paint?: Record<string, number>;
  /** Stretch one picture over each whole face instead of repeating it. */
  stretch?: boolean;
  /** Walking: absent = automatic (stand on solids, blocked by props, walk under
   *  anything a tile or more overhead). */
  walk?: "over" | "block" | "through";
  /** Only there by day, or only by night. Never changes walking. */
  when?: "day" | "night";
  /** Shines in the dark. */
  glow?: boolean;
  /** Props: how the picture is shown in 3D. Absent = as the game does it
   *  (system.billboard.props). */
  billboard?: Billboard;
  /** Carries a light source. */
  light?: { color: string; radius: number };
  /** Pieces sharing a group select and move together. */
  group?: number;
  /** Editor-only: cannot be selected or moved by accident. */
  locked?: boolean;
}

/** The 3D pieces of a map. Absent = a classic flat/heights map, unchanged. */
export interface MapBuild {
  pieces: MapPiece[];
  /** Painted terrain heights stop walkers (default true). */
  cliffs?: boolean;
}

/** A saved set of pieces in the project's own library ("My pieces"). */
export interface PiecePreset {
  id: number;
  name: string;
  /** Positions are relative to the set's north-west bottom corner. */
  pieces: MapPiece[];
}

export interface GameMap {
  id: number;
  name: string;
  width: number;
  height: number;
  tilesetId?: number;
  /** Procedural theme, "none", or an "asset:audio/…" key (Phase 6). */
  music?: string;
  /** Looping ambience layers (Phase 6): "builtin:rain" or imported BGS assets mixed on the bgs
   *  bus, diffed across transfers. Optional; absent = none. Pitch/pan (M4·B)
   *  apply when the layer starts. */
  ambience?: { key: string; vol?: number; pitch?: number; pan?: number }[];
  encounters?: MapEncounters;
  layers: MapLayers;
  /** 4-bit quadrant shadow mask per tile. */
  shadows?: number[];
  /** passability override per tile: 0=auto 1=force pass 2=force block. */
  passOv?: number[];
  /** HD-2D elevation in tile units per tile. Visual only, unless the map has
   *  3D pieces (`build`) with `cliffs` on: then steep edges stop walkers. */
  heights?: number[];
  /** 3D pieces (Atlas Studio). Absent = classic map, byte-identical. */
  build?: MapBuild;
  /** Region tag per tile: 0 = none, 1–63 (Phase 5). Backfilled by v2. */
  regions?: number[];
  events: MapEvent[];
  hd2d?: Hd2dConfig;
  lights?: MapLight[];
  /** Hide the corner minimap on this map (Phase 5): false = hidden;
   *  absent/true = shown when system.minimap is on. */
  minimap?: boolean;
  /** The weather on entering this map. Absent = whatever it was before. */
  weather?: { kind: string; power: number };
  /** Everybody walks on this map, whatever the Dash option says. */
  noRunning?: boolean;
  /** The menu's Save is off and autosaves wait on this map. A Save Game event
   *  command (a save point) still works. */
  noSaving?: boolean;
  /** Free-form author notes for this map (Phase 3 Stage E). Editor-only:
   *  purely additive, absent = no note; the engine never reads it. */
  notes?: string;
  /** Pinned bird's-eye position in the World View, in grid cells (Phase 3
   *  Stage E). Editor-only; absent ⇒ the view auto-lays the node out. */
  worldPos?: { x: number; y: number };
  /** Generalized layer stack (Phase 8). Absent ⇒ the classic four-array
   *  stack, byte-identical rendering. See AdvLayer. */
  layersAdv?: AdvLayer[];
  /** Objects & gameplay zones (Phase 8). Absent ⇒ zero runtime change. */
  zones?: MapZone[];
  /** Visual automap rules (Phase 8). Editor-only: evaluated on Preview/Apply
   *  in the Advanced editor; the engine never reads them. */
  automapRules?: AutomapRule[];
  /** Map-tree folder this map sits in (Phase 8). Editor-only; absent = root. */
  folderId?: number;
  /** Edge-wrapping map (Project Compass M4·A, MZ scrollType): h = wraps
   *  left/right, v = wraps top/bottom. Absent = bounded (classic). */
  loop?: { h?: boolean; v?: boolean };
  /** Scrolling background picture drawn under the tile layers (M4·A, MZ
   *  parallax). `key` is an asset key (or URL); a `!`-prefixed source name
   *  locks it to the map. sx/sy drift in MZ units (px/2 per tick on the loop
   *  axis). Absent = the classic opaque backdrop. */
  parallax?: { key: string; loopX?: boolean; loopY?: boolean; sx?: number; sy?: number; lock?: boolean };
  /** Per-map battle background (M4·A, MZ battleback1/2Name — only when the
   *  RM map set "Specify Battleback"). Asset keys; wins over the System
   *  default. Absent = System default, then the classic backdrop. */
  battleback?: { back1?: string; back2?: string };
}

/** A map-tree folder (Phase 8, proj.mapFolders). Purely organizational —
 *  the flat `maps` array and every byId lookup are untouched. */
export interface MapFolder {
  id: number;
  name: string;
  parentId?: number | null;
}

/** A persisted clipboard entry (Phase 8, proj.stamps): captured from a
 *  selection, placed through the existing paste path. */
export interface Stamp {
  id: number;
  name: string;
  w: number;
  h: number;
  /** same shape as the tile clipboard: per-core-role tile arrays (+ shadows). */
  layers: Partial<Record<"ground" | "decor" | "decor2" | "over", number[]>>;
  shadows?: number[];
  tags?: string[];
}

// ============================================================================
// Common events, tilesets, plugins, custom chars, presets
// ============================================================================

export interface CommonEvent {
  id: number;
  name: string;
  trigger: "none" | "auto" | "parallel";
  switchId: number;
  commands: AnyCommand[];
}

/** A named participant available to every line in one reusable dialogue. */
export interface DialogueSpeaker {
  id: number;
  name: string;
  /** Default face/character key; a line may override it. */
  portrait: string;
}

export interface DialogueChoiceOption {
  text: string;
  /** Show this option only when the condition passes (absent = always).
   *  Unmet options are hidden and the remaining ones keep their own targets,
   *  so hiding one never re-points another. Use an "all"/"any" group for
   *  several conditions at once. */
  condition?: Condition;
  /** Stable author-owned localization key; runtime currently uses `text`. */
  key: string;
  nextId: number;
}

/** One entry in a dialogue's TOPIC POOL — the "ask them about…" model.
 *  Topics are authored as a flat list instead of being wired into the tree:
 *  a `hub` node gathers every topic whose condition passes, orders them by
 *  `priority`, and shows them as one list. Adding a topic therefore never
 *  requires re-shaping the branches around it. */
export interface DialogueTopic {
  id: number;
  /** The line the player sees in the hub list. */
  text: string;
  /** Node this topic runs when picked. 0 = ends the conversation. Topics
   *  pulled in from another dialogue asset run inside THAT asset (the hub
   *  calls it starting at this node) and return to the hub afterwards. */
  nextId: number;
  /** Offered only while this passes (absent = always). "all"/"any" groups
   *  cover "in the Mage guild AND has met Ravel". */
  condition?: Condition;
  /** Higher sorts first; equal priorities keep authored order. Default 0. */
  priority?: number;
  /** Drop the topic from the list once it has been picked, for the rest of
   *  the save (tracked in G.topicsUsed, which saves round-trip). */
  once?: boolean;
  /** Stable author-owned localization key; runtime currently uses `text`. */
  key: string;
}

/** One node in a reusable conversation tree. Cutscene nodes embed the same
 * ordinary event-command lists used by event pages and Atlas Graph. */
export interface DialogueNode {
  id: number;
  kind: "line" | "choice" | "cutscene" | "hub";
  speakerId: number;
  portrait: string;
  voice: string;
  text: string;
  key: string;
  nextId: number;
  condition?: Condition;
  options?: DialogueChoiceOption[];
  label?: string;
  commands?: AnyCommand[];
  /** kind "hub": the label of the always-last "stop asking" option. Empty
   *  string removes it — the hub then only closes once its topics run out,
   *  so leave it set unless an exit is guaranteed some other way. */
  exitText?: string;
  /** kind "hub": also offer the topic pools of these dialogue assets, so a
   *  shared "Guild topics" asset can hang off every guild member's hub. */
  includeIds?: number[];
  /** kind "hub": show at most this many topics (highest priority first).
   *  Absent/0 = no cap. */
  maxTopics?: number;
}

export interface DialogueAsset {
  id: number;
  name: string;
  description: string;
  startNodeId: number;
  speakers: DialogueSpeaker[];
  nodes: DialogueNode[];
  /** The flat topic pool `hub` nodes draw from. Absent/empty for every
   *  dialogue authored before topics existed. */
  topics?: DialogueTopic[];
}

export interface Tileset {
  id: number;
  name: string;
  /** free-form per-tile property map (tile key -> props). */
  tileProps: Record<string, any>;
}

/** A 47-blob autotile group (Phase 3 Stage D). The map stores a single reserved
 *  tile id per group (AUTOTILE_BASE + id); the visual shape is resolved from
 *  8-neighbour connectivity at draw time. `sheet` is the RPG-Maker A2 source
 *  block (2x3 tiles) as a data URL. */
export interface Autotile {
  id: number;
  name: string;
  /** data URL of the A2 source block (4 minitiles wide x 6 tall). */
  sheet: string;
  /** whole-cell terrain (paints to the ground layer under Auto). Default true. */
  terrain?: boolean;
  /** passable by default. Default true (terrain floors are walkable). */
  pass?: boolean;
  // ---- Phase 8 (Terrain & Autotile Studio) — all absent = today's A2 47-blob ----
  /** Sheet arrangement / resolver kind. Absent = "blob47" (A2). */
  kind?: "blob47" | "edge16" | "corner16" | "a1" | "a3" | "a4";
  /** Weighted visual variations (alternate sheets). */
  variants?: { sheet: string; weight: number }[];
  /** Pattern completion: derive missing shapes by transforming authored ones. */
  allowFlipH?: boolean;
  allowFlipV?: boolean;
  allowRot?: boolean;
  /** Prefer authored tiles over derived transforms. */
  preferOriginal?: boolean;
  /** A1-style animation frame strips. */
  anim?: { frames: number; fps: number };
  props?: TypedProps;
}

/** What the engine does itself and older projects had as plugins. */
export type BuiltinFeature = "textCodes" | "transitions" | "weather";

/** A project plugin entry (Tools ▸ Plugin Manager). */
export interface PluginEntry {
  id: number;
  key?: string;
  name?: string;
  builtin?: boolean;
  enabled?: boolean;
  /** Checked in the Plugin Manager — the runtime runs `on` plugins at boot. */
  on?: boolean;
  /** True for shells the RPG Maker import's plugin converter created: original
   *  credits + settings kept, generated code publishes them at atlas.rm. */
  rmImport?: boolean;
  code?: string;
  pluginId?: string;
  version?: string;
  author?: string;
  description?: string;
  dependencies?: string[];
  /** free-form author-declared parameter block. */
  params?: Record<string, any>;
}

/** A saved Script-command button (proj.commandPresets). */
export interface CommandPreset {
  id: number;
  name: string;
  code: string;
}

/** A custom character sprite/face definition (proj.customChars). Free-form:
 *  the shape is owned by js/assets.js registerCustomChars. */
export type CustomChar = Record<string, any>;

/** One embedded asset inside a saved project FILE (Phase 6): a library asset
 *  carried as a data URL so the file opens complete on another device. Never
 *  present in localStorage autosaves (stripped on save) or in the in-memory
 *  project (consumed into the device library on load). */
export interface EmbeddedAsset {
  type: string; // "characters" | "facesets" | "enemies" | "tilesets" | "pictures" | "audio"
  name: string;
  src: string; // data URL
  kind?: string; // audio role
  tags?: string[];
  meta?: Record<string, any>;
}

/** Project asset registry (proj.assets): tile overrides + external asset
 *  blobs. Free-form: owned by js/assets.js (tiles) and
 *  src/shared/asset-library.ts (external). */
export interface ProjectAssets {
  tiles: Record<string, any>;
  /** Project-owned 32×32 PNG data URLs appended after the 128 built-in icons. */
  icons: string[];
  /** How big characters are drawn, by picture key. Absent = 1, one tile wide. */
  charSizes?: Record<string, number>;
  /** File-save embedding only — see EmbeddedAsset. */
  external?: EmbeddedAsset[];
  [k: string]: any;
}

// ============================================================================
// RPG Maker import report (Project Compass, M1·D)
// ============================================================================

/** One line of the import report — a structured note the converters emit so
 *  nothing an MZ/MV project needed is ever dropped silently (locked decision
 *  6). `kind` says how it fared; `what`/`detail` are already written in the
 *  kid-friendly "what it was → what happened" voice the wizard renders. */
export interface ImportReportLine {
  area: string;
  kind: "converted" | "partial" | "skipped" | "todo";
  what: string;
  detail?: string;
  /** For aggregated lines ("the Luck stat — seen N times"). */
  count?: number;
  /** Raw MZ command/trait/effect code, when relevant. */
  code?: number;
}

/** Headline "what came along" counts, computed from the assembled project so
 *  the report can lead with good news before the caveats. */
export interface ImportReportSummary {
  maps: number;
  actors: number;
  skills: number;
  items: number;
  weapons: number;
  armors: number;
  enemies: number;
  troops: number;
  commonEvents: number;
  switches: number;
  variables: number;
  /** Pictures and sound files brought along from the project's own folders. */
  pictures?: number;
  sounds?: number;
}

/** One add-on (RPG Maker plugin) from `js/plugins.js`, with honest guidance
 *  (Project Compass, M5·A). RPG Maker plugin BEHAVIOR can't auto-convert (it
 *  talks to RPG Maker's insides), so the report names each one, keeps its
 *  settings, and says whether Atlas already does that. Since the plugin
 *  converter, each add-on also becomes an Atlas plugin shell (`converted`)
 *  carrying its author credit — but the original `.js` is still never
 *  executed. */
export interface ImportReportPlugin {
  /** The add-on's name as listed in plugins.js. */
  name: string;
  /** Was it switched ON in RPG Maker? */
  on: boolean;
  /** How many settings (parameters) it carried. */
  paramCount: number;
  /** How well Atlas covers what it did: `builtin` (already has it) · `partial`
   *  (something close) · `none` (doesn't, game still plays) · `unknown` (kept
   *  its settings, won't run). */
  verdict: "builtin" | "partial" | "none" | "unknown";
  /** One kid-friendly sentence: what it did → what Atlas offers. */
  advice: string;
  /** Where to look in Atlas ("Quests panel"), if any. */
  pointer?: string;
  /** The original author, as the plugin's own @author tag declared (plugin
   *  converter — credits always come along). Absent when it never said. */
  author?: string;
  /** True when the plugin converter carried this add-on into the Plugin
   *  Manager as an Atlas shell (settings + credits + inert source). */
  converted?: boolean;
}

/** The saved import report (Project Compass, M1·D). Stored on the project so
 *  it can be reopened any time from File ▸ Import Report. Additive + optional
 *  (FORMAT_VERSION stays 2); old projects simply have no `importReport`. */
export interface ImportReportDoc {
  /** Which RPG Maker format the project came from. */
  source: "mv" | "mz";
  /** When the import ran (Date.now()). */
  when: number;
  /** The imported game's title, for the report header. */
  gameTitle?: string;
  summary: ImportReportSummary;
  lines: ImportReportLine[];
  /** Add-ons (plugins) found in js/plugins.js, with guidance (M5·A). Optional
   *  + additive; absent on M1–M4 reports and projects with no plugins. */
  plugins?: ImportReportPlugin[];
}

// ============================================================================
// The whole project document
// ============================================================================

/** The whole project document (localStorage "rpgatlas_project" / .json file). */
export interface Project {
  meta: ProjectMeta;
  system: SystemData;
  plugins: PluginEntry[];
  quests: Quest[];
  customChars: CustomChar[];
  commandPresets: CommandPreset[];
  commonEvents: CommonEvent[];
  /** Reusable conversations and cutscenes, normalized at every load boundary. */
  dialogues: DialogueAsset[];
  /** Always present after migration (RA._migrateV0toV1 seeds a Default). */
  tilesets: Tileset[];
  /** 47-blob autotile groups (Phase 3 Stage D). Optional; absent = none. */
  autotiles?: Autotile[];
  /** Persisted tile stamps (Phase 8). Optional; absent = none. */
  stamps?: Stamp[];
  /** The author's own saved 3D pieces (Atlas Studio). Absent = none. */
  piecePresets?: PiecePreset[];
  /** Map-tree folders (Phase 8). Editor-only; absent = flat tree. */
  mapFolders?: MapFolder[];
  assets: ProjectAssets;
  /** Battle animations (Phase 5). Always present after the v2 migration. */
  animations: BattleAnimation[];
  actors: Actor[];
  classes: ClassDef[];
  skills: Skill[];
  states: StateDef[];
  items: Item[];
  weapons: Weapon[];
  armors: Armor[];
  /** Prefixes and suffixes for found gear (gear-parts.ts). Absent = not used. */
  gearParts?: PartRules;
  /** The author's own values for Database entries (custom-values.ts). Absent = none. */
  customValues?: CustomValue[];
  enemies: Enemy[];
  troops: Troop[];
  maps: GameMap[];
  /** Saved RPG Maker import report (Project Compass, M1·D). Present only on
   *  projects created by the MZ/MV importer; reopenable from File ▸ Import
   *  Report. Additive + optional (FORMAT_VERSION stays 2). */
  importReport?: ImportReportDoc;
}

// ============================================================================
// Runtime guards (load / import boundaries only)
// ============================================================================
//
// These are lightweight, hand-rolled (no dependency), and BEHAVIOR-FROZEN:
// they WARN on a shape today's code would still accept, and always pass the
// value through. They never throw and never reject — the engine/editor's own
// migration + `|| default` fallbacks remain the real tolerance. Their job is
// to surface a diagnostic when a loaded/imported document diverges from the
// schema, not to gate loading.

function warn(msg: string): void {
  // Match the codebase's console.warn diagnostics used elsewhere on load.
  try {
    console.warn("[schema] " + msg);
  } catch {
    /* console unavailable — ignore */
  }
}

/** Cheap structural check: is this plausibly an RPGAtlas project document?
 *  Mirrors the engine/editor gate (meta.engine is "rpgatlas" or "driftwood").
 *  Pure predicate — does not warn, does not mutate. */
export function isProjectLike(value: unknown): value is Project {
  if (!value || typeof value !== "object") return false;
  const meta = (value as any).meta;
  return (
    !!meta &&
    typeof meta === "object" &&
    (meta.engine === "rpgatlas" || meta.engine === "driftwood")
  );
}

/** Validate a just-loaded/imported project at the boundary. Returns the SAME
 *  object (pass-through) after emitting console warnings for any missing or
 *  malformed top-level collections. Never throws, never rejects — a project
 *  today's code accepts stays accepted. Call AFTER RA.migrateProject so
 *  backfilled fields are present.
 *
 *  `where` labels the boundary in warnings ("load", "import"). */
export function validateProject(value: unknown, where = "load"): Project {
  const tag = "(" + where + ") ";
  if (!isProjectLike(value)) {
    warn(tag + "value is not a recognizable project document");
    return value as Project;
  }
  const p = value as any;

  // Top-level arrays the engine iterates without existence checks in hot paths.
  const arrays = [
    "plugins",
    "quests",
    "customChars",
    "commandPresets",
    "commonEvents",
    "dialogues",
    "animations",
    "actors",
    "classes",
    "skills",
    "states",
    "items",
    "weapons",
    "armors",
    "enemies",
    "troops",
    "maps",
  ];
  for (const key of arrays) {
    if (p[key] != null && !Array.isArray(p[key])) {
      warn(tag + "expected `" + key + "` to be an array, got " + typeof p[key]);
    }
  }

  if (!p.system || typeof p.system !== "object") {
    warn(tag + "missing or malformed `system`");
  } else if (typeof p.system.title !== "string") {
    warn(tag + "expected `system.title` to be a string");
  }

  if (Array.isArray(p.maps)) {
    if (!p.maps.length) {
      warn(tag + "project has no maps");
    }
    for (const m of p.maps) {
      if (!m || typeof m !== "object") {
        warn(tag + "map entry is not an object");
        continue;
      }
      if (!m.layers || typeof m.layers !== "object") {
        warn(tag + "map " + m.id + " (" + m.name + ") has no layers");
      }
      if (!Array.isArray(m.events)) {
        warn(tag + "map " + m.id + " (" + m.name + ") events is not an array");
      }
    }
  }

  return p as Project;
}
