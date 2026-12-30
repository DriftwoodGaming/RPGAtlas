/* RPGAtlas — data.js
   Project schema, defaults, and the bundled sample game.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
"use strict";

const RA = {
  MAX_SWITCHES: 1000,
  MAX_VARIABLES: 1000,
  TRAIT_TYPES: [
    { v: "param", l: "Parameter modifier" },
    { v: "element", l: "Element resistance" },
    { v: "state", l: "State resistance" },
    { v: "skill", l: "Skill-type bonus" },
    { v: "equip", l: "Equipment permission" },
    { v: "special", l: "Special combat effect" },
  ],
  TRAIT_ELEMENTS: [
    { v: "physical", l: "Physical" },
    { v: "fire", l: "Fire" },
    { v: "ice", l: "Ice" },
    { v: "thunder", l: "Thunder" },
    { v: "poison", l: "Poison" },
    { v: "magic", l: "Other magic" },
  ],
  TRAIT_SPECIALS: [
    { v: "critChance", l: "Critical chance %" },
    { v: "mpCost", l: "MP cost %" },
    { v: "guardDamage", l: "Damage while guarding %" },
    { v: "damageTaken", l: "All damage taken %" },
    // Project Compass M3·A/B — MZ ex-params, sp-params, and battler flags.
    { v: "hitChance", l: "Hit chance %" },
    { v: "evadeChance", l: "Evade chance %" },
    { v: "critEvade", l: "Critical dodge %" },
    { v: "magicEvade", l: "Magic evade %" },
    { v: "magicReflect", l: "Magic bounce-back %" },
    { v: "counterAttack", l: "Counterattack %" },
    { v: "hpRegen", l: "HP regen per turn %" },
    { v: "mpRegen", l: "MP regen per turn %" },
    { v: "tpRegen", l: "TP gained per turn" },
    { v: "targetRate", l: "How often enemies aim here %" },
    { v: "guardEffect", l: "Guard strength %" },
    { v: "recovery", l: "Healing received %" },
    { v: "itemEffect", l: "Item healing received %" },
    { v: "tpCharge", l: "TP charged from damage %" },
    { v: "physDamage", l: "Physical damage taken %" },
    { v: "magicDamage", l: "Magic damage taken %" },
    { v: "floorDamage", l: "Floor damage taken %" },
    { v: "expRate", l: "EXP earned %" },
    { v: "attackSpeed", l: "Attack speed bonus" },
    { v: "attackTimes", l: "Extra attack hits % (100 = +1)" },
    { v: "lifeSteal", l: "Physical damage returned as HP %" },
    { v: "thorns", l: "Physical damage sent back to the attacker %" },
    { v: "attackSkill", l: "Attack uses a skill" },
    { v: "actionTimes", l: "Extra action chance %" },
    { v: "autoBattle", l: "Fights automatically" },
    { v: "guardFlag", l: "Always guarding" },
    { v: "substitute", l: "Covers weak allies" },
    { v: "preserveTp", l: "Keeps TP between battles" },
    // Project Compass M3·C — party abilities (any party member carrying one
    // grants it to the whole party, like RPG Maker's trait 64).
    { v: "encounterHalf", l: "Party: half as many random battles" },
    { v: "encounterNone", l: "Party: no random battles" },
    { v: "cancelSurprise", l: "Party: never surprised" },
    { v: "raisePreemptive", l: "Party: more first strikes" },
    { v: "goldDouble", l: "Party: double gold from battles" },
    { v: "dropDouble", l: "Party: double item drops" },
    // Post-1.1 — two-weapon fighting opens the hero's second weapon slot.
    { v: "dualWield", l: "Two-weapon fighting (second weapon slot)" },
    // Weapon Unleash and Armor Unleash (src/shared/unleash.ts).
    { v: "unleashChance", l: "Gear unleashes skills this often %" },
    { v: "unleashPower", l: "Strength of unleashed skills %" },
    // What only enemies do (src/engine/scenes/enemy-turn.ts).
    { v: "fallSkill", l: "Uses a skill as it falls" },
    { v: "riseAgain", l: "Gets up once after falling, with HP %" },
    { v: "splitChance", l: "Chance to split in two when hurt %" },
  ],
  // Default category names seeded into proj.system.types (the Database ▸ Types tab).
  WEAPON_TYPE_NAMES: ["Dagger", "Sword", "Axe", "Spear", "Bow", "Staff", "Wand", "Claw", "Club"],
  ARMOR_TYPE_NAMES: ["General Armor", "Magic Armor", "Light Armor", "Heavy Armor", "Shield"],
  EQUIP_TYPE_NAMES: ["Weapon", "Shield", "Head", "Body", "Accessory"],
  CURRENCY_TYPE_NAMES: ["Gold", "Gems", "Tokens"],
  ENEMY_CATEGORY_NAMES: ["Beast", "Undead", "Humanoid", "Dragon", "Elemental", "Plant", "Insect", "Sea Creature", "Slime", "Construct", "Demon", "Spirit"],
  ITEM_RARITY_NAMES: ["Common", "Uncommon", "Rare", "Epic", "Legendary"],
  // Elements and skill types keep a stable string key (referenced by skills,
  // class traits and the combat engine) plus an editable display name. Weapon,
  // armor and equipment types are referenced by numeric id like the other lists,
  // as are the planning lists (currencies, enemy categories, item rarities).
  defaultTypes() {
    return {
      elements: this.TRAIT_ELEMENTS.map((e) => ({ key: e.v, name: e.l })),
      skillTypes: [
        { key: "phys", name: "Physical" },
        { key: "magic", name: "Magical" },
        { key: "heal", name: "Heal" },
      ],
      weaponTypes: this.WEAPON_TYPE_NAMES.map((n, i) => ({ id: i + 1, name: n })),
      armorTypes: this.ARMOR_TYPE_NAMES.map((n, i) => ({ id: i + 1, name: n })),
      equipTypes: this.EQUIP_TYPE_NAMES.map((n, i) => ({ id: i + 1, name: n })),
      currencyTypes: this.CURRENCY_TYPE_NAMES.map((n, i) => ({ id: i + 1, name: n })),
      enemyCategories: this.ENEMY_CATEGORY_NAMES.map((n, i) => ({ id: i + 1, name: n })),
      itemRarities: this.ITEM_RARITY_NAMES.map((n, i) => ({ id: i + 1, name: n })),
    };
  },
  // Read one type list from a project, falling back to the defaults so older
  // saves (and the combat engine) keep working before a migration runs.
  typeList(p, kind) {
    const types = p && p.system && p.system.types;
    if (types && Array.isArray(types[kind]) && types[kind].length) return types[kind];
    return this.defaultTypes()[kind];
  },
  byId(arr, id) { return arr ? arr.find((e) => e && e.id === id) || null : null; },
  nextId(arr) { return arr.reduce((m, e) => Math.max(m, e.id), 0) + 1; },
  clone(o) { return JSON.parse(JSON.stringify(o)); },
  traitsOf(cls, type, key) {
    return ((cls && cls.traits) || []).filter((t) =>
      t && t.type === type && (key == null || String(t.key) === String(key)));
  },
  traitRate(cls, type, key, fallback) {
    const list = this.traitsOf(cls, type, key);
    if (!list.length) return fallback == null ? 1 : fallback;
    return list.reduce((rate, t) => rate * Math.max(0, Number(t.value) || 0) / 100, 1);
  },
  traitSum(cls, type, key, fallback) {
    const list = this.traitsOf(cls, type, key);
    if (!list.length) return fallback == null ? 0 : fallback;
    return list.reduce((sum, t) => sum + (Number(t.value) || 0), 0);
  },
  canEquip(cls, kind, itemId) {
    if (!itemId) return true;
    const rules = this.traitsOf(cls, "equip", kind);
    return !rules.length || rules.some((t) => Number(t.value) === Number(itemId));
  },
  elementOfSkill(skill) {
    if (skill && skill.element) return skill.element;
    if (!skill || skill.type === "phys") return "physical";
    const name = String(skill.name || "").toLowerCase();
    if (name.includes("fire") || name.includes("ember")) return "fire";
    if (name.includes("ice")) return "ice";
    if (name.includes("thunder") || name.includes("static")) return "thunder";
    if (name.includes("venom") || name.includes("spore") || skill.stateId === 1) return "poison";
    return "magic";
  },
  // copyright-safe font stacks offered by the System tab (generic CSS families only)
  FONTS: [
    { v: '"Segoe UI", system-ui, sans-serif', l: "Default (system sans)" },
    { v: 'Georgia, "Times New Roman", serif', l: "Serif (Georgia)" },
    { v: '"Palatino Linotype", Palatino, "Book Antiqua", serif', l: "Book serif (Palatino)" },
    { v: '"Trebuchet MS", Verdana, sans-serif', l: "Rounded sans (Trebuchet)" },
    { v: 'Consolas, "Courier New", monospace', l: "Monospace (Consolas)" },
    { v: '"Comic Sans MS", "Segoe Print", cursive', l: "Casual (Comic Sans)" },
    { v: '"Arial Black", Impact, sans-serif', l: "Display (Arial Black)" },
    { v: 'fantasy', l: "Fantasy (browser pick)" },
  ],
  DEFAULT_WINDOW_COLOR: "#12182e",
  normalizeWindowColor(value) {
    const raw = String(value == null ? "" : value).trim();
    const short = /^#([0-9a-f]{3})$/i.exec(raw);
    if (short) {
      return ("#" + short[1].split("").map((c) => c + c).join("")).toLowerCase();
    }
    return /^#[0-9a-f]{6}$/i.test(raw) ? raw.toLowerCase() : this.DEFAULT_WINDOW_COLOR;
  },
  windowColorPalette(value) {
    const hex = this.normalizeWindowColor(value);
    const rgb = [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
    ];
    const scaled = (factor) => rgb
      .map((channel) => Math.max(0, Math.min(255, Math.round(channel * factor))))
      .join(", ");
    return {
      hex,
      top: scaled(1),
      bottom: scaled(0.6),
      nameTop: scaled(1.55),
      nameBottom: scaled(0.78),
    };
  },
  HUD_THEMES: {
    atlas: { preset: "atlas", panel: "#101426", border: "#c8d4f0", text: "#eef1fa", accent: "#ffd86a", muted: "#9adcff" },
    parchment: { preset: "parchment", panel: "#3b2b1f", border: "#d7b77a", text: "#fff2cf", accent: "#f0c96a", muted: "#cbb995" },
    neon: { preset: "neon", panel: "#071522", border: "#39e7ff", text: "#e8fbff", accent: "#ff4fd8", muted: "#72f1b8" },
  },
  defaultHudDesign() {
    return {
      enabled: true,
      widgets: [
        { id: "minimap", type: "minimap", x: 78, y: 2, w: 20, h: 26, visible: true, label: "" },
        { id: "quests", type: "quests", x: 69, y: 30, w: 29, h: 32, visible: true, label: "", questLimit: 3 },
      ],
      messageWindow: { enabled: false, x: 4, y: 70, w: 92, h: 25, padding: 14, textAlign: "left" },
      theme: Object.assign({}, RA.HUD_THEMES.atlas),
    };
  },
  normalizeHudDesign(value) {
    const base = RA.defaultHudDesign();
    const src = value && typeof value === "object" ? value : {};
    const clampNum = (n, lo, hi, fallback) => {
      n = Number(n);
      return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
    };
    const validTypes = ["minimap", "quests", "text", "gauge", "menu"];
    const validBindings = ["none", "variable", "switch", "gold", "actorHp", "actorMp", "actorTp", "actorLevel", "steps", "mapName"];
    const widgets = Array.isArray(src.widgets) ? src.widgets : base.widgets;
    base.enabled = src.enabled !== false;
    base.widgets = widgets.filter((w) => w && validTypes.includes(w.type)).slice(0, 32).map((w, i) => ({
      id: String(w.id || (w.type + "-" + (i + 1))).replace(/[^a-z0-9_-]/gi, "-").slice(0, 48),
      type: w.type,
      x: clampNum(w.x, 0, 98, 2), y: clampNum(w.y, 0, 98, 2),
      w: clampNum(w.w, 4, 100, w.type === "minimap" ? 20 : 28),
      h: clampNum(w.h, 4, 100, w.type === "minimap" ? 26 : 18),
      visible: w.visible !== false,
      label: String(w.label || "").slice(0, 80),
      text: String(w.text || "").slice(0, 500),
      binding: validBindings.includes(w.binding) ? w.binding : "none",
      bindingId: Math.max(0, Math.floor(Number(w.bindingId) || 0)),
      max: Math.max(1, Number(w.max) || 100),
      color: /^#[0-9a-f]{6}$/i.test(w.color || "") ? String(w.color).toLowerCase() : "#6aa6ff",
      questLimit: Math.max(1, Math.min(10, Math.floor(Number(w.questLimit) || 3))),
      menuItems: Array.isArray(w.menuItems) ? w.menuItems.slice(0, 12).filter((item) => item && item.label).map((item) => ({
        label: String(item.label).slice(0, 80),
        action: item.action === "commonEvent" ? "commonEvent" : "menu",
        commonEventId: Math.max(0, Math.floor(Number(item.commonEventId) || 0)),
      })) : [],
    }));
    const msg = src.messageWindow && typeof src.messageWindow === "object" ? src.messageWindow : {};
    base.messageWindow = {
      enabled: msg.enabled === true,
      x: clampNum(msg.x, 0, 98, 4), y: clampNum(msg.y, 0, 98, 70),
      w: clampNum(msg.w, 20, 100, 92), h: clampNum(msg.h, 10, 100, 25),
      padding: clampNum(msg.padding, 0, 48, 14),
      textAlign: ["left", "center", "right"].includes(msg.textAlign) ? msg.textAlign : "left",
    };
    const theme = src.theme && typeof src.theme === "object" ? src.theme : {};
    const named = RA.HUD_THEMES[theme.preset] || RA.HUD_THEMES.atlas;
    const color = (key) => /^#[0-9a-f]{6}$/i.test(theme[key] || "") ? String(theme[key]).toLowerCase() : named[key];
    base.theme = { preset: String(theme.preset || named.preset), panel: color("panel"), border: color("border"), text: color("text"), accent: color("accent"), muted: color("muted") };
    return base;
  },
  // logical UI sounds the engine plays; each maps to any procedural SE name
  SYSTEM_SOUNDS: [
    { key: "cursor", label: "Cursor move", def: "cursor" },
    { key: "ok", label: "Confirm / OK", def: "ok" },
    { key: "cancel", label: "Cancel", def: "cancel" },
    { key: "buzzer", label: "Buzzer (invalid)", def: "buzzer" },
    { key: "menu", label: "Open the menu", def: "open" },
    { key: "equip", label: "Put on gear", def: "equip" },
    { key: "shop", label: "Buy / sell", def: "coin" },
    { key: "heal", label: "Use recovery item", def: "heal" },
    { key: "save", label: "Save / load game", def: "save" },
    { key: "encounter", label: "Battle start", def: "encounter" },
    { key: "escape", label: "Escape battle", def: "escape" },
    { key: "miss", label: "Attack misses", def: "miss" },
    { key: "enemydown", label: "Enemy defeated", def: "enemydown" },
    { key: "allydown", label: "Party member falls", def: "allydown" },
    { key: "victory", label: "Battle won", def: "victory" },
    { key: "levelup", label: "Level up", def: "levelup" },
    { key: "gameover", label: "Game over", def: "gameover" },
  ],
  defaultSounds() {
    const o = {};
    for (const s of this.SYSTEM_SOUNDS) o[s.key] = s.def;
    return o;
  },
  defaultMusic() { return { title: "title", battle: "battle" }; },
  // Some moments used to share one sound and now have their own. A project that had chosen
  // its own sound for the shared one keeps hearing it in both places; one that never
  // touched it gets the new defaults.
  splitSystemSounds(sounds) {
    const s = Object.assign({}, sounds);
    if (s.shop == null && s.equip === "item") delete s.equip;
    if (s.shop == null && s.equip) s.shop = s.equip;
    if (s.menu == null && s.ok && s.ok !== "ok") s.menu = s.ok;
    if (s.victory == null && s.levelup && s.levelup !== "levelup") s.victory = s.levelup;
    return s;
  },
  // Online multiplayer settings (Project Beacon MP7·A). Additive + inert at its
  // default: `enabled:false` keeps `multiplayerEnabled()` false, so a project
  // that never opts in renders byte-identically (no "Play Together" title entry,
  // no wire activity). `relayUrl:""` means "use the built-in Driftwood relay".
  // `chatMode` follows D4: emotes + author presets are always on; free text is
  // OFF by default and only enabled deliberately. `spawns` maps a mapId to where
  // joining players appear on that map (blank ⇒ the project start position).
  DEFAULT_MAX_PLAYERS: 4,
  MP_CHAT_MODES: ["off", "presets", "text"],
  defaultMultiplayer() {
    return { enabled: false, maxPlayers: RA.DEFAULT_MAX_PLAYERS, relayUrl: "", chatMode: "off", presets: [], spawns: {} };
  },
  // Validate/clamp a multiplayer blob to the default shape. Idempotent, so it is
  // safe to run at every load boundary (migrateProject). Unknown fields are
  // dropped; every field falls back to its inert default.
  normalizeMultiplayer(value) {
    const base = RA.defaultMultiplayer();
    const src = value && typeof value === "object" ? value : {};
    base.enabled = src.enabled === true;
    base.maxPlayers = Math.max(2, Math.min(16, Math.floor(Number(src.maxPlayers) || RA.DEFAULT_MAX_PLAYERS)));
    base.relayUrl = typeof src.relayUrl === "string" ? src.relayUrl.slice(0, 256) : "";
    base.chatMode = RA.MP_CHAT_MODES.includes(src.chatMode) ? src.chatMode : "off";
    base.presets = Array.isArray(src.presets)
      ? src.presets.map((s) => String(s == null ? "" : s).trim().slice(0, 60)).filter(Boolean).slice(0, 24)
      : [];
    base.spawns = {};
    const spawns = src.spawns && typeof src.spawns === "object" ? src.spawns : {};
    const DIRS = ["down", "left", "right", "up"];
    for (const key of Object.keys(spawns)) {
      const id = Math.floor(Number(key));
      const sp = spawns[key];
      if (!Number.isInteger(id) || id < 0 || !sp || typeof sp !== "object") continue;
      base.spawns[id] = {
        x: Math.max(0, Math.min(999, Math.floor(Number(sp.x) || 0))),
        y: Math.max(0, Math.min(999, Math.floor(Number(sp.y) || 0))),
        dir: DIRS.includes(sp.dir) ? sp.dir : "down",
      };
    }
    return base;
  },
  // An enemy fought right on the map. What it is like there is in src/shared/map-foe.ts;
  // the shape of this record is ActionCombat in src/shared/schema.ts.
  defaultActionCombat() {
    return { enabled: false, enemyId: 0 };
  },
  // Until version 2.12 a page listed plain numbers: touch damage, "chase" and so on.
  // They become the nearest settings of today, so older games play on as they did.
  convertActionCombat(page) {
    const old = page.combat && typeof page.combat === "object" ? page.combat : {}, num = (v) => Math.max(0, Number(v) || 0);
    const out = { enabled: !!old.enabled, enemyId: Number(old.enemyId) || 0 };
    for (const key of ["own", "rewards", "gone", "back", "defeatSwitch", "runs"]) if (old[key] !== undefined) out[key] = old[key];
    if (["A", "B", "C", "D"].includes(old.defeatSelfSwitch)) out.defeatSelfSwitch = old.defeatSelfSwitch;
    const was = ["ai", "touchDamage", "knockbackTiles", "invulnFrames", "hp"].some((k) => Object.prototype.hasOwnProperty.call(old, k));
    if (!was || !out.enabled || out.own) return out;
    const hurts = num(old.touchDamage), range = num(page.chaseRange) || 5, roams = page.moveType === "random" || page.moveType === "chase";
    // An enemy saved before there was a choice went after the player if it could hurt them.
    const chases = old.ai === "chase" || page.moveType === "chase" || (old.ai === undefined && page.moveType === "random" && hurts > 0);
    out.own = {
      kind: "wanderer", idle: roams ? "wander" : "stand", fight: chases ? "chase" : "ignore", touch: hurts > 0, damage: hurts,
      sight: old.ai === "chase" ? 5 : range, walls: false, leash: num(page.maxDistance), roam: num(page.maxDistance) || 8,
      push: old.knockbackTiles === undefined ? 1 : num(old.knockbackTiles), solid: old.invulnFrames === undefined ? 24 : num(old.invulnFrames), hp: num(old.hp),
    };
    return out;
  },
  defaultCommonEvent() {
    return {
      id: 0,
      name: "Common Event",
      trigger: "none",
      switchId: 0,
      commands: [],
    };
  },
  defaultDialogue() {
    return {
      id: 0,
      name: "New Dialogue",
      description: "",
      startNodeId: 1,
      speakers: [],
      nodes: [{
        id: 1,
        kind: "line",
        speakerId: 0,
        portrait: "",
        voice: "",
        text: "New dialogue line.",
        key: "",
        nextId: 0,
      }],
    };
  },
  normalizeDialogue(dialogue, index) {
    const src = dialogue && typeof dialogue === "object" ? dialogue : {};
    const next = Object.assign(RA.defaultDialogue(), src);
    next.id = Number(next.id) || (Number(index) || 0) + 1;
    next.name = String(next.name || "Dialogue");
    next.description = String(next.description || "");
    next.speakers = Array.isArray(next.speakers)
      ? next.speakers.filter((speaker) => speaker && typeof speaker === "object").map((speaker, speakerIndex) => ({
          id: Number(speaker.id) || speakerIndex + 1,
          name: String(speaker.name || "Speaker"),
          portrait: String(speaker.portrait || ""),
        }))
      : [];
    // The topic pool `hub` nodes draw from. Absent for every dialogue
    // authored before topics existed, and dropped again when empty so those
    // projects keep their exact previous shape.
    next.topics = Array.isArray(next.topics)
      ? next.topics.filter((topic) => topic && typeof topic === "object").map((topic, topicIndex) => {
          const normalized = {
            id: Number(topic.id) || topicIndex + 1,
            text: String(topic.text || "Topic"),
            key: String(topic.key || ""),
            nextId: Math.max(0, Number(topic.nextId) || 0),
          };
          const priority = Number(topic.priority) || 0;
          if (priority) normalized.priority = priority;
          if (topic.once) normalized.once = true;
          if (topic.condition && typeof topic.condition === "object") normalized.condition = topic.condition;
          return normalized;
        })
      : [];
    // Topic ids must be unique: "ask once" is remembered per id, so two
    // topics sharing one would retire each other. Keep the first claimant of
    // an id and hand any duplicate the lowest free number.
    const topicIds = new Set();
    let freeTopicId = 1;
    for (const topic of next.topics) {
      if (topicIds.has(topic.id)) {
        while (topicIds.has(freeTopicId)) freeTopicId++;
        topic.id = freeTopicId;
      }
      topicIds.add(topic.id);
    }
    if (!next.topics.length) delete next.topics;
    next.nodes = Array.isArray(next.nodes)
      ? next.nodes.filter((node) => node && typeof node === "object").map((node, nodeIndex) => {
          const kind = ["line", "choice", "cutscene", "hub"].includes(node.kind) ? node.kind : "line";
          const normalized = Object.assign({
            id: nodeIndex + 1,
            kind,
            speakerId: 0,
            portrait: "",
            voice: "",
            text: "",
            key: "",
            nextId: 0,
          }, node, { kind });
          normalized.id = Number(normalized.id) || nodeIndex + 1;
          normalized.speakerId = Math.max(0, Number(normalized.speakerId) || 0);
          normalized.nextId = Math.max(0, Number(normalized.nextId) || 0);
          normalized.portrait = String(normalized.portrait || "");
          normalized.voice = String(normalized.voice || "");
          normalized.text = String(normalized.text || "");
          normalized.key = String(normalized.key || "");
          if (!normalized.condition || typeof normalized.condition !== "object") delete normalized.condition;
          if (kind === "choice") {
            normalized.options = Array.isArray(normalized.options)
              ? normalized.options.filter((option) => option && typeof option === "object").map((option) => {
                  const opt = {
                    text: String(option.text || "Choice"),
                    key: String(option.key || ""),
                    nextId: Math.max(0, Number(option.nextId) || 0),
                  };
                  // Per-option show condition; absent on every pre-upgrade
                  // option, so those keep their exact three-field shape.
                  if (option.condition && typeof option.condition === "object") opt.condition = option.condition;
                  return opt;
                })
              : [];
          } else if (kind === "hub") {
            normalized.exitText = normalized.exitText == null ? "Leave" : String(normalized.exitText);
            normalized.includeIds = Array.isArray(normalized.includeIds)
              ? normalized.includeIds.map((id) => Number(id) || 0).filter((id) => id > 0)
              : [];
            normalized.maxTopics = Math.max(0, Number(normalized.maxTopics) || 0);
            delete normalized.options;
          } else if (kind === "cutscene") {
            normalized.label = String(normalized.label || "Cutscene commands");
            normalized.commands = Array.isArray(normalized.commands) ? normalized.commands : [];
          }
          return normalized;
        })
      : [];
    if (!next.nodes.length) next.nodes = RA.defaultDialogue().nodes;
    const ids = new Set(next.nodes.map((node) => node.id));
    next.startNodeId = ids.has(Number(next.startNodeId)) ? Number(next.startNodeId) : next.nodes[0].id;
    return next;
  },
  commonEventEnabled(commonEvent, switches) {
    if (!commonEvent) return false;
    return !commonEvent.switchId || !!(switches && switches[commonEvent.switchId]);
  },
  // --- Input system (keyboard + gamepad bindings, remappable) ---
  // Generic positional gamepad button names, in W3C "Standard Gamepad" index order (0..15).
  PAD_BUTTONS: [
    "face_south", "face_east", "face_west", "face_north",
    "bumper_l", "bumper_r", "trigger_l", "trigger_r",
    "select", "start", "stick_l", "stick_r",
    "dpad_up", "dpad_down", "dpad_left", "dpad_right",
  ],
  // Logical input actions the engine + menus consume.
  INPUT_ACTIONS: [
    { key: "up", label: "Up" },
    { key: "down", label: "Down" },
    { key: "left", label: "Left" },
    { key: "right", label: "Right" },
    { key: "ok", label: "Confirm" },
    { key: "cancel", label: "Cancel" },
    { key: "dash", label: "Dash" },
    { key: "attack", label: "Attack" },
    { key: "hud", label: "Minimap / HUD" },
    { key: "pagePrev", label: "Previous Hero / Tab" },
    { key: "pageNext", label: "Next Hero / Tab" },
    { key: "guard", label: "Guard", combat: true },
    { key: "dodge", label: "Dodge", combat: true },
    { key: "quick1", label: "Quick Slot 1", combat: true },
    { key: "quick2", label: "Quick Slot 2", combat: true },
    { key: "quick3", label: "Quick Slot 3", combat: true },
    { key: "quick4", label: "Quick Slot 4", combat: true },
    { key: "switchHero", label: "Change Hero", combat: true },
  ],
  // Added after games were already saving their own controls. Until someone binds
  // them on purpose, they give way to any action that already uses the key.
  INPUT_YIELDING: ["pagePrev", "pageNext", "guard", "dodge", "quick1", "quick2", "quick3", "quick4", "switchHero"],
  // Default bindings. keyboard = arrays of KeyboardEvent.code; gamepad = arrays of PAD_BUTTONS
  // names. Attack keeps F for older players and J for the previous remappable-action default.
  defaultInput() {
    return {
      keyboard: {
        up: ["ArrowUp", "KeyW"], down: ["ArrowDown", "KeyS"],
        left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"],
        ok: ["KeyZ", "Enter", "Space"], cancel: ["KeyX", "Escape"],
        dash: ["ShiftLeft", "ShiftRight"], attack: ["KeyF", "KeyJ"],
        hud: ["KeyM"],
        pagePrev: ["KeyQ", "PageUp"], pageNext: ["KeyE", "PageDown"],
        guard: ["KeyC", "KeyK"], dodge: ["KeyV", "KeyL"], switchHero: ["KeyR"],
        quick1: ["Digit1"], quick2: ["Digit2"], quick3: ["Digit3"], quick4: ["Digit4"],
      },
      gamepad: {
        // Directions bind both the D-Pad and the left stick (the poller synthesizes
        // lstick_* names from the stick axes) so each is a visible, editable binding.
        up: ["dpad_up", "lstick_up"], down: ["dpad_down", "lstick_down"],
        left: ["dpad_left", "lstick_left"], right: ["dpad_right", "lstick_right"],
        ok: ["face_south"], cancel: ["face_east"], dash: ["face_west"], attack: ["face_north"],
        hud: ["select"],
        pagePrev: ["bumper_l"], pageNext: ["bumper_r"],
        // On the map the bumpers choose a quick slot and use it, so the slots need no buttons.
        guard: ["trigger_l"], dodge: ["trigger_r"], switchHero: ["stick_r"],
        quick1: [], quick2: [], quick3: [], quick4: [],
      },
      stickDeadzone: 0.5,
    };
  },
  // Merge a player's override bindings over project (author) defaults, falling back to engine
  // defaults for any missing action. Pure (returns a fresh deep copy); used by the runtime at
  // boot and by the headless test.
  mergeInputBindings(projInput, override) {
    const di = this.defaultInput();
    const pick = (dev, key) =>
      projInput && projInput[dev] && Array.isArray(projInput[dev][key])
        ? projInput[dev][key]
        : di[dev][key];
    const out = { keyboard: {}, gamepad: {}, stickDeadzone: di.stickDeadzone };
    if (projInput && projInput.stickDeadzone != null) out.stickDeadzone = projInput.stickDeadzone;
    for (const a of this.INPUT_ACTIONS) {
      out.keyboard[a.key] = pick("keyboard", a.key).slice();
      out.gamepad[a.key] = pick("gamepad", a.key).slice();
    }
    if (override) {
      for (const dev of ["keyboard", "gamepad"]) {
        if (!override[dev]) continue;
        for (const a of this.INPUT_ACTIONS) {
          if (Array.isArray(override[dev][a.key])) out[dev][a.key] = override[dev][a.key].slice();
        }
      }
      if (override.stickDeadzone != null) out.stickDeadzone = override.stickDeadzone;
    }
    for (const dev of ["keyboard", "gamepad"]) {
      for (const key of this.INPUT_YIELDING) {
        out[dev][key] = out[dev][key].filter((code) =>
          !this.INPUT_ACTIONS.some((a) => a.key !== key && out[dev][a.key].includes(code)));
      }
    }
    return out;
  },
  // Returns the action a key/button is already bound to on a device, or null. Ignores
  // `exceptAction` so re-binding an action onto a code it already owns isn't a conflict.
  inputConflict(bindings, device, code, exceptAction) {
    const dev = bindings && bindings[device];
    if (!dev) return null;
    for (const a of this.INPUT_ACTIONS) {
      if (a.key === exceptAction) continue;
      if (Array.isArray(dev[a.key]) && dev[a.key].indexOf(code) !== -1) return a.key;
    }
    return null;
  },
  // Actions that must never be left with no binding on a device, or the player could lock
  // themselves out of the menus these drive (Confirm/Cancel). The rebinder enforces it per device.
  INPUT_CRITICAL: ["ok", "cancel"],
  // Human-readable labels for raw key/button codes. Verbose form for menus/lists
  // ("Up Arrow", "Face Down (A)", KeyZ -> "Z"). These live in RA (not input.js) so the editor
  // -- which never loads runtime/input.js -- and the runtime share one source. input.js
  // delegates label formatting here lazily (RA exists by the time any input function runs).
  KB_LABELS: {
    ArrowUp: "Up Arrow", ArrowDown: "Down Arrow", ArrowLeft: "Left Arrow", ArrowRight: "Right Arrow",
    Enter: "Enter", Space: "Space", Escape: "Esc", Tab: "Tab", Backspace: "Backspace",
    ShiftLeft: "L-Shift", ShiftRight: "R-Shift", ControlLeft: "L-Ctrl", ControlRight: "R-Ctrl",
    AltLeft: "L-Alt", AltRight: "R-Alt", PageUp: "Page Up", PageDown: "Page Down",
  },
  PAD_LABELS: {
    face_south: "Face Down (A)", face_east: "Face Right (B)", face_west: "Face Left (X)", face_north: "Face Up (Y)",
    bumper_l: "L Bumper", bumper_r: "R Bumper", trigger_l: "L Trigger", trigger_r: "R Trigger",
    select: "Select", start: "Start", stick_l: "L Stick (click)", stick_r: "R Stick (click)",
    dpad_up: "D-Pad Up", dpad_down: "D-Pad Down", dpad_left: "D-Pad Left", dpad_right: "D-Pad Right",
    lstick_up: "L-Stick Up", lstick_down: "L-Stick Down", lstick_left: "L-Stick Left", lstick_right: "L-Stick Right",
  },
  // Controller "families". Bindings are stored by POSITION (face_south = W3C Standard Gamepad
  // index 0) on every controller; family only changes how a code is DRAWN/LABELLED. PAD_LABELS /
  // GLYPH_TEXT above are the Xbox (default) set; the tables below hold only the codes that differ.
  PAD_FAMILIES: [
    { key: "xbox", label: "Xbox" },
    { key: "ps", label: "PlayStation" },
    { key: "switch", label: "Nintendo Switch" },
  ],
  // Verbose label overrides per family (menus/lists). Xbox omitted -> falls back to PAD_LABELS.
  FAMILY_PAD_LABELS: {
    ps: {
      face_south: "Cross", face_east: "Circle", face_west: "Square", face_north: "Triangle",
      bumper_l: "L1", bumper_r: "R1", trigger_l: "L2", trigger_r: "R2",
      select: "Share", start: "Options", stick_l: "L3 (click)", stick_r: "R3 (click)",
    },
    switch: {
      face_south: "B Button", face_east: "A Button", face_west: "Y Button", face_north: "X Button",
      bumper_l: "L", bumper_r: "R", trigger_l: "ZL", trigger_r: "ZR",
      select: "Minus (−)", start: "Plus (+)",
    },
  },
  // Compact glyph-token overrides per family (drawn inside a chip). Xbox omitted -> GLYPH_TEXT.
  FAMILY_GLYPH_TEXT: {
    ps: {
      face_south: "✕", face_east: "○", face_west: "▢", face_north: "△",
      bumper_l: "L1", bumper_r: "R1", trigger_l: "L2", trigger_r: "R2",
    },
    switch: {
      face_south: "B", face_east: "A", face_west: "Y", face_north: "X",
      bumper_l: "L", bumper_r: "R", trigger_l: "ZL", trigger_r: "ZR",
      select: "−", start: "+",
    },
  },
  codeLabel(device, code, family) {
    if (device === "gamepad") {
      const fam = family && family !== "xbox" ? this.FAMILY_PAD_LABELS[family] : null;
      if (fam && fam[code]) return fam[code];
      return this.PAD_LABELS[code] || code;
    }
    if (this.KB_LABELS[code]) return this.KB_LABELS[code];
    if (/^Key.$/.test(code)) return code.slice(3); // KeyZ -> Z
    if (/^Digit.$/.test(code)) return code.slice(5); // Digit1 -> 1
    if (/^Numpad/.test(code)) return "Num " + code.slice(6);
    return code;
  },
  // Compact token for DRAWING a glyph chip (button icon / keycap), distinct from the verbose
  // codeLabel above. Keyboard/gamepad code namespaces don't collide, so one flat map keys both.
  GLYPH_TEXT: {
    face_south: "A", face_east: "B", face_west: "X", face_north: "Y",
    bumper_l: "LB", bumper_r: "RB", trigger_l: "LT", trigger_r: "RT",
    select: "⧉", start: "≡", stick_l: "L3", stick_r: "R3",
    dpad_up: "↑", dpad_down: "↓", dpad_left: "←", dpad_right: "→",
    lstick_up: "↑", lstick_down: "↓", lstick_left: "←", lstick_right: "→",
    ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
    Space: "␣", Enter: "↵", Escape: "Esc", Backspace: "⌫", Tab: "⇥",
    ShiftLeft: "⇧", ShiftRight: "⇧", ControlLeft: "Ctrl", ControlRight: "Ctrl",
    AltLeft: "Alt", AltRight: "Alt", PageUp: "PgUp", PageDown: "PgDn",
  },
  glyphText(device, code, family) {
    if (device === "gamepad" && family && family !== "xbox") {
      const fov = this.FAMILY_GLYPH_TEXT[family];
      if (fov && fov[code]) return fov[code];
    }
    if (this.GLYPH_TEXT[code]) return this.GLYPH_TEXT[code];
    if (device === "keyboard") {
      if (/^Key.$/.test(code)) return code.slice(3);
      if (/^Digit.$/.test(code)) return code.slice(5);
      if (/^Numpad(.+)$/.test(code)) return code.slice(6);
    }
    return this.codeLabel(device, code, family);
  },
  // Drawing category for a button/key code, so the glyph renderer can pick a SHAPE (d-pad cross,
  // analog-stick ring, key-cap pill...) instead of just a text token. Direction (up/down/left/
  // right) is parsed from the code suffix by the renderer.
  glyphShape(code) {
    if (/^face_/.test(code)) return "face";
    if (/^dpad_/.test(code)) return "dpad";
    if (/^[lr]stick_(up|down|left|right)$/.test(code)) return "stick";
    if (code === "stick_l" || code === "stick_r") return "stick_click";
    return "pill"; // bumpers, triggers, start/select, all keyboard codes
  },
  // Classify a connected gamepad by its Gamepad.id string -> controller family. Pure (no
  // navigator access) so it's unit-testable; runtime/input.js feeds it the live pad id.
  padFamilyFromId(id) {
    const s = String(id || "").toLowerCase();
    if (/(054c|dualsense|dualshock|playstation)/.test(s)) return "ps";
    if (/(057e|pro controller|joy-?con|nintendo|switch)/.test(s)) return "switch";
    return "xbox"; // Xbox / XInput / unknown all use the Xbox positional set
  },
  // ---- the built-in monsters -----------------------------------------------
  // Skills, enemies and troops that name each other, their states and their
  // animations in plain words; monsterLibrary() turns the names into ids. The first
  // skills, enemies and troops are the starter game's own (DataDefaults below). A
  // row's place decides its id, so new rows go at the END of a list.
  //
  // Skills: name, icon (a number, or the name of the state whose icon it borrows),
  // type, power, MP cost, scope, animation, colour, what players read, and the rest
  // (state: [name, chance], element, hits, critical...). `share` is how much of an
  // ordinary hit each blow does: less for skills that hit everybody or several times.
  MONSTER_SKILL_ROWS: [
    ["Bite", "Bleed", "phys", 12, 2, "enemy", "Snapping Jaws", "#f0e0d0", "A hungry bite that can leave a bleeding wound.", { state: ["Bleed", 25] }],
    ["Raking Claws", 19, "phys", 4, 4, "enemy", "Raking Paws", "#f0c0a0", "Two quick swipes.", { hits: 2, share: 0.62 }],
    ["Pounce", "Knocked Down", "phys", 16, 5, "enemy", "Claw Swipe", "#e8c080", "Jumps on somebody and can knock them off their feet.", { state: ["Knocked Down", 30] }],
    ["Tail Sweep", 16, "phys", 8, 7, "enemies", "Heavy Blow", "#c8d0a0", "A swinging tail that hits everybody.", { share: 0.6 }],
    ["Gore", "Cracked Armor", "phys", 28, 6, "enemy", "Stab", "#e0a070", "Horns or tusks that go right through armor.", { state: ["Cracked Armor", 45] }],
    ["Stampede", 62, "phys", 14, 9, "enemies", "Earthquake", "#c89868", "Runs everybody over.", { share: 0.6 }],
    ["Crushing Shell", "Slowed", "phys", 24, 5, "enemy", "Falling Boulder", "#8aa088", "Drops its whole weight on somebody.", { state: ["Slowed", 40] }],
    ["Pincer Snip", 4, "phys", 18, 3, "enemy", "Cross Cut", "#f08050", "Two sharp pincers that snap shut.", { critical: true }],
    ["Poison Stinger", "Deadly Poison", "phys", 16, 5, "enemy", "Poison Fang", "#8ac040", "A sting with strong poison in it.", { element: "poison", state: ["Deadly Poison", 35] }],
    ["Dive Attack", 5, "phys", 30, 6, "enemy", "Gale Slash", "#a0d0f0", "Falls out of the sky, beak first."],
    ["Sticky Tongue", "Slowed", "phys", 10, 3, "enemy", "Splash", "#f090a0", "A long tongue that won't let go.", { state: ["Slowed", 60] }],
    ["Needle Storm", "Thorn Armor", "phys", 10, 7, "enemies", "Fan of Knives", "#a0d070", "Needles fly in every direction.", { share: 0.6 }],
    ["Feeding Frenzy", 34, "phys", 2, 8, "enemy", "Hundred Cuts", "#80d0e8", "Four fast bites.", { hits: 4, share: 0.38 }],
    ["Body Slam", 16, "phys", 30, 7, "enemy", "Hammer Slam", "#e0c090", "Throws its whole body at somebody."],
    ["Big Club", "Dizzy", "phys", 32, 8, "enemy", "Hammer Slam", "#d0a060", "A blow that makes your ears ring.", { state: ["Dizzy", 45] }],
    ["Axe Whirl", 6, "phys", 18, 9, "enemies", "Spinning Blade", "#e8a080", "Spins around with a heavy axe.", { share: 0.6 }],
    ["Cheap Shot", "Blind", "phys", 14, 4, "enemy", "Throwing Stars", "#d0c0a0", "A handful of dirt, then a kick.", { state: ["Blind", 45] }],
    ["Soul Reap", 6, "phys", 30, 10, "enemy", "Reaper's Scythe", "#a090d8", "A scythe that cuts more than cloth.", { element: "magic", state: ["Doom", 20] }],
    ["Phantom Blades", 73, "phys", 6, 9, "enemy", "Rain of Cursed Swords", "#a090f8", "Three swords that nobody is holding.", { hits: 3, share: 0.45 }],
    ["Toxic Spit", "Poison", "magic", 14, 4, "enemy", "Venom Shot", "#90c040", "A ball of poison, right on target.", { element: "poison", state: ["Poison", 60] }],
    ["Acid Spray", "Acid", "magic", 12, 9, "enemies", "Poison Cloud", "#b0e050", "Rains acid that eats armor.", { element: "poison", state: ["Acid", 40], share: 0.6 }],
    ["Sticky Web", "Webbed", "magic", 6, 5, "enemy", "Spider Webs", "#e8e8f0", "A web that holds on tight. Fire burns it away.", { state: ["Webbed", 60] }],
    ["Strangling Vines", "Thorny Vines", "magic", 12, 5, "enemy", "Thorny Vines", "#70c060", "Thorny vines grow around somebody.", { state: ["Thorny Vines", 60] }],
    ["Sleep Spores", "Sleep", "magic", 4, 9, "enemies", "Mushroom Spores", "#a0a0f0", "Breathe in, and good night.", { element: "poison", state: ["Sleep", 30], share: 0.6 }],
    ["Dizzy Pollen", "Confused", "magic", 8, 8, "enemies", "Dance of Petals", "#f0a0c8", "Sweet pollen that mixes up friend and foe.", { element: "poison", state: ["Confused", 25], share: 0.6 }],
    ["Quicksand", "Slowed", "magic", 14, 9, "enemies", "Sandstorm", "#e0c080", "The ground pulls at everybody's feet.", { state: ["Slowed", 45], share: 0.6 }],
    ["Blinding Sand", "Blind", "magic", 8, 7, "enemies", "Sandstorm", "#e8d0a0", "Sand in everybody's eyes.", { state: ["Blind", 35], share: 0.6 }],
    ["Mud Shot", "Muddy", "magic", 14, 4, "enemy", "Stone Throw", "#b08858", "Mud keeps thunder out but lets the cold in.", { state: ["Muddy", 70] }],
    ["Rockslide", 14, "phys", 20, 11, "enemies", "Falling Boulder", "#b0a898", "Boulders roll over everybody.", { share: 0.6 }],
    ["Bubble Trap", "In a Bubble", "magic", 8, 7, "enemy", "Bubbles", "#90e0f0", "Somebody floats away in a bubble.", { state: ["In a Bubble", 45] }],
    ["Tidal Wave", 13, "magic", 26, 14, "enemies", "Great Wave", "#50a0e0", "A wall of water. Whoever is wet should fear thunder.", { state: ["Soaked", 60], share: 0.6 }],
    ["Ink Cloud", "Blind", "magic", 8, 7, "enemies", "Shadow Grasp", "#605080", "Black ink everywhere.", { state: ["Blind", 40], share: 0.6 }],
    ["Tentacle Squeeze", "Paralyzed", "phys", 24, 7, "enemy", "Grasping Hands", "#d070a0", "Long arms wrap around somebody.", { state: ["Paralyzed", 30] }],
    ["Frost Breath", "Chilled", "magic", 22, 11, "enemies", "Frost Bloom", "#b0e0f8", "Icy breath. A second dose can freeze you.", { element: "ice", state: ["Chilled", 45], share: 0.6 }],
    ["Deep Freeze", "Frozen", "magic", 20, 10, "enemy", "Frozen Solid", "#80d0f8", "Can lock somebody in a block of ice.", { element: "ice", state: ["Frozen", 35] }],
    ["Giant Snowball", 9, "phys", 24, 5, "enemy", "Ice Lance", "#e0f0f8", "Bigger than your head.", { element: "ice", state: ["Chilled", 40] }],
    ["Jolt", "Shocked", "magic", 18, 5, "enemy", "Spark", "#f8f080", "A crackling touch.", { element: "thunder", state: ["Shocked", 45] }],
    ["Gust", 15, "magic", 20, 8, "enemies", "Whirlwind", "#c0f0e0", "Wind that throws everybody about.", { share: 0.6 }],
    ["Fire Breath", 8, "magic", 30, 14, "enemies", "Dragon Breath", "#ff8030", "A wall of flame.", { element: "fire", state: ["Burn", 40], share: 0.6 }],
    ["Lava Spit", "Burn", "magic", 24, 6, "enemy", "Lava Burst", "#ff7038", "A blob of melted rock.", { element: "fire", state: ["Burn", 50] }],
    ["Phoenix Dive", 112, "phys", 36, 11, "enemy", "Firebird", "#ffa040", "A dive wrapped in flames.", { element: "fire", state: ["Burn", 50] }],
    ["Self-Destruct", 38, "magic", 42, 0, "enemies", "Explosion", "#ffa050", "One very big bang.", { element: "fire", share: 0.6 }],
    ["Life Drain", "Vampire", "magic", 18, 7, "enemy", "Life Drain", "#d06090", "Takes somebody's strength and keeps it.", { dmgType: "hpDrain" }],
    ["Blood Kiss", 18, "phys", 18, 8, "enemy", "Swarm of Bats", "#d03850", "A bite in the neck that heals the biter.", { dmgType: "hpDrain", state: ["Bleed", 30] }],
    ["Mana Thief", "Mana Leak", "magic", 14, 0, "enemy", "Magic Drain", "#7090f0", "Steals magic power.", { dmgType: "mpDrain" }],
    ["Evil Curse", "Curse", "magic", 12, 6, "enemy", "Curse", "#a060d0", "Healing works badly on whoever is cursed.", { state: ["Curse", 60] }],
    ["Stone Gaze", "Turning to Stone", "magic", 8, 10, "enemy", "Turned to Stone", "#c0c0b0", "Look away, or turn to stone in three turns.", { state: ["Turning to Stone", 45] }],
    ["Sweet Song", "Charmed", "magic", 6, 8, "enemy", "Charm", "#ff90c0", "So lovely that you change sides for a while.", { state: ["Charmed", 40] }],
    ["Terrible Wail", "Terrified", "magic", 12, 9, "enemies", "Restless Spirits", "#a0a0d0", "A scream that freezes the blood.", { state: ["Terrified", 25], share: 0.6 }],
    ["Frog Hex", "Frog", "magic", 8, 9, "enemy", "Confusion", "#80d060", "Ribbit.", { state: ["Frog", 40] }],
    ["Word of Silence", "Silenced", "magic", 8, 9, "enemies", "Silence", "#9098c0", "Not a sound, and not a spell.", { state: ["Silenced", 35], share: 0.6 }],
    ["Count to Doom", "Doom", "magic", 6, 12, "enemy", "Doom", "#8050a0", "Three turns are left. Win fast!", { state: ["Doom", 55] }],
    ["Flying Pages", 45, "magic", 4, 6, "enemy", "Magic Cards", "#f0e8c8", "Paper cuts, three at a time.", { hits: 3, share: 0.45 }],
    ["Arcane Blast", 12, "magic", 32, 8, "enemy", "Magic Burst", "#b080f8", "Pure magic, badly aimed at your nose."],
    ["Dancing Lights", "Confused", "magic", 6, 5, "enemy", "Star Shot", "#80d8ff", "Follow the pretty lights... or better not.", { hits: 2, state: ["Confused", 25], share: 0.62 }],
    ["Grave Grip", "Paralyzed", "magic", 14, 6, "enemy", "Grasping Hands", "#90b890", "Cold hands come out of the ground.", { state: ["Paralyzed", 35] }],
    // Help for its own side.
    ["Battle Howl", "Strong", "heal", 0, 6, "allies", "Rage", "#ff9060", "Makes the whole pack stronger.", { state: ["Strong", 100] }],
    ["Harden", "Stone Skin", "heal", 0, 4, "self", "Shield", "#c0b090", "Skin like rock. Use magic until it wears off.", { state: ["Stone Skin", 100] }],
    ["Raise Spikes", "Thorn Armor", "heal", 0, 4, "self", "Attack Up", "#80c070", "Whoever hits it gets hurt too.", { state: ["Thorn Armor", 100] }],
    ["Lose Temper", "Fury", "heal", 0, 5, "self", "Rage", "#ff5040", "Hits twice, and forgets to protect itself.", { state: ["Fury", 100] }],
    ["Lick Wounds", 18, "heal", 26, 5, "self", "Quick Heal", "#90e0a0", "Heals itself."],
    ["Dark Mending", 93, "heal", 32, 7, "ally", "Greater Heal", "#a080d0", "Heals a hurt friend."],
    ["Raise Dead", 94, "heal", 30, 14, "ally", "Grasping Hands", "#a0d0a0", "Wakes a fallen friend.", { revive: true }],
    ["Vanish", "Invisible", "heal", 0, 6, "self", "Vanish", "#c0d8e8", "Hard to hit while nobody can see it.", { state: ["Invisible", 100] }],
    ["Battle Drums", "Haste", "heal", 0, 7, "allies", "Music", "#f0c860", "Everybody moves faster to the beat.", { state: ["Haste", 100] }],
    ["Warding Chant", "Magic Shell", "heal", 0, 8, "allies", "Magic Barrier", "#a080f0", "Magic does only half its damage.", { state: ["Magic Shell", 100] }],
    ["Wind Up", "Focused", "heal", 0, 4, "self", "Attack Up", "#e0b060", "Click, click, click. The next blow will be a big one.", { state: ["Focused", 100] }],
    ["Royal Order", "Tough", "heal", 0, 7, "allies", "Crowned", "#f0d060", "Stand up straight, all of you!", { state: ["Tough", 100] }],
    ["Smoke Escape", 15, "magic", 0, 3, "enemy", "Puff of Smoke", "#b0b0b8", "Gone in a puff of smoke.", { escapeBattle: true }],
  ],
  // ---- the built-in skills of the heroes ------------------------------------
  // Written like the monsters' skills above; an icon is the name of one in MORE_ICONS.
  // Power goes with the level a class learns the skill at (HERO_CLASSES below). `shout`
  // marks help that a silenced fighter can still give. New rows go at the END.
  HERO_SKILL_ROWS: [
    // Blades, shields and shouts
    ["Strong Cut", "Quick Slash", "phys", 12, 2, "enemy", "Slash", "#e0e8f8", "A cut with some weight behind it."],
    ["Cleave", "Steel Axe", "phys", 26, 5, "enemies", "Axe Cleave", "#d8dce8", "One wide swing that hits everybody.", { share: 0.65 }],
    ["War Cry", "War Cry", "heal", 0, 6, "allies", "Rage", "#ff8060", "Makes the whole party hit harder.", { state: ["Strong", 100], shout: true }],
    ["Shield Bash", "Shield Bash", "phys", 40, 6, "enemy", "Heavy Blow", "#a0c0f0", "A shield in the face. It can stun.", { state: ["Stun", 35] }],
    ["Armor Breaker", "Split Armor", "phys", 70, 8, "enemy", "Hammer Slam", "#e0a080", "Dents armor, so every blow after it hurts more.", { state: ["Cracked Armor", 80] }],
    ["Double Strike", "Crossed Swords", "phys", 80, 9, "enemy", "Cross Cut", "#e8f0ff", "Two quick blows.", { hits: 2, share: 0.75, critical: true }],
    ["Taunting Roar", "Taunting Shout", "phys", 40, 8, "enemies", "Rage", "#ffb050", "Enemies that hear it get angry and forget their tricks.", { state: ["Taunted", 75], share: 0.3 }],
    ["Whirlwind", "Whirlwind Slash", "phys", 130, 13, "enemies", "Spinning Blade", "#d0e8ff", "Spins through all enemies.", { share: 0.75 }],
    ["Iron Skin", "Steel Breastplate", "heal", 0, 9, "self", "Defence Up", "#c0c8d8", "Weapons hardly hurt you for a while.", { state: ["Stone Skin", 100], shout: true }],
    ["Earthshaker", "Earthquake", "phys", 180, 17, "enemies", "Earthquake", "#d0a070", "Hits the ground so hard that enemies fall over.", { state: ["Knocked Down", 35], share: 0.8 }],
    ["Never Surrender", "Red Flag", "heal", 0, 14, "self", "Flaring Aura", "#ff7050", "Whatever hits you, you stay on your feet for a while.", { state: ["Never Give Up", 100], shout: true }],
    ["Champion's Blow", "Champion's Belt", "phys", 250, 18, "enemy", "Critical Strike", "#ffd070", "Can be a critical hit, and takes the strength out of an enemy.", { state: ["Weakened", 70], critical: true, share: 1.15 }],
    ["Hundred Blades", "Triple Slash", "phys", 280, 20, "enemy", "Hundred Cuts", "#e8f4ff", "Five cuts, too fast to see.", { hits: 5, share: 0.36, critical: true }],
    ["Titan Cleaver", "Golden Greataxe", "phys", 620, 34, "enemy", "Rain of Swords", "#ffe080", "The greatest blow a warrior can strike.", { state: ["Cracked Armor", 100] }],
    // Tricks and daggers
    ["Quick Stab", "Steel Dagger", "phys", 6, 2, "enemy", "Stab", "#e8e8f0", "Two stabs in the time of one.", { hits: 2, share: 0.65, critical: true }],
    ["Venom Blade", "Venom Blade", "phys", 18, 3, "enemy", "Poison Fang", "#90d040", "A blade with poison on it.", { element: "poison", state: ["Poison", 65] }],
    ["Smoke Screen", "Smoke Screen", "phys", 20, 6, "enemies", "Puff of Smoke", "#c0c0d0", "Enemies can't see where they are aiming.", { state: ["Blind", 55], share: 0.35 }],
    ["Backstab", "Backstab", "phys", 40, 6, "enemy", "Critical Strike", "#ff9090", "From behind, where it hurts most.", { share: 1.2, critical: true }],
    ["Shadow Step", "Shadow Step", "heal", 0, 7, "self", "Vanish", "#b0a0f0", "Leaves only pictures of you behind. Half of all blows miss.", { state: ["Afterimages", 100], shout: true }],
    ["Star Throw", "Steel Throwing Star", "phys", 55, 8, "enemies", "Throwing Stars", "#d8e0f0", "One throwing star for each enemy.", { share: 0.7, critical: true }],
    ["Trip", "Quick Step", "phys", 60, 7, "enemy", "Punch", "#e0c090", "Down they go. Blows hurt more on the ground.", { state: ["Knocked Down", 60] }],
    ["Sleep Dart", "Violet Vial", "phys", 70, 9, "enemy", "Venom Shot", "#a0a0f8", "One small sting, and good night.", { state: ["Sleep", 60] }],
    ["Dagger Dance", "Twin Daggers", "phys", 110, 12, "enemy", "Flurry of Cuts", "#f0f0ff", "Three cuts, left, right and left again.", { hits: 3, share: 0.55, critical: true }],
    ["Steal Strength", "Snatch", "phys", 120, 13, "enemy", "Life Drain", "#90e0b0", "Takes health from an enemy and keeps it.", { dmgType: "hpDrain" }],
    ["Coat with Venom", "Green Vial", "heal", 0, 10, "self", "Poison Cloud", "#a0e050", "Every hit of yours can poison for a while.", { state: ["Poisoned Blade", 100], shout: true }],
    ["Fan of Knives", "Triple Thrust", "phys", 160, 15, "enemies", "Fan of Knives", "#c0b0f8", "Knives for everybody.", { state: ["Bleed", 40], share: 0.75 }],
    ["Weak Point", "Weak Spot", "phys", 220, 16, "enemy", "Critical Strike", "#ffc040", "Finds the crack in any armor, and leaves it open.", { state: ["Exposed", 60], critical: true, share: 1.1 }],
    ["Lucky Charm", "Lucky Clover", "heal", 0, 14, "allies", "Sparkles", "#80e080", "Good luck for the whole party.", { state: ["Lucky", 100], shout: true }],
    ["Shadow Dance", "Shadow Whirl", "phys", 240, 20, "enemy", "Shadow Slash", "#a080f0", "Four cuts by four shadows.", { hits: 4, share: 0.48, critical: true }],
    ["Double Time", "Hourglass", "heal", 0, 22, "self", "Haste", "#80f0a0", "Acts twice each turn for a while.", { state: ["Double Time", 100], shout: true }],
    ["Assassinate", "Assassinate", "phys", 480, 36, "enemy", "Reaper's Scythe", "#c090ff", "It is over before anybody saw you move.", { share: 1.35, critical: true, state: ["Doom", 35] }],
    // Bows and wild things
    ["Double Shot", "Three Arrows", "phys", 14, 4, "enemy", "Arrow Shot", "#e0d0a0", "Two arrows on one string.", { hits: 2, share: 0.65, critical: true }],
    ["Fire Arrow", "Flaming Arrow", "phys", 32, 5, "enemy", "Arrow Shot", "#ff9040", "An arrow dipped in burning oil.", { element: "fire", state: ["Burn", 45] }],
    ["Hunter's Mark", "Hunter's Mark", "phys", 30, 5, "enemy", "Surprise!", "#a0e070", "Everybody aims at whoever is marked.", { state: ["Marked", 100], share: 0.5 }],
    ["Frost Arrow", "Frozen Arrow", "phys", 52, 7, "enemy", "Ice Lance", "#a0e0ff", "An ice-cold arrow that slows its target.", { element: "ice", state: ["Slowed", 60] }],
    ["Healing Herbs", "Green Herb", "heal", 90, 8, "ally", "Blooming Flowers", "#90e080", "Herbs from the forest close a friend's wounds.", { stateOp: "remove", state: ["Poison", 100] }],
    ["Arrow Rain", "Arrow Rain", "phys", 80, 10, "enemies", "Rain of Arrows", "#e0d8c0", "Look up!", { share: 0.7 }],
    ["Snare", "Bear Trap", "phys", 80, 10, "enemy", "Spider Webs", "#c0c0b0", "A hidden trap that holds its catch.", { state: ["Webbed", 60] }],
    ["Storm Arrow", "Storm Arrow", "phys", 120, 11, "enemy", "Lightning Strike", "#f8f080", "Lightning rides on this arrow.", { element: "thunder", state: ["Shocked", 30] }],
    ["Eagle Eye", "Take Aim", "heal", 0, 9, "self", "Attack Up", "#ffd070", "Many more of your hits are critical.", { state: ["Sharp Eye", 100], shout: true }],
    ["Piercing Arrow", "Piercing Arrow", "phys", 165, 13, "enemy", "Spears from Below", "#d0d8f0", "Goes in at the front and out at the back.", { state: ["Cracked Armor", 60], critical: true, share: 1.1 }],
    ["Call of the Wild", "Paw Charm", "heal", 0, 14, "allies", "Speed Up", "#a0e0a0", "The whole party runs like wolves.", { state: ["Haste", 100], shout: true }],
    ["Wall of Thorns", "Climbing Thorns", "phys", 170, 16, "enemies", "Thorny Vines", "#80d060", "Thorns shoot up under all enemies.", { state: ["Thorny Vines", 50], share: 0.75 }],
    ["Triple Arrow", "Light Arrow", "phys", 210, 17, "enemy", "Rain of Arrows", "#fff0b0", "Three arrows, one target.", { hits: 3, share: 0.6, critical: true }],
    ["Spirit of the Forest", "Nature's Heart", "heal", 120, 22, "allies", "Wrath of Nature", "#90f090", "The forest heals everybody, and keeps healing them.", { state: ["Nature's Gift", 100] }],
    ["Leaf Storm", "Wind Crescent", "phys", 260, 24, "enemies", "Storm of Leaves", "#a0e870", "Leaves as sharp as knives.", { share: 0.85 }],
    ["Falling Star Arrows", "Star Arrow Rain", "phys", 320, 28, "enemies", "Falling Stars", "#ffe890", "Shot at the sky. The sky shoots back.", { share: 0.9, critical: true }],
    ["Dragon Arrow", "Dragon's Might", "phys", 560, 38, "enemy", "Dragon Breath", "#ff9050", "The arrow turns into a dragon on its way.", { element: "fire", share: 1.15, critical: true, state: ["Burn", 80] }],
    // Holy blades
    ["Shining Cut", "Golden Slash", "phys", 12, 3, "enemy", "Holy Slash", "#fff0a0", "A blade full of light.", { element: "magic" }],
    ["Bodyguard", "Golden Kite Shield", "heal", 0, 5, "self", "Shield", "#f0d890", "Steps in front of hurt friends and takes the blow.", { state: ["Bodyguard", 100], shout: true }],
    ["Holy Cross Cut", "Holy Cross Slash", "phys", 60, 8, "enemy", "Great Cross", "#fff4b0", "Two shining cuts that make a cross.", { element: "magic", hits: 2, share: 0.7 }],
    ["Shield Wall", "Steel Tower Shield", "heal", 0, 11, "allies", "Shield", "#b0c8f0", "Weapons do much less harm to the whole party.", { state: ["Shielded", 100], shout: true }],
    ["Radiant Blade", "Golden Long Sword", "phys", 130, 12, "enemy", "Holy Slash", "#fff0a0", "So bright that nobody can look at it.", { element: "magic", state: ["Blind", 45] }],
    ["Holy Ground", "Holy Circle", "phys", 140, 15, "enemies", "Holy Pillar", "#fff0b0", "Light breaks out of the ground.", { element: "magic", share: 0.75 }],
    ["Ready Shield", "Holy Bash", "heal", 0, 12, "self", "Shield", "#f0e0a0", "Whoever strikes you is struck back.", { state: ["Ready to Strike Back", 100], shout: true }],
    ["Sword of Dawn", "Crystal Greatsword", "phys", 260, 20, "enemy", "Sword of Judgement", "#ffe8a0", "A sword as long as a sunrise.", { element: "magic", share: 1.1 }],
    ["Rain of Swords", "Sword and Star", "phys", 290, 26, "enemies", "Rain of Swords", "#f0f0ff", "A sword for each enemy, from high above.", { element: "magic", share: 0.85 }],
    ["Judgement Day", "Angel's Grace", "phys", 540, 40, "enemies", "Final Light", "#fffae0", "The light decides who may stand.", { element: "magic", share: 0.95, state: ["Exposed", 60] }],
    // Dark blades
    ["Dark Cut", "Dark Slash", "phys", 14, 3, "enemy", "Shadow Slash", "#a070d8", "A cut that leaves a shadow behind.", { element: "magic" }],
    ["Shadow Sweep", "Shadow Scythe", "phys", 64, 9, "enemies", "Shadow Slash", "#9068d0", "A wave of darkness that cuts everybody.", { element: "magic", share: 0.7 }],
    ["Blood Sword", "Blood Sword", "phys", 80, 10, "enemy", "Life Drain", "#e05070", "The sword drinks, and you feel better.", { dmgType: "hpDrain" }],
    ["Aura of Terror", "Terrible Roar", "phys", 70, 11, "enemies", "Restless Spirits", "#9078d0", "Enemies are too scared to move.", { state: ["Terrified", 40], share: 0.4 }],
    ["Dark Armor", "Shadow Breastplate", "heal", 0, 10, "self", "Shadow Grasp", "#8060c0", "Armor full of dark thorns that hurt whoever touches it.", { state: ["Thorn Armor", 100], shout: true }],
    ["Soul Cutter", "Soul Sword", "phys", 130, 13, "enemy", "Reaper's Scythe", "#b090f8", "Cuts the strength out of an enemy.", { element: "magic", state: ["Weakened", 70] }],
    ["Blood Rain", "Bleeding Blade", "phys", 150, 15, "enemies", "Rain of Cursed Swords", "#e04058", "Red blades fall on all enemies.", { state: ["Bleed", 55], share: 0.75 }],
    ["Night Hunger", "Fallen Wings", "heal", 0, 13, "self", "Swarm of Bats", "#d04868", "Your blows heal you for a while.", { state: ["Vampire", 100], shout: true }],
    ["Crimson Cross", "Crimson Cross", "phys", 190, 17, "enemy", "Cross Cut", "#f04860", "Two deep red cuts.", { hits: 2, share: 0.8, critical: true }],
    ["Grasp of the Dead", "Shadow Hand", "phys", 210, 20, "enemies", "Grasping Hands", "#8870b8", "Hands from below hold everybody down.", { element: "magic", state: ["Paralyzed", 25], share: 0.8 }],
    ["Black Blade", "Shadow Greatsword", "phys", 310, 24, "enemy", "Nightmare", "#7850c0", "No light comes back from this cut.", { element: "magic", share: 1.15, state: ["Curse", 60] }],
    ["Reaper's Harvest", "Reaper", "phys", 300, 30, "enemies", "Reaper's Scythe", "#b098e8", "Takes health from all enemies.", { element: "magic", dmgType: "hpDrain", share: 0.7 }],
    ["End of Days", "Dark Star", "phys", 600, 42, "enemy", "Black Hole", "#8040c8", "The last thing an enemy sees.", { element: "magic", share: 1.25, state: ["Doom", 50] }],
    // Fire, ice and thunder
    ["Ember Rain", "Fire Rain", "magic", 30, 8, "enemies", "Meteor Shower", "#ff8840", "Small sparks fall on all enemies.", { element: "fire", state: ["Burn", 20], share: 0.65 }],
    ["Magic Missile", "Arcane Bolt", "magic", 20, 6, "enemy", "Magic Missile", "#e080f0", "Three bolts that never lose their way.", { element: "magic", hits: 3, share: 0.45 }],
    ["Slow", "Slow Clock", "magic", 20, 6, "enemy", "Stop Time", "#c0b0f0", "Time runs like honey for one enemy.", { state: ["Slowed", 85], share: 0.3 }],
    ["Fire Ward", "Fire Ward", "heal", 0, 7, "allies", "Magic Barrier", "#ff9060", "Fire hardly hurts the party for a while.", { state: ["Fire Ward", 100] }],
    ["Ice Lance", "Ice Lance", "magic", 72, 11, "enemy", "Ice Lance", "#90d8f8", "One long, cold spike.", { element: "ice", state: ["Chilled", 40] }],
    ["Lullaby", "Lullaby", "magic", 20, 11, "enemies", "Sleep", "#a0a8ff", "A song that puts enemies to sleep.", { state: ["Sleep", 45], share: 0.25 }],
    ["Drain Magic", "Mana Flow", "magic", 40, 0, "enemy", "Magic Drain", "#7098f0", "Takes magic power from an enemy. Costs nothing.", { dmgType: "mpDrain", share: 0.35 }],
    ["Flame Pillar", "Fire Pillar", "magic", 95, 14, "enemy", "Pillar of Fire", "#ff7830", "A tower of fire.", { element: "fire", state: ["Burn", 45] }],
    ["Thunderstorm", "Thunder Rain", "magic", 100, 19, "enemies", "Thunderstorm", "#f8f080", "Lightning for everybody.", { element: "thunder", share: 0.75, state: ["Shocked", 15] }],
    ["Stone Spikes", "Earth Lance", "magic", 90, 13, "enemy", "Stone Spikes", "#c8a878", "The ground grows teeth.", { state: ["Cracked Armor", 35] }],
    ["Magic Shell", "Arcane Ward", "heal", 0, 16, "allies", "Magic Barrier", "#d090f8", "Magic does only half its damage to the party.", { state: ["Magic Shell", 100] }],
    ["Frozen Tomb", "Blue Crystal", "magic", 130, 18, "enemy", "Frozen Solid", "#90d8ff", "Can lock an enemy in ice.", { element: "ice", state: ["Frozen", 40] }],
    ["Haste", "Haste Clock", "heal", 0, 18, "allies", "Haste", "#90f0b0", "The whole party gets much faster.", { state: ["Haste", 100] }],
    ["Firestorm", "Fire Tornado", "magic", 145, 26, "enemies", "Inferno", "#ff6828", "A storm made of fire.", { element: "fire", state: ["Burn", 40], share: 0.8 }],
    ["Hurricane", "Tornado", "magic", 135, 24, "enemies", "Hurricane", "#b0f0e0", "The wind picks everybody up and drops them.", { state: ["Dizzy", 35], share: 0.8 }],
    ["Silence", "Violet Scarf", "magic", 40, 18, "enemies", "Silence", "#a0a8d0", "No more spells from the other side.", { state: ["Silenced", 60], share: 0.25 }],
    ["Ball Lightning", "Thunder Orb", "magic", 195, 24, "enemy", "Ball Lightning", "#fff080", "It bounces off an enemy twice.", { element: "thunder", hits: 2, share: 0.68, state: ["Shocked", 20] }],
    ["Great Wave", "Water Wave", "magic", 160, 26, "enemies", "Great Wave", "#50a8f0", "Leaves everybody soaking wet, and thunder loves water.", { state: ["Soaked", 80], share: 0.8 }],
    ["Spring of Magic", "Water Pillar", "heal", 0, 10, "allies", "Magic Restored", "#80a8ff", "The party gets a little MP back every turn.", { state: ["Mana Flow", 100] }],
    ["Blue Flame", "Ghost Lantern", "magic", 255, 29, "enemy", "Blue Flame", "#60a8ff", "The hottest fire there is.", { element: "fire", state: ["Burn", 60] }],
    ["Absolute Zero", "Ice Nova", "magic", 210, 34, "enemies", "Absolute Zero", "#c0ecff", "Even the air freezes.", { element: "ice", state: ["Frozen", 25], share: 0.85 }],
    ["Stop Time", "Stop Time", "magic", 60, 32, "enemies", "Stop Time", "#d0c0f8", "All enemies stand still for a moment.", { state: ["Stopped in Time", 55], share: 0.2 }],
    ["Wrath of the Storm", "Thunder Lance", "magic", 330, 38, "enemy", "Wrath of the Storm", "#fff490", "All the lightning of a storm in one place.", { element: "thunder", state: ["Shocked", 40] }],
    ["Black Hole", "Black Hole", "magic", 245, 42, "enemies", "Black Hole", "#a060e0", "Pulls everybody in. Nobody gets away.", { element: "magic", share: 0.9, state: ["Slowed", 60] }],
    ["Free Magic", "Star Circle", "heal", 0, 40, "self", "Circle of Signs", "#e0a0ff", "Your spells cost nothing for a few turns.", { state: ["Free Magic", 100] }],
    ["Meteor Shower", "Falling Meteor", "magic", 290, 48, "enemies", "Meteor Shower", "#ff8848", "A whole sky full of burning stones.", { element: "fire", hits: 2, share: 0.52, state: ["Burn", 40] }],
    ["Comet", "Ice Comet", "magic", 440, 46, "enemy", "Exploding Star", "#a0d8ff", "A mountain of ice from beyond the sky.", { element: "ice", state: ["Chilled", 80] }],
    ["Barrier", "Hex Barrier", "heal", 0, 44, "allies", "Magic Barrier", "#80b8ff", "A wall of light that breaks before the party does.", { state: ["Barrier", 100] }],
    ["Supernova", "Fire Nova", "magic", 380, 58, "enemies", "Exploding Star", "#ffb050", "A star explodes, right here.", { element: "magic", share: 0.95 }],
    ["Big Bang", "Galaxy", "magic", 560, 80, "enemies", "Big Bang", "#fff0ff", "How everything began. The strongest magic there is.", { element: "magic", state: ["Exposed", 60] }],
    // Light and healing
    ["Ray of Light", "Light Bolt", "magic", 14, 4, "enemy", "Ray of Light", "#fff4b0", "A small ray of holy light.", { element: "magic" }],
    ["Protect", "Steel Round Shield", "heal", 0, 5, "ally", "Defence Up", "#a0c0f0", "Makes a friend much tougher.", { state: ["Tough", 100] }],
    ["Mend Wounds", "Healing Heart", "heal", 110, 9, "ally", "Greater Heal", "#90f0a0", "Closes deep wounds."],
    ["Mind Shield", "Water Ward", "heal", 0, 6, "ally", "Magic Up", "#90b0f8", "Keeps a friend's mind safe from magic.", { state: ["Calm Mind", 100] }],
    ["Cure All", "Golden Cross", "heal", 20, 10, "ally", "Cleansing", "#fff0a0", "Takes away everything bad from one friend.", { stateOp: "cure" }],
    ["Rain of Light", "Light Rain", "magic", 85, 15, "enemies", "Rain of Light", "#fff4b0", "Light falls on all enemies.", { element: "magic", share: 0.75 }],
    ["Healing Rain", "Healing Rain", "heal", 120, 20, "allies", "Healing Light", "#90f0b0", "A warm rain that heals the whole party."],
    ["Song of Heroes", "Battle Hymn", "heal", 0, 18, "allies", "Music", "#ffd880", "Everybody gets a little better at everything.", { state: ["Heroic", 100] }],
    ["Great Heal", "Healing Light", "heal", 300, 20, "ally", "Greater Heal", "#a0ffb0", "Heals nearly any wound."],
    ["Holy Lance", "Light Lance", "magic", 170, 20, "enemy", "Sword of Judgement", "#fff0a0", "A spear of pure light.", { element: "magic", state: ["Blind", 30] }],
    ["Pure Heart", "White Tulip", "heal", 0, 20, "allies", "Falling Feathers", "#f8f8ff", "Most bad states can't touch the party for a while.", { state: ["Pure", 100] }],
    ["Resurrection", "Phoenix Flame", "heal", 200, 34, "ally", "Revival", "#ffc070", "Brings a fallen friend back with most of their health.", { revive: true, powerPct: 60 }],
    ["Healing Spring", "Healing Spring", "heal", 140, 30, "allies", "Healing Light", "#80f0d0", "Heals the party now, and goes on healing them.", { state: ["Great Regen", 100] }],
    ["Great Cross", "Light Burst", "magic", 210, 30, "enemies", "Great Cross", "#fff4c0", "A huge shining cross.", { element: "magic", share: 0.85, state: ["Weakened", 40] }],
    ["Wings of an Angel", "White Feather", "heal", 0, 30, "allies", "Angel Wings", "#f8f4d0", "White wings close round the party. Weapons do much less harm.", { state: ["Shielded", 100] }],
    ["Full Recovery", "Heart Container", "heal", 200, 38, "ally", "Greater Heal", "#a0ffc0", "As good as new.", { powerPct: 100 }],
    ["Judgement", "Light Pillar", "magic", 360, 42, "enemy", "Sword of Judgement", "#fff8d0", "A sword of light from the clouds.", { element: "magic", state: ["Exposed", 50] }],
    ["Prayer for Everybody", "Prayer", "heal", 60, 34, "allies", "Cleansing", "#fff4d0", "Takes away everything bad from the whole party.", { stateOp: "cure" }],
    ["Miracle", "Party Hearts", "heal", 260, 56, "allies", "Angel Wings", "#ffd0e0", "Heals the whole party with more than half of all their health.", { powerPct: 55 }],
    ["Guardian Angel", "Fairy Dust", "heal", 0, 48, "ally", "Falling Feathers", "#fff0c0", "If this friend falls, an angel helps them up again.", { state: ["Phoenix Blessing", 100] }],
    ["Final Light", "Light Nova", "magic", 520, 72, "enemies", "Final Light", "#ffffe8", "The light at the end of everything.", { element: "magic", state: ["Blind", 60] }],
    // The wisdom of the sages
    ["Star Shot", "Shooting Star", "magic", 105, 14, "enemy", "Star Shot", "#ffe890", "A little star, straight at an enemy.", { element: "magic", hits: 2, share: 0.65 }],
    ["Wisdom", "Bright Idea", "heal", 0, 18, "allies", "Magic Up", "#ffb0d0", "Everybody's magic gets stronger.", { state: ["Bright Mind", 100] }],
    ["Falling Stars", "Star Dust", "magic", 150, 26, "enemies", "Falling Stars", "#ffe8a0", "Make a wish, quickly.", { element: "magic", share: 0.8 }],
    ["Break the Spell", "Magic Hand", "magic", 60, 20, "enemies", "Cleansing", "#c0d0ff", "Takes every good state away from all enemies.", { stateOp: "dispel", share: 0.3 }],
    ["Mirror", "Hand Mirror", "heal", 0, 24, "ally", "Magic Barrier", "#c0e8ff", "Spells aimed at this friend bounce back.", { state: ["Mirror", 100] }],
    ["Wrath of Nature", "Earth Pillar", "magic", 215, 32, "enemies", "Wrath of Nature", "#90e070", "The whole forest is angry.", { state: ["Thorny Vines", 40], share: 0.85 }],
    ["Moonfall", "Moon Lotus", "magic", 320, 36, "enemy", "Moonlight", "#c0d0ff", "The moon comes down for a visit.", { element: "magic", state: ["Sleep", 40] }],
    ["Rainbow Shield", "Unicorn Horn", "heal", 0, 34, "allies", "Rainbow Burst", "#f0c0ff", "Fire, ice, thunder, poison and magic all do less harm.", { state: ["Rainbow Shield", 100] }],
    ["Time Leap", "Magic Hourglass", "heal", 0, 46, "ally", "Stop Time", "#d8b0ff", "One friend acts twice each turn for a while.", { state: ["Double Time", 100] }],
    ["Voice of the Stars", "Crystal Ball", "magic", 540, 76, "enemies", "Final Light", "#e0e0ff", "The stars answer a sage who calls them by name.", { element: "magic", share: 1.05, state: ["Open Mind", 80] }],
  ],
  // What the ready-made classes learn, by level, and what makes each of them special.
  // A trait with a level in front of it comes at that level.
  HERO_CLASSES() {
    const rate = (key, value) => ({ type: "param", key, value }), has = (key, value) => ({ type: "special", key, value });
    const element = (key, value) => ({ type: "element", key, value }), skill = (key, value) => ({ type: "skill", key, value });
    const state = (name, value) => ({ type: "state", key: name, value }), never = (name) => ({ type: "state", key: "resist:" + name, value: 100 });
    return {
      Warrior: {
        learns: "1 Strong Cut|3 Power Strike|7 War Cry|12 Cleave|18 Shield Bash|25 Armor Breaker|33 Double Strike|41 Taunting Roar|50 Whirlwind|58 Iron Skin|66 Earthshaker|74 Never Surrender|82 Champion's Blow|90 Hundred Blades|99 Titan Cleaver",
        traits: [[1, rate("atk", 110)], [1, has("critChance", 8)], [10, rate("atk", 110)], [20, has("guardDamage", 80)], [30, never("Terrified")], [35, has("hpRegen", 3)], [45, has("counterAttack", 15)], [55, has("physDamage", 90)],
          [65, has("critChance", 8)], [75, rate("mhp", 115)], [85, skill("phys", 115)], [95, has("riseAgain", 30)], [99, rate("atk", 120)]],
      },
      Mage: {
        learns: "1 Fireball|2 Levitate|4 Ice Shard|7 Thunder|9 Magic Missile|11 Ember Rain|13 Slow|15 Blizzard|17 Fire Ward|19 Chain Lightning|21 Drain Magic|24 Ice Lance|27 Inferno|30 Lullaby|33 Flame Pillar|36 Meteor|39 Stone Spikes|42 Thunderstorm|45 Magic Shell|48 Frozen Tomb|51 Haste|54 Firestorm|57 Hurricane|60 Silence|63 Ball Lightning|66 Great Wave|68 Spring of Magic|71 Blue Flame|74 Absolute Zero|77 Stop Time|80 Wrath of the Storm|83 Black Hole|86 Free Magic|89 Meteor Shower|92 Comet|94 Barrier|96 Supernova|99 Big Bang",
        traits: [[1, skill("magic", 115)], [1, element("fire", 80)], [10, rate("mmp", 110)], [18, has("mpRegen", 3)], [25, element("ice", 80)], [32, element("thunder", 80)], [40, has("mpCost", 90)], [48, has("magicEvade", 10)],
          [56, rate("mat", 110)], [64, never("Silenced")], [72, has("magicDamage", 85)], [80, has("mpCost", 85)], [90, has("mpRegen", 3)], [99, skill("magic", 125)]],
      },
      Cleric: {
        learns: "1 Heal|2 Purify|4 Ray of Light|5 Revive|6 Group Heal|9 Protect|12 Regrowth|15 Holy Smite|18 Sanctuary|21 Mend Wounds|24 Mind Shield|28 Cure All|32 Rain of Light|36 Healing Rain|40 Song of Heroes|44 Great Heal|48 Holy Lance|52 Pure Heart|56 Resurrection|60 Healing Spring|65 Great Cross|70 Wings of an Angel|75 Full Recovery|80 Judgement|85 Prayer for Everybody|90 Miracle|95 Guardian Angel|99 Final Light",
        traits: [[1, skill("heal", 120)], [1, state("Poison", 50)], [10, has("mpRegen", 2)], [20, rate("mdf", 110)], [28, never("Curse")], [36, has("recovery", 115)], [44, skill("heal", 115)], [52, has("mpCost", 85)],
          [60, never("Silenced")], [70, has("magicDamage", 85)], [80, has("hpRegen", 5)], [90, has("riseAgain", 50)], [99, skill("heal", 130)]],
      },
      Rogue: {
        learns: "1 Quick Stab|4 Venom Blade|8 Smoke Screen|13 Backstab|18 Shadow Step|24 Star Throw|30 Trip|36 Sleep Dart|42 Dagger Dance|48 Steal Strength|54 Coat with Venom|60 Fan of Knives|66 Weak Point|72 Lucky Charm|79 Shadow Dance|87 Double Time|93 Vanish|99 Assassinate",
        traits: [[1, rate("agi", 115)], [1, has("critChance", 12)], [10, has("evadeChance", 5)], [16, has("raisePreemptive", 100)], [24, has("critChance", 8)], [32, has("dropDouble", 100)], [40, rate("agi", 110)], [48, has("evadeChance", 8)],
          [56, has("goldDouble", 100)], [64, has("critEvade", 40)], [72, has("critChance", 10)], [80, has("attackTimes", 100)], [90, rate("atk", 115)], [99, has("actionTimes", 25)]],
      },
      Paladin: {
        learns: "1 Shining Cut|2 Holy Smite|5 Heal|9 Protect|13 Shield Bash|17 Sanctuary|22 Bodyguard|27 Holy Cross Cut|32 Purify|37 Shield Wall|42 Mend Wounds|47 Radiant Blade|52 Song of Heroes|57 Holy Ground|62 Ready Shield|67 Resurrection|72 Sword of Dawn|78 Great Heal|84 Rainbow Shield|91 Rain of Swords|99 Judgement Day",
        traits: [[1, rate("def", 110)], [1, has("guardDamage", 70)], [10, rate("mdf", 110)], [18, has("targetRate", 130)], [26, never("Terrified")], [34, has("magicDamage", 85)], [42, has("substitute", 100)], [50, never("Curse")],
          [58, rate("mhp", 110)], [66, skill("heal", 120)], [74, has("hpRegen", 4)], [82, has("physDamage", 85)], [92, has("riseAgain", 50)], [99, has("damageTaken", 85)]],
      },
      Ranger: {
        learns: "1 Aimed Shot|4 Venom Volley|8 Double Shot|12 Fire Arrow|17 Hunter's Mark|22 Frost Arrow|27 Healing Herbs|32 Arrow Rain|37 Snare|42 Storm Arrow|47 Eagle Eye|53 Piercing Arrow|59 Call of the Wild|65 Wall of Thorns|71 Triple Arrow|78 Spirit of the Forest|85 Leaf Storm|92 Falling Star Arrows|99 Dragon Arrow",
        traits: [[1, rate("agi", 110)], [1, has("critChance", 10)], [10, has("hitChance", 10)], [18, has("cancelSurprise", 100)], [26, has("evadeChance", 6)], [34, state("Poison", 40)], [42, rate("atk", 110)], [50, has("critChance", 8)],
          [58, has("floorDamage", 50)], [66, element("poison", 60)], [74, has("raisePreemptive", 100)], [82, has("critChance", 10)], [90, rate("agi", 115)], [99, has("attackTimes", 100)]],
      },
      "Dark Knight": {
        learns: "1 Dark Cut|3 Shadow Edge|7 Life Drain|12 Flame Slash|17 Lose Temper|22 Evil Curse|27 Shadow Sweep|32 Blood Sword|37 Aura of Terror|42 Dark Armor|47 Soul Cutter|53 Blood Rain|59 Night Hunger|65 Crimson Cross|71 Grasp of the Dead|77 Count to Doom|83 Black Blade|91 Reaper's Harvest|99 End of Days",
        traits: [[1, rate("atk", 115)], [1, has("damageTaken", 110)], [10, has("lifeSteal", 5)], [20, never("Curse")], [28, rate("atk", 110)], [36, element("magic", 80)], [44, has("lifeSteal", 7)], [52, has("critChance", 10)],
          [60, has("thorns", 15)], [68, never("Doom")], [76, skill("phys", 115)], [84, rate("mhp", 115)], [92, has("damageTaken", 85)], [99, has("lifeSteal", 10)]],
      },
      Sage: {
        learns: "1 Heal|2 Magic Missile|4 Blizzard|6 Moonbeam|8 Group Heal|10 Revive|13 Regrowth|16 Stone Spikes|19 Slow|22 Spring of Magic|25 Meteor|28 Cure All|31 Star Shot|34 Magic Shell|37 Healing Rain|40 Hurricane|43 Haste|46 Falling Stars|49 Great Heal|52 Wisdom|55 Break the Spell|58 Great Wave|61 Mirror|64 Healing Spring|67 Wrath of Nature|70 Stop Time|73 Resurrection|77 Moonfall|81 Rainbow Shield|85 Black Hole|89 Miracle|94 Time Leap|99 Voice of the Stars",
        traits: [[1, skill("magic", 110)], [1, skill("heal", 110)], [10, has("expRate", 110)], [18, has("mpRegen", 2)], [26, rate("mmp", 110)], [34, has("magicReflect", 8)], [42, rate("mat", 110)], [50, element("fire", 80)], [50, element("ice", 80)], [50, element("thunder", 80)],
          [58, has("mpCost", 90)], [66, never("Silenced")], [74, rate("mdf", 115)], [82, has("magicDamage", 80)], [90, has("mpCost", 80)], [99, skill("magic", 115)], [99, skill("heal", 115)]],
      },
    };
  },
  /** Give the ready-made classes of `project` (the starter game) their skills and traits,
   *  and the project the skills for it. */
  addHeroLibrary(project) {
    const states = RA.defaultStates(), named = (list, name) => {
      const found = list.find((x) => x.name === name);
      if (!found) throw new Error("Nothing built-in is called " + name);
      return found.id;
    };
    RA.addSkillRows(project, RA.HERO_SKILL_ROWS);
    for (const [name, { learns, traits }] of Object.entries(RA.HERO_CLASSES())) {
      const c = project.classes.find((x) => x.name === name);
      c.learnings = learns.split("|").map((line) => { const [, level, skill] = /^(\d+) (.+)$/.exec(line); return { level: Number(level), skillId: named(project.skills, skill) }; });
      c.traits = traits.map(([level, t]) => ({
        ...t, ...(t.type === "state" ? { key: t.key.replace(/[^:]+$/, (s) => String(named(states, s))) } : {}), ...(level > 1 ? { level } : {}),
      }));
    }
    return project;
  },
  /** Turn rows of skills into skills at the end of the project's list. */
  addSkillRows(project, rows) {
    const { skills } = project, states = RA.defaultStates(), animations = RA.stockAnimations();
    const find = (list, name, what) => {
      const found = list.find((x) => x.name === name);
      if (!found) throw new Error("No built-in " + what + " is called " + name);
      return found;
    };
    for (const [name, icon, type, power, mp, scope, animation, color, desc, more] of rows) {
      const { state, share, shout, ...rest } = more || {};
      if (share) Object.assign(rest, { variance: 15, formula: "Math.max(1, (" + power + (type === "phys" ? " + a.atk * 2 - b.def" : " + a.mat * 2 - b.mdf * 1.5") + ") * " + share + ")" });
      if (shout) rest.stype = "phys";
      skills.push({
        id: skills.length + 1, name, icon: typeof icon === "number" ? icon : RA.iconNamed(icon) || find(states, icon, "icon").icon, type, power, mp, scope, color,
        animationId: find(animations, animation, "animation").id, desc, ...(type === "heal" && !power ? { formula: "0" } : {}), ...(type === "phys" ? { attackStates: true } : {}),
        ...(state ? { stateId: find(states, state[0], "state").id, stateChance: state[1] } : {}), ...rest,
      });
    }
  },
  // ---- the ready-made weapons and armor -------------------------------------
  // One row each: [name, icon, kind, level, rarity, more]. The level is about where a
  // hero wants it: stats and price follow from it and the kind (GEAR_SHAPES), and `more`
  // changes or adds to them: params, traits, desc, and `unleash`, a list of
  // [skill, chance, more] (src/shared/unleash.ts). They are numbered from GEAR_BASE, so
  // the first hundred numbers stay free for a game's own.
  GEAR_BASE: 101,
  // What one point of strength at its level is worth in each stat.
  GEAR_SHAPES: {
    Dagger: { atk: 0.8, agi: 0.25 }, Sword: { atk: 1 }, Axe: { atk: 1.18, agi: -0.08 }, Spear: { atk: 1, agi: 0.08 }, Bow: { atk: 0.92, agi: 0.15 },
    Staff: { atk: 0.45, mat: 0.68, mdf: 0.2 }, Wand: { atk: 0.3, mat: 0.82 }, Claw: { atk: 0.85, agi: 0.2 }, Club: { atk: 1, mdf: 0.15 },
    "heavy body": { def: 1, mdf: 0.2 }, "light body": { def: 0.8, mdf: 0.35, agi: 0.1 }, "magic body": { def: 0.5, mdf: 0.85, mat: 0.12 },
    "heavy head": { def: 0.32, mdf: 0.08 }, "light head": { def: 0.24, mdf: 0.16, agi: 0.05 }, "magic head": { def: 0.12, mdf: 0.3, mat: 0.12 },
    shield: { def: 0.4, mdf: 0.12 }, buckler: { def: 0.26, agi: 0.12 }, tome: { mat: 0.22, mdf: 0.16 },
    "heavy charm": { def: 0.18, atk: 0.12 }, charm: {},
  },
  WEAPON_ROWS() {
    const { strikes, gives, has } = RA.MONSTER_TRAITS;
    const rows = [];
    // The six metals, each good at something of its own: [level, rarity, traits, luck].
    const METALS = {
      Bronze: [2, 1, []], Steel: [13, 1, []], Ember: [24, 2, [strikes("fire"), gives("Burn", 10)]], Crystal: [36, 2, [has("mpRegen", 2)]],
      Golden: [50, 3, [], 0.25], Shadow: [64, 3, [has("lifeSteal", 6)]],
    };
    const PICTURES = {
      Dagger: ["Dagger"], Sword: ["Short Sword", "Long Sword", "Scimitar", "Rapier", "Greatsword", "Katana"], Axe: ["Axe"], Spear: ["Spear"], Bow: ["Bow"],
      Staff: ["Staff"], Wand: ["Wand"], Claw: ["Claws"], Club: ["Mace", "Mace", "Great Club", "Great Club", "Mace", "Great Club"],
    };
    const metals = Object.keys(METALS);
    for (const [kind, pictures] of Object.entries(PICTURES)) metals.forEach((metal, i) => {
      const [level, rarity, traits, luck] = METALS[metal], name = metal + " " + pictures[i % pictures.length];
      rows.push([name, name, kind, level + (kind === "Axe" || kind === "Spear" ? 1 : 0), rarity, { ...(traits.length ? { traits } : {}), ...(luck ? { shape: { luk: luck } } : {}) }]);
    });
    return rows.concat([
      ["Paring Knife", "Venom Blade", "Dagger", 6, 1, { traits: [gives("Bleed", 10)], desc: "Made for apples. It does not mind goblins." }],
      ["Swift Stars", "Steel Throwing Star", "Dagger", 10, 2, { traits: [has("critChance", 6)], unleash: [["Quick Stab", 25, { when: "after" }]] }],
      ["Venom Fang", "Venom Fang", "Dagger", 19, 3, { traits: [gives("Poison", 25)], unleash: [["Venom Blade", 22]] }],
      ["Moon Dagger", "Moon Dagger", "Dagger", 31, 3, { unleash: [["Moonbeam", 20]], desc: "It hums a lullaby when the moon is out." }],
      ["Shadow Stars", "Shadow Throwing Star", "Dagger", 45, 3, { unleash: [["Star Throw", 25]] }],
      ["Twin Fangs", "Twin Daggers", "Dagger", 57, 4, { traits: [has("critChance", 12)], unleash: [["Dagger Dance", 22]] }],
      ["Nightfall", "Bleeding Blade", "Dagger", 73, 4, { traits: [gives("Bleed", 30)], unleash: [["Fan of Knives", 22], ["Shadow Step", 40, { when: "defeat", times: 2 }]] }],
      ["Last Whisper", "Backstab", "Dagger", 92, 5, { traits: [has("critChance", 20)], unleash: [["Assassinate", 14]], desc: "Nobody has ever heard the end of its story." }],

      ["Flame Tongue", "Flame Tongue", "Sword", 20, 3, { traits: [strikes("fire")], unleash: [["Flame Slash", 25]] }],
      ["Frostbrand", "Frostbrand", "Sword", 30, 3, { traits: [strikes("ice")], unleash: [["Ice Lance", 22]] }],
      ["Thunder Edge", "Thunder Edge", "Sword", 42, 3, { traits: [strikes("thunder")], unleash: [["Thunderstorm", 20]] }],
      ["Crimson Hunger", "Blood Sword", "Sword", 52, 4, { traits: [has("lifeSteal", 15)], unleash: [["Blood Sword", 25, { lowHp: 60 }]], desc: "The worse its bearer feels, the hungrier it gets." }],
      ["Sunblade", "Sunblade", "Sword", 60, 4, { traits: [strikes("magic")], unleash: [["Radiant Blade", 24]] }],
      ["Soul Eater", "Soul Sword", "Sword", 72, 4, { traits: [gives("Weakened", 20)], unleash: [["Soul Cutter", 25]] }],
      ["Dawnbringer", "Golden Long Sword", "Sword", 86, 5, { traits: [strikes("magic")], unleash: [["Sword of Dawn", 22], ["Healing Rain", 30, { when: "defeat" }]], desc: "Where it wins, the party gets its strength back." }],
      ["Blade of Legends", "Crystal Greatsword", "Sword", 97, 5, { traits: [has("critChance", 10), has("unleashPower", 120)], unleash: [["Champion's Blow", 20], ["Song of Heroes", 100, { when: "defeat", times: 1 }]] }],

      ["Woodcutter's Axe", "Bronze Greataxe", "Axe", 7, 1, {}],
      ["Quake Axe", "Quake Axe", "Axe", 22, 3, { unleash: [["Rockslide", 25]] }],
      ["Blood Axe", "Blood Axe", "Axe", 34, 3, { traits: [has("lifeSteal", 10), gives("Bleed", 25)], unleash: [["Axe Whirl", 22, { power: 130 }]] }],
      ["Temper Axe", "Ember Greataxe", "Axe", 47, 3, { unleash: [["Lose Temper", 60, { when: "defeat", aim: "self" }]], desc: "One fallen enemy, and there is no holding it." }],
      ["Frost Cleaver", "Crystal Greataxe", "Axe", 61, 4, { traits: [strikes("ice")], unleash: [["Frozen Tomb", 20]] }],
      ["Earthbreaker", "Shadow Greataxe", "Axe", 76, 4, { unleash: [["Earthshaker", 24]] }],
      ["Titan's Axe", "Golden Greataxe", "Axe", 95, 5, { traits: [has("critChance", 10)], unleash: [["Titan Cleaver", 15]] }],

      ["Guard's Halberd", "Steel Halberd", "Spear", 9, 2, { unleash: [["Power Strike", 18]] }],
      ["Tide Trident", "Tide Trident", "Spear", 25, 3, { unleash: [["Tidal Wave", 22]] }],
      ["Storm Spear", "Storm Spear", "Spear", 38, 3, { traits: [strikes("thunder")], unleash: [["Chain Lightning", 25, { power: 130 }]] }],
      ["Moonlit Scythe", "Steel Scythe", "Spear", 49, 3, { unleash: [["Shadow Sweep", 22]] }],
      ["Royal Lance", "Golden Halberd", "Spear", 65, 4, { traits: [strikes("magic")], unleash: [["Holy Lance", 22]] }],
      ["Sea King's Trident", "Golden Trident", "Spear", 79, 4, { traits: [has("counterAttack", 10)], unleash: [["Great Wave", 24]] }],
      ["Harvest Moon", "Reaper", "Spear", 94, 5, { traits: [gives("Doom", 8)], unleash: [["Reaper's Harvest", 20]] }],

      ["Slingshot", "Slingshot", "Bow", 3, 1, { desc: "Every hero started somewhere." }],
      ["Wooden Boomerang", "Wooden Boomerang", "Bow", 9, 2, { unleash: [["Double Shot", 22]], desc: "It comes back, and sometimes it hits twice." }],
      ["Steel Crossbow", "Steel Crossbow", "Bow", 17, 2, { traits: [has("critChance", 5)] }],
      ["Leaf Bow", "Leaf Bow", "Bow", 21, 3, { unleash: [["Regrowth", 28, { when: "after" }]], desc: "Its arrows grow leaves, and its friends get better." }],
      ["Silver Pistol", "Steel Pistol", "Bow", 29, 3, { traits: [has("critChance", 10)], unleash: [["Aimed Shot", 28, { power: 130 }]] }],
      ["Storm Crossbow", "Golden Crossbow", "Bow", 41, 3, { traits: [strikes("thunder")], unleash: [["Storm Arrow", 20]] }],
      ["Star Bow", "Star Bow", "Bow", 55, 4, { unleash: [["Arrow Rain", 28, { power: 130 }]] }],
      ["Moon Boomerang", "Moon Boomerang", "Bow", 63, 4, { traits: [has("attackTimes", 100)], shape: { atk: -0.3 }, unleash: [["Star Shot", 22]], desc: "Two hits, out and back." }],
      ["Dragon Hunter", "Ember Crossbow", "Bow", 78, 4, { traits: [strikes("fire")], unleash: [["Dragon Arrow", 12]] }],
      ["Falling Sky", "Star Arrow Rain", "Bow", 95, 5, { traits: [has("critChance", 15)], unleash: [["Falling Star Arrows", 22]] }],

      ["Healer's Staff", "Healer's Staff", "Staff", 11, 2, { unleash: [["Heal", 30, { when: "after" }]] }],
      ["Bard's Harp", "Bard's Harp", "Staff", 23, 3, { unleash: [["Battle Drums", 25, { when: "after", times: 1 }], ["Sweet Song", 20]] }],
      ["Sage's Staff", "Sage's Staff", "Staff", 34, 3, { traits: [has("mpRegen", 2)], unleash: [["Magic Missile", 28, { power: 130 }]] }],
      ["Silver Harp", "Silver Harp", "Staff", 47, 3, { unleash: [["Song of Heroes", 25, { when: "after", times: 1 }], ["Lullaby", 20]] }],
      ["Staff of Spring", "Golden Crook", "Staff", 58, 4, { traits: [has("mpRegen", 3)], unleash: [["Healing Rain", 30, { when: "after" }]] }],
      ["Hurricane Staff", "Crystal Crook", "Staff", 71, 4, { unleash: [["Hurricane", 26]] }],
      ["Angel's Crook", "Angel's Grace", "Staff", 91, 5, { traits: [has("mpCost", 80)], unleash: [["Miracle", 20, { when: "after" }], ["Resurrection", 40, { when: "after", times: 1 }]], desc: "Those who fall near it don't stay down for long." }],

      ["Firestarter Wand", "Firestarter Wand", "Wand", 8, 2, { unleash: [["Fireball", 30]], desc: "Please don't point it at the hay." }],
      ["Snow Wand", "Snow Wand", "Wand", 18, 3, { unleash: [["Ice Shard", 30]] }],
      ["Crane Fan", "Crane Fan", "Wand", 27, 3, { unleash: [["Gust", 32, { power: 130 }]] }],
      ["Wave Fan", "Wave Fan", "Wand", 41, 3, { unleash: [["Tidal Wave", 30, { power: 150 }]] }],
      ["Thunderhead", "Thunder Orb", "Wand", 54, 4, { unleash: [["Ball Lightning", 20]] }],
      ["Black Star", "Shadow Orb", "Wand", 75, 4, { unleash: [["Black Hole", 22]] }],
      ["Wand of Wishes", "Arcane Orb", "Wand", 95, 5, { traits: [has("mpRegen", 4)], unleash: [["Supernova", 18], ["Free Magic", 100, { when: "after", lowHp: 40, times: 1 }]] }],

      ["Iron Knuckles", "Iron Knuckles", "Claw", 7, 1, {}],
      ["Tiger Knuckles", "Tiger Knuckles", "Claw", 18, 3, { traits: [has("critChance", 8)], unleash: [["Pounce", 28]] }],
      ["Lucky Paw", "Paw Charm", "Claw", 27, 3, { shape: { luk: 0.4 }, unleash: [["Lucky Charm", 35, { when: "after", times: 1 }], ["Raking Claws", 25]], desc: "Rub it before a battle." }],
      ["Frost Claws", "Frost Claws", "Claw", 33, 3, { traits: [strikes("ice")], unleash: [["Frost Breath", 25, { power: 130 }]] }],
      ["Dragon Claws", "Dragon Claws", "Claw", 48, 4, { traits: [strikes("fire")], unleash: [["Fire Breath", 28, { power: 150 }]] }],
      ["Phantom Claws", "Fierce Claws", "Claw", 67, 4, { unleash: [["Phantom Blades", 28, { power: 170 }]] }],
      ["Hands of Judgement", "Burning Fist", "Claw", 88, 5, { traits: [strikes("magic")], unleash: [["Judgement", 18]] }],

      ["Wooden Club", "Wooden Club", "Club", 1, 1, {}],
      ["Frying Pan", "Frying Pan", "Club", 5, 2, { traits: [gives("Dizzy", 15)], unleash: [["Big Club", 18]], desc: "Still smells of pancakes." }],
      ["Spiked Club", "Spiked Club", "Club", 9, 1, { traits: [gives("Bleed", 15)] }],
      ["Knotted Cudgel", "Knotted Cudgel", "Club", 16, 1, {}],
      ["Bone Club", "Bone Club", "Club", 19, 2, { unleash: [["Bone Crush", 28]] }],
      ["Stone Club", "Stone Club", "Club", 26, 2, { unleash: [["Rockslide", 25]] }],
      ["Thorn Club", "Thorn Club", "Club", 33, 3, { traits: [gives("Poison", 20)], unleash: [["Strangling Vines", 28, { power: 150 }]] }],
      ["Holy Hammer", "Holy Hammer", "Club", 43, 3, { traits: [strikes("magic")], unleash: [["Holy Smite", 30, { power: 130 }]] }],
      ["Thunder Hammer", "Thunder Hammer", "Club", 59, 4, { traits: [strikes("thunder"), gives("Stun", 10)], unleash: [["Thunderstorm", 25]] }],
      ["Morning Light", "Golden Flail", "Club", 75, 4, { traits: [strikes("magic")], unleash: [["Rain of Light", 25, { power: 130 }], ["Healing Rain", 35, { when: "defeat" }]] }],
      ["Hammer of Judgement", "Golden Hammer", "Club", 96, 5, { traits: [strikes("magic")], unleash: [["Great Cross", 24], ["Prayer for Everybody", 60, { when: "defeat" }]] }],
    ]);
  },
  ARMOR_ROWS() {
    const { tough, drinks, never, starts, has } = RA.MONSTER_TRAITS;
    const rate = (key, value) => ({ type: "param", key, value });
    const rows = [];
    /** Some plain pieces of one kind: the same name with four materials or colors. */
    const line = (kind, what, list, more) => { for (const [first, level, rarity, name] of list) rows.push([name || first + " " + what, first + " " + what, kind, level, rarity || 1, more || {}]); };
    line("heavy body", "Chainmail", [["Bronze", 3], ["Steel", 11], ["Golden", 34, 2], ["Shadow", 46, 2]]);
    line("heavy body", "Breastplate", [["Bronze", 6], ["Steel", 18], ["Golden", 54, 3], ["Shadow", 68, 3]]);
    line("light body", "Tunic", [["Green", 2, 1, "Traveler's Tunic"], ["Blue", 11, 1, "Scout's Tunic"], ["Red", 28, 2, "Duelist's Tunic"], ["Violet", 45, 2, "Night Tunic"]]);
    line("light body", "Cloak", [["Green", 7, 1, "Hunter's Cloak"], ["Blue", 19, 1, "Rain Cloak"], ["Red", 37, 2, "Hero's Cloak"], ["Violet", 60, 3, "Royal Cloak"]], { traits: [has("evadeChance", 4)] });
    line("magic body", "Robe", [["Blue", 4, 1, "Apprentice's Robe"], ["Green", 14, 1, "Scholar's Robe"], ["Red", 29, 2, "Fire Mage's Robe"], ["Violet", 50, 3, "Archmage's Robe"]]);
    line("heavy head", "Helm", [["Bronze", 4], ["Steel", 15, 1, "Knight's Helm"], ["Golden", 38, 2], ["Shadow", 62, 3]]);
    line("heavy head", "Great Helm", [["Bronze", 9], ["Steel", 25, 2], ["Golden", 51, 3], ["Shadow", 77, 3]], { shape: { def: 0.08, agi: -0.04 } });
    line("heavy head", "Horned Helm", [["Bronze", 7], ["Steel", 21, 2], ["Golden", 44, 2], ["Shadow", 70, 3]], { shape: { atk: 0.12, def: -0.06 } });
    line("light head", "Cap", [["Green", 2], ["Blue", 9], ["Red", 20], ["Violet", 36, 2]]);
    line("light head", "Hood", [["Green", 6], ["Blue", 16], ["Red", 31, 2], ["Violet", 53, 3]], { traits: [has("evadeChance", 2)] });
    line("magic head", "Wizard Hat", [["Blue", 3], ["Green", 13], ["Red", 30, 2], ["Violet", 49, 3]]);
    line("shield", "Round Shield", [["Bronze", 2], ["Steel", 12], ["Golden", 35, 2], ["Shadow", 57, 3]]);
    line("shield", "Kite Shield", [["Bronze", 7], ["Steel", 19], ["Golden", 47, 2], ["Shadow", 71, 3]], { shape: { mdf: 0.1 } });
    line("shield", "Tower Shield", [["Bronze", 10], ["Steel", 27, 2], ["Golden", 55, 3], ["Shadow", 82, 3]], { shape: { def: 0.12, agi: -0.08 }, traits: [has("guardDamage", 80)] });
    line("heavy charm", "Gauntlet", [["Bronze", 5], ["Steel", 16], ["Golden", 40, 2], ["Shadow", 63, 3]]);
    line("heavy charm", "Greaves", [["Bronze", 8], ["Steel", 22], ["Golden", 45, 2], ["Shadow", 69, 3]], { shape: { atk: -0.12, def: 0.06, agi: 0.06 } });
    line("charm", "Gloves", [["Green", 5], ["Blue", 17], ["Red", 33, 2], ["Violet", 52, 3]], { shape: { atk: 0.12, def: 0.06 } });
    line("charm", "Boots", [["Green", 4], ["Blue", 15], ["Red", 32, 2], ["Violet", 51, 3]], { shape: { agi: 0.2, def: 0.05 } });
    line("charm", "Scarf", [["Green", 6], ["Blue", 18], ["Red", 35, 2], ["Violet", 56, 3]], { shape: { luk: 0.2, mdf: 0.08 } });
    return rows.concat([
      ["Thorn Mail", "Thorn Mail", "heavy body", 22, 3, { traits: [has("thorns", 15)], unleash: [["Strangling Vines", 25, { when: "phys" }]], desc: "Hugging its wearer is a mistake you make once." }],
      ["Storm Mail", "Storm Mail", "heavy body", 30, 3, { traits: [tough("thunder")], unleash: [["Jolt", 28, { power: 150 }]] }],
      ["Healing Mail", "Healing Mail", "heavy body", 41, 3, { traits: [has("hpRegen", 3)], unleash: [["Mend Wounds", 25, { aim: "self" }]] }],
      ["Dragon Mail", "Dragon Mail", "heavy body", 72, 4, { traits: [tough("fire", 40), never("Burn", "Terrified")], unleash: [["Firestorm", 25]] }],
      ["Never-Ending Mail", "Split Armor", "heavy body", 90, 5, { traits: [rate("mhp", 110)], unleash: [["Revive", 100, { when: "fall", aim: "self", times: 1, power: 300 }], ["Protect", 30, { aim: "self" }]], desc: "It has been broken a hundred times, and its wearer never." }],

      ["Leaf Cloak", "Leaf Cloak", "light body", 24, 3, { traits: [has("hpRegen", 2)], unleash: [["Regrowth", 40, { aim: "self", lowHp: 60 }]] }],
      ["Smoke Cloak", "Smoke Cloak", "light body", 33, 3, { traits: [has("evadeChance", 10)], unleash: [["Smoke Screen", 50, { when: "dodge" }]], desc: "Strike at it, and there is only smoke." }],
      ["Vampire Cloak", "Vampire Cloak", "light body", 54, 4, { traits: [never("Bleed", "Charmed")], unleash: [["Life Drain", 30, { power: 200 }]] }],
      ["Cloak of the Lost", "Dark Mist", "light body", 74, 4, { traits: [has("evadeChance", 12)], unleash: [["Vanish", 25], ["Wall of Thorns", 20, { when: "phys" }]] }],

      ["Flamebath Robe", "Flamebath Robe", "magic body", 23, 3, { traits: [tough("fire")], unleash: [["Group Heal", 50, { element: "fire" }]], desc: "Fire that hits it turns into a warm bath for the whole party." }],
      ["Snowfall Robe", "Snowfall Robe", "magic body", 34, 3, { traits: [tough("ice")], unleash: [["Blizzard", 50, { element: "ice", power: 150 }], ["Blizzard", 12, { when: "phys" }]] }],
      ["Star Robe", "Star Robe", "magic body", 57, 4, { traits: [has("mpRegen", 3)], unleash: [["Falling Stars", 30, { when: "magic" }]] }],
      ["Phoenix Robe", "Phoenix Robe", "magic body", 73, 4, { traits: [drinks("fire")], unleash: [["Resurrection", 70, { when: "fall", aim: "self", times: 1 }]], desc: "Out of the ashes, once in every battle." }],
      ["Angel's Robe", "Angel's Robe", "magic body", 91, 5, { traits: [has("magicDamage", 85)], unleash: [["Miracle", 45, { lowHp: 40, times: 2 }]] }],

      ["Fox Mask", "Fox Mask", "light head", 27, 3, { traits: [has("evadeChance", 6)], unleash: [["Shadow Step", 50, { when: "dodge", times: 2 }]] }],
      ["Shadow Mask", "Shadow Mask", "light head", 59, 4, { traits: [has("critChance", 6)], unleash: [["Evil Curse", 25, { when: "phys", power: 150 }]] }],
      ["Silver Tiara", "Silver Tiara", "magic head", 21, 2, { traits: [never("Silenced")] }],
      ["Witch's Hat", "Witch's Hat", "magic head", 37, 3, { unleash: [["Frog Hex", 22]], desc: "Whoever pokes the witch goes home as a frog." }],
      ["Golden Tiara", "Golden Tiara", "magic head", 66, 4, { traits: [never("Silenced", "Confused"), has("mpCost", 90)] }],

      ["Spiked Shield", "Spiked Shield", "shield", 24, 3, { traits: [has("thorns", 10)], unleash: [["Shield Bash", 60, { when: "guard" }]], desc: "Guard with it, and the enemy regrets it." }],
      ["Frost Shield", "Frost Shield", "shield", 36, 3, { traits: [tough("ice")], unleash: [["Frost Breath", 50, { when: "guard", power: 130 }]] }],
      ["Mirror Shield", "Mirror Shield", "shield", 43, 4, { traits: [has("magicReflect", 15)], unleash: [["Mirror", 25, { when: "magic", aim: "self" }]] }],
      ["Sun Shield", "Sun Shield", "shield", 64, 4, { unleash: [["Holy Ground", 45, { when: "guard" }], ["Shield Wall", 12]] }],
      ["Feather Buckler", "Feather Buckler", "buckler", 14, 2, { traits: [has("evadeChance", 6)] }],
      ["Quiver", "Quiver", "buckler", 6, 1, { shape: { def: -0.2, atk: 0.15 } }],
      ["Throwing Hook", "Grappling Hook", "buckler", 26, 2, { shape: { atk: 0.1 }, unleash: [["Trip", 18, { when: "phys" }]] }],
      ["Parrying Fan", "Crane Fan", "buckler", 48, 3, { traits: [has("counterAttack", 12), has("evadeChance", 5)] }],
      ["Spellbook", "Blue Tome", "tome", 5, 1, {}],
      ["Book of Herbs", "Green Tome", "tome", 17, 2, { traits: [never("Poison")], unleash: [["Regrowth", 15]] }],
      ["Book of Flames", "Red Tome", "tome", 28, 3, { traits: [tough("fire", 70)], unleash: [["Ember Rain", 28, { power: 130 }]] }],
      ["Book of Prayers", "White Tome", "tome", 42, 3, { unleash: [["Healing Rain", 50, { lowHp: 50, times: 2 }]] }],
      ["Book of Secrets", "Black Tome", "tome", 67, 4, { traits: [has("mpRegen", 2)], unleash: [["Silence", 25, { when: "magic" }], ["Black Hole", 12]] }],

      ["Leather Belt", "Leather Belt", "charm", 3, 1, { shape: { def: 0.15 }, params: { mhp: 10 } }],
      ["Champion's Belt", "Champion's Belt", "charm", 42, 3, { shape: { atk: 0.2 }, params: { mhp: 80 } }],
      ["Ruby Ring", "Ruby Ring", "charm", 12, 2, { shape: { atk: 0.15 }, traits: [tough("fire", 70)] }],
      ["Sapphire Ring", "Sapphire Ring", "charm", 12, 2, { shape: { mat: 0.15 }, traits: [tough("ice", 70)] }],
      ["Emerald Ring", "Emerald Ring", "charm", 14, 2, { shape: { agi: 0.15 }, traits: [never("Poison", "Deadly Poison")] }],
      ["Onyx Ring", "Onyx Ring", "charm", 38, 3, { traits: [has("critChance", 8), never("Curse")] }],
      ["Diamond Ring", "Diamond Ring", "charm", 58, 4, { shape: { mdf: 0.2 }, traits: [has("magicDamage", 85)] }],
      ["Guardian Band", "Guardian Band", "charm", 31, 3, { shape: { def: 0.12 }, unleash: [["Protect", 25, { aim: "self" }]] }],
      ["Ember Band", "Ember Band", "charm", 25, 2, { shape: { mdf: 0.1 }, traits: [tough("fire", 60)], unleash: [["Fire Ward", 100, { element: "fire", times: 1 }]] }],
      ["Sun Amulet", "Sun Amulet", "charm", 20, 2, { shape: { mdf: 0.1 }, traits: [has("hpRegen", 3)] }],
      ["Moon Amulet", "Moon Amulet", "charm", 20, 2, { shape: { mdf: 0.1 }, traits: [has("mpRegen", 3)] }],
      ["Sea Amulet", "Sea Amulet", "charm", 35, 3, { shape: { mdf: 0.15 }, traits: [never("Soaked", "In a Bubble")], unleash: [["Spring of Magic", 15, { when: "magic", times: 1 }]] }],
      ["Heart Amulet", "Heart Amulet", "charm", 16, 3, { shape: { mdf: 0.1 }, unleash: [["Heal", 60, { aim: "self", lowHp: 35 }]], desc: "It beats faster when its wearer is in trouble." }],
      ["Ruby Earrings", "Ruby Earrings", "charm", 23, 2, { shape: { mdf: 0.08 }, traits: [never("Charmed", "Confused")] }],
      ["Sapphire Earrings", "Sapphire Earrings", "charm", 23, 2, { shape: { mdf: 0.08 }, traits: [never("Sleep", "Silenced")] }],
      ["Jade Earrings", "Jade Earrings", "charm", 28, 2, { shape: { mdf: 0.08 }, traits: [has("magicEvade", 8)] }],
      ["Pearl Bracelet", "Pearl Bracelet", "charm", 10, 2, { shape: { mdf: 0.1 }, params: { mmp: 20 } }],
      ["Amber Bracelet", "Amber Bracelet", "charm", 18, 2, { shape: { agi: 0.1 }, traits: [tough("thunder", 60)] }],
      ["Wing Boots", "Wing Boots", "charm", 46, 4, { shape: { agi: 0.3 }, traits: [has("evadeChance", 8), starts("Float")] }],
      ["Spark Charm", "Star Dust", "charm", 40, 4, { shape: { luk: 0.15 }, traits: [has("unleashChance", 150)], desc: "Whatever else its wearer has on wakes up more often." }],
      ["Echo Bell", "Golden Bell", "charm", 55, 4, { shape: { mat: 0.1 }, traits: [has("unleashPower", 130)], desc: "Every skill its wearer's gear unleashes rings out louder." }],
      ["Phoenix Charm", "Phoenix Feather Charm", "charm", 50, 4, { shape: { mdf: 0.12 }, unleash: [["Revive", 100, { when: "fall", aim: "self", times: 1 }]], desc: "Gets its wearer back up, once in every battle." }],
      ["Crown of Echoes", "Trophy", "charm", 98, 5, { shape: { atk: 0.15, mat: 0.15 }, traits: [has("unleashChance", 200), has("unleashPower", 125)] }],
    ]);
  },
  /** What each of the ready-made classes can use. Everything else is ruled out for them,
   *  a type you add later is not. */
  CLASS_GEAR: {
    Warrior: ["Dagger|Sword|Axe|Spear|Club", "General Armor|Light Armor|Heavy Armor|Shield"],
    Mage: ["Dagger|Staff|Wand", "General Armor|Magic Armor"],
    Cleric: ["Staff|Wand|Claw|Club", "General Armor|Magic Armor|Light Armor|Shield"],
    Rogue: ["Dagger|Sword|Bow|Claw", "General Armor|Light Armor"],
    Paladin: ["Sword|Spear|Club", "General Armor|Light Armor|Heavy Armor|Shield"],
    Ranger: ["Dagger|Sword|Spear|Bow", "General Armor|Light Armor"],
    "Dark Knight": ["Sword|Axe|Spear", "General Armor|Light Armor|Heavy Armor|Shield"],
    Sage: ["Dagger|Staff|Wand", "General Armor|Magic Armor"],
  },
  /** Trophies of the big ones: [weapon or armor, 1 in so many]. */
  GEAR_DROPS: {
    "Orc Warchief": ["Temper Axe", 8], "Old Treant": ["Leaf Bow", 4], Minotaur: ["Quake Axe", 4], Vampire: ["Vampire Cloak", 8], Phoenix: ["Flamebath Robe", 3],
    Hydra: ["Venom Fang", 3], Kraken: ["Tide Trident", 3], Reaper: ["Moonlit Scythe", 6], "Red Dragon": ["Dragon Claws", 5], "Ice Dragon": ["Frostbrand", 3],
    "Swamp Witch": ["Witch's Hat", 10], "Fire Spirit": ["Firestarter Wand", 12],
  },
  /** Add the ready-made gear, what the first eight pieces unleash, and what each class can use. */
  addGearLibrary(project) {
    const types = RA.defaultTypes(), states = RA.defaultStates();
    const find = (list, name, what) => {
      const found = list.find((x) => x.name === name);
      if (!found) throw new Error("No built-in " + what + " is called " + name);
      return found;
    };
    const unleashes = (rows) => rows.map(([skill, chance, more]) => ({ skillId: find(project.skills, skill, "skill").id, chance, ...more }));
    const ARMOR = { "heavy body": [4, 4], "light body": [3, 4], "magic body": [2, 4], "heavy head": [4, 3], "light head": [3, 3], "magic head": [2, 3],
      shield: [5, 2], buckler: [3, 2], tome: [2, 2], "heavy charm": [4, 5], charm: [1, 5] };
    const add = (list, [name, icon, kind, level, rarity, more], n) => {
      const armor = ARMOR[kind], strength = (armor ? 4 + 0.75 * level : 4 + 0.8 * level) * [1, 1, 1.05, 1.1, 1.18, 1.3][rarity], params = {};
      const shape = { ...RA.GEAR_SHAPES[kind] };
      for (const [k, v] of Object.entries(more.shape || {})) shape[k] = (shape[k] || 0) + v;
      for (const [k, v] of Object.entries(shape)) { const by = Math.round(strength * v); if (by) params[k] = by; }
      const cost = (40 + 8 * Math.pow(level, 1.75)) * [1, 1, 1.4, 2, 3, 5][rarity] * (armor ? 0.7 : 1), step = cost < 1000 ? 10 : 100;
      list.push({
        id: RA.GEAR_BASE + n, name, icon: RA.iconNamed(icon) || find(states, icon, "icon").icon, price: Math.round(cost / step) * step,
        ...(armor ? { atypeId: armor[0], etypeId: armor[1] } : { wtypeId: find(types.weaponTypes, kind, "weapon type").id }), rarityId: rarity,
        params: { ...params, ...more.params },
        ...(more.desc ? { desc: more.desc } : {}),
        ...(more.traits ? { traits: more.traits.flat().map((t) => ({ ...t, ...(t.type === "state" ? { key: t.key.replace(/[^:]+$/, (s) => String(find(states, s, "state").id)) } : {}) })) } : {}),
        ...(more.unleash ? { unleash: unleashes(more.unleash) } : {}),
      });
    };
    Object.assign(find(project.weapons, "Flame Sword", "weapon"), { rarityId: 2, traits: [RA.MONSTER_TRAITS.strikes("fire")], unleash: unleashes([["Fireball", 20]]) });
    Object.assign(find(project.weapons, "Gale Bow", "weapon"), { rarityId: 2, unleash: unleashes([["Gust", 20]]) });
    RA.WEAPON_ROWS().forEach((row, n) => add(project.weapons, row, n));
    RA.ARMOR_ROWS().forEach((row, n) => add(project.armors, row, n));
    for (const [name, gear] of Object.entries(RA.CLASS_GEAR)) {
      const [weapons, armors] = gear.map((g) => g.split("|"));
      find(project.classes, name, "class").cannotWear = {
        weaponTypes: types.weaponTypes.filter((t) => !weapons.includes(t.name)).map((t) => t.id),
        armorTypes: types.armorTypes.filter((t) => !armors.includes(t.name)).map((t) => t.id),
      };
    }
    for (const [name, [piece, denominator]] of Object.entries(RA.GEAR_DROPS)) {
      const enemy = find(project.enemies, name, "enemy"), weapon = project.weapons.find((w) => w.name === piece);
      enemy.drops = [...(enemy.drops || []), { kind: weapon ? "weapon" : "armor", id: (weapon || find(project.armors, piece, "armor")).id, denominator }];
    }
    return project;
  },
  // How a trait is written below.
  MONSTER_TRAITS: {
    weak: (key, value) => ({ type: "element", key, value: value || 150 }),
    tough: (key, value) => ({ type: "element", key, value: value == null ? 50 : value }),
    drinks: (key) => ({ type: "element", key: "absorb:" + key, value: 100 }),
    strikes: (key) => ({ type: "element", key: "attack:" + key, value: 100 }),
    gives: (state, value) => ({ type: "state", key: "attack:" + state, value }),
    never: (...states) => states.map((s) => ({ type: "state", key: "resist:" + s, value: 100 })),
    starts: (state) => ({ type: "state", key: "start:" + state, value: 100 }),
    touch: (state, value) => ({ type: "state", key: "touch:" + state, value }),
    has: (key, value) => ({ type: "special", key, value: value == null ? 100 : value }),
    falls: (skill) => ({ type: "special", key: "fallSkill", value: skill }),
  },
  // Enemies: name, picture, colour (null = the picture's own), category, level, shape
  // (HP, Attack, Defense, Magic, Magic Def, Agility against an even fighter of that
  // level), what it does, traits, and the rest. An action is [skill, how often, more];
  // "" is a plain attack and guard/wait/flee/call are written as they are.
  MONSTER_ROWS() {
    const { weak, tough, drinks, strikes, gives, never, starts, touch, has, falls } = RA.MONSTER_TRAITS;
    const hurt = (pct) => ({ cond: { kind: "hpBelow", pct } }), first = { cond: { kind: "turn", a: 1, b: 0 } };
    const every = (b, a) => ({ kind: "turn", a: a == null ? b : a, b }), crowd = { cond: { kind: "notAlone" } };
    const item = (name, denominator) => ({ kind: "item", name, denominator });
    const DEAD = never("Bleed", "Poison", "Deadly Poison", "Sleep"), MADE = never("Bleed", "Poison", "Deadly Poison", "Sleep", "Charmed", "Terrified");
    return [
      ["Sewer Rat", "rat", null, "Beast", 1, [0.8, 1, 0.8, 0.5, 0.8, 1.6], [["", 5], ["Bite", 2], ["flee", 3, hurt(35)]], [gives("Sick", 15), weak("fire", 125)], { drops: [item("Herbal Tonic", 6)] }],
      ["Goblin Sneak", "goblin", null, "Humanoid", 2, [0.9, 1.05, 0.9, 0.6, 0.8, 1.4], [["", 5, { aim: "weak" }], ["Cheap Shot", 3], ["flee", 2, { ...hurt(30), say: "{name} has seen enough!" }]], [has("critChance", 10)], { gold: 1.6, drops: [item("Potion", 5)] }],
      ["Web Spider", "spider", null, "Insect", 3, [0.9, 1, 0.9, 1, 0.8, 1.2], [["", 5], ["Sticky Web", 4, { aim: "fresh" }]], [gives("Poison", 25), weak("fire")], {}],
      ["Giant Toad", "toad", null, "Beast", 3, [1.2, 0.95, 0.9, 1, 1, 0.8], [["", 4], ["Sticky Tongue", 3], ["Toxic Spit", 2], ["Mud Shot", 1]], [touch("Poison", 30), tough("poison", 0), weak("ice", 130)], {}],
      ["Spiked Snail", "snail", null, "Beast", 3, [1, 0.9, 1.7, 0.8, 1.2, 0.4], [["", 4], ["Raise Spikes", 3, { times: 2 }], ["guard", 2]], [has("thorns", 25), weak("thunder", 130), has("guardDamage", 25)], {}],
      ["Wild Boar", "boar", null, "Beast", 4, [1.1, 1.1, 1, 0.4, 0.7, 1], [["", 5], ["Gore", 3, { ready: 1, say: "{name} paws at the ground." }]], [has("critChance", 8), weak("ice", 125)], { drops: [item("Golden Apple", 12)] }],
      ["Rock Crab", "crab", null, "Sea Creature", 4, [0.9, 1.05, 1.6, 0.5, 0.8, 0.6], [["", 4], ["Pincer Snip", 4], ["guard", 2]], [has("physDamage", 70), weak("thunder"), tough("ice", 70)], {}],
      ["Snapping Plant", "plant", null, "Plant", 4, [1.1, 1, 0.9, 1.1, 1, 0.5], [["", 3], ["Bite", 3], ["Strangling Vines", 3, { aim: "fresh" }]], [has("hpRegen", 5), weak("fire", 160), tough("poison", 30)], {}],
      ["Prickly Cactus", "cactus", null, "Plant", 4, [1.1, 0.9, 1.2, 0.8, 1, 0.4], [["", 3], ["Needle Storm", 4], ["wait", 2, { say: "{name} just stands there and looks harmless." }]], [has("thorns", 35), weak("ice", 140), tough("fire", 80)], {}],
      ["Jellyfish", "jellyfish", null, "Sea Creature", 5, [0.8, 0.8, 0.7, 1.15, 1.2, 0.8], [["", 2], ["Jolt", 5], ["Bubble Trap", 2]], [touch("Shocked", 40), drinks("thunder"), weak("fire", 130)], {}],
      ["Razorfish", "piranha", null, "Sea Creature", 5, [0.75, 1, 0.7, 0.5, 0.7, 1.6], [["", 4], ["Feeding Frenzy", 3, { cond: { kind: "heroHurt", pct: 60 }, aim: "weak", say: "{name} smells blood!" }], ["Bite", 3]], [gives("Bleed", 25), weak("thunder", 170)], {}],
      ["Horned Beetle", "beetle", null, "Insect", 5, [1, 1.1, 1.5, 0.4, 0.8, 0.8], [["", 4], ["Gore", 3], ["guard", 1]], [has("physDamage", 75), weak("fire", 125), weak("ice", 125)], {}],
      ["Zombie", "zombie", null, "Undead", 5, [1.3, 1, 0.8, 0.4, 0.7, 0.4], [["", 5], ["Bite", 3]], [has("riseAgain", 40), gives("Plague", 12), weak("fire", 160), ...DEAD], {}],
      ["Bandit", "bandit", null, "Humanoid", 5, [0.95, 1.05, 0.9, 0.5, 0.9, 1.3], [["", 5, { aim: "weak" }], ["Cheap Shot", 3], ["Smoke Escape", 4, { ...hurt(25), say: "{name} grabs the loot!" }]], [has("critChance", 15), has("evadeChance", 8)], { gold: 3, drops: [item("Hi-Potion", 6)] }],
      ["Will-o'-Wisp", "wisp", null, "Spirit", 5, [0.6, 0.5, 0.7, 1.2, 1.5, 1.5], [["Dancing Lights", 5], ["Vanish", 2, { times: 2 }], ["", 1]], [has("physDamage", 40), has("evadeChance", 15), weak("magic", 140), ...DEAD], { drops: [item("Ether", 8)] }],
      ["Scorpion", "scorpion", null, "Insect", 6, [0.9, 1.1, 1.3, 0.5, 0.7, 1.1], [["", 4], ["Poison Stinger", 4, { aim: "fresh" }], ["Pincer Snip", 2]], [tough("poison", 0), tough("fire", 60), weak("ice")], {}],
      ["Storm Hawk", "hawk", null, "Beast", 6, [0.8, 1.1, 0.7, 0.9, 0.9, 1.8], [["", 4], ["Dive Attack", 3, { ready: 1, say: "{name} climbs high into the sky." }], ["Gust", 2]], [has("evadeChance", 20), tough("thunder", 30), has("hitChance", 5)], {}],
      ["Living Bomb", "bomb", null, "Construct", 6, [0.7, 0.8, 1, 1, 0.9, 0.5], [["wait", 5, { say: "{name} goes tick, tick, tick..." }], ["", 3]], [falls("Self-Destruct"), weak("fire", 200), weak("ice", 60), ...MADE], {}],
      ["Scarecrow", "scarecrow", null, "Construct", 6, [1, 1, 0.8, 1, 0.8, 0.9], [["wait", 6, { ...first, say: "{name} hangs there. It is only straw... is it?" }], ["", 4], ["Terrible Wail", 3]], [has("critChance", 10), weak("fire", 200), ...MADE], {}],
      ["Magma Slime", "slime", "#e0562c", "Slime", 6, [1.1, 1, 1, 1.1, 0.8, 0.7], [["", 4], ["Lava Spit", 3]], [drinks("fire"), touch("Burn", 30), has("splitChance", 30), weak("ice", 170)], {}],
      ["Frost Slime", "slime", "#7cc8f0", "Slime", 6, [1.1, 1, 1, 1.1, 1, 0.7], [["", 4], ["Frost Breath", 2]], [drinks("ice"), touch("Chilled", 35), has("splitChance", 30), weak("fire", 170)], {}],
      ["Goblin Shaman", "goblin", "#8a6ac0", "Humanoid", 6, [0.85, 0.7, 0.8, 1.15, 1.2, 1.1], [["", 2], ["Dark Mending", 6, { cond: { kind: "friendHurt", pct: 60 } }], ["Battle Drums", 3, { times: 2, ...crowd }], ["Fireball", 4]], [has("mpRegen", 5)], { mp: 40, drops: [item("Ether", 5)] }],
      ["Cave Bear", "bear", null, "Beast", 7, [1.4, 1.1, 1, 0.4, 0.7, 0.8], [["", 4], ["Raking Claws", 3], ["Body Slam", 2], ["Lose Temper", 8, { ...hurt(45), times: 1, say: "{name} stands up and roars!" }]], [has("critChance", 10), tough("ice", 70)], { drops: [item("Golden Apple", 6)] }],
      ["Rock Turtle", "turtle", null, "Beast", 7, [1.2, 0.95, 1.9, 0.6, 1.1, 0.3], [["", 3], ["guard", 3], ["Crushing Shell", 3], ["Harden", 2, { times: 2 }]], [has("guardDamage", 20), has("critEvade", 100), weak("thunder", 130)], {}],
      ["Pumpkin Fiend", "pumpkin", null, "Plant", 7, [1, 0.9, 1, 1.15, 0.9, 0.9], [["", 2], ["Ember Hex", 4], ["Dizzy Pollen", 3, { say: "{name} grins from ear to ear." }]], [falls("Dizzy Pollen"), tough("fire", 50), weak("ice", 140), ...never("Confused", "Terrified")], {}],
      ["Blood Bat", "bat", "#c03848", "Beast", 7, [0.75, 1.05, 0.7, 0.8, 0.8, 1.7], [["", 4], ["Blood Kiss", 4, { aim: "strong" }]], [has("lifeSteal", 40), has("evadeChance", 18), weak("fire", 130), weak("thunder", 130)], {}],
      ["Mimic", "mimic", null, "Construct", 8, [1.2, 1.25, 1.4, 0.8, 1, 0.7], [["wait", 20, { ...first, say: "What a lovely treasure chest!" }], ["", 4], ["Bite", 3], ["Feeding Frenzy", 2], ["Lose Temper", 3, { ...hurt(50), times: 1 }]], [has("critChance", 20), weak("fire", 130), ...MADE], { gold: 5, drops: [item("Hi-Potion", 2), item("Mega Ether", 4)] }],
      ["Fire Spirit", "elemental", "#f0642c", "Elemental", 8, [0.95, 1, 0.8, 1.2, 1.1, 1.1], [["", 2], ["Lava Spit", 4], ["Fireball", 3]], [drinks("fire"), strikes("fire"), touch("Burn", 35), weak("ice", 200), has("physDamage", 70)], {}],
      ["Ice Spirit", "elemental", "#7ac4f0", "Elemental", 8, [0.95, 1, 1, 1.2, 1.1, 0.9], [["", 2], ["Ice Shard", 4], ["Deep Freeze", 2, { aim: "strong" }]], [drinks("ice"), strikes("ice"), touch("Chilled", 35), weak("fire", 200), has("physDamage", 70)], {}],
      ["Storm Spirit", "elemental", "#e8d450", "Elemental", 8, [0.85, 1, 0.8, 1.2, 1.1, 1.5], [["", 2], ["Jolt", 4], ["Chain Lightning", 2]], [drinks("thunder"), strikes("thunder"), touch("Shocked", 35), has("evadeChance", 15), has("physDamage", 70), weak("poison", 130)], {}],
      ["Lizard Warrior", "lizardman", null, "Humanoid", 8, [1.05, 1.1, 1.15, 0.6, 0.8, 1], [["", 5], ["Tail Sweep", 3], ["guard", 1]], [has("counterAttack", 25), weak("ice", 160), tough("poison", 50)], {}],
      ["Mummy", "mummy", null, "Undead", 8, [1.25, 1.05, 1, 0.9, 0.9, 0.6], [["", 4], ["Grave Grip", 3], ["Evil Curse", 3, { aim: "fresh" }]], [touch("Curse", 20), weak("fire", 180), ...DEAD], { gold: 1.5 }],
      ["Dream Cap", "shroom", "#6a8ae0", "Plant", 8, [1.05, 0.8, 1, 1.1, 1.3, 0.6], [["", 2], ["Sleep Spores", 5], ["Lick Wounds", 3, { ...hurt(50), times: 2 }], ["Life Drain", 2, { aim: "strong" }]], [touch("Sleep", 25), weak("fire", 160), ...never("Sleep")], {}],
      ["Snow Wolf", "wolf", "#dce8f4", "Beast", 8, [1, 1.1, 0.9, 0.7, 0.9, 1.5], [["", 5, { aim: "weak" }], ["Pounce", 3], ["Battle Howl", 6, { ...crowd, times: 1 }]], [strikes("ice"), tough("ice", 20), weak("fire"), has("critChance", 12)], {}],
      ["Watching Eye", "eye", null, "Demon", 9, [0.95, 0.8, 0.9, 1.2, 1.4, 1], [["", 2], ["Stone Gaze", 3, { aim: "fresh" }], ["Arcane Blast", 4, { aim: "magic" }], ["wait", 1, { say: "{name} stares." }]], [has("magicReflect", 20), weak("physical", 125), ...never("Blind")], {}],
      ["Harpy", "harpy", null, "Beast", 9, [0.9, 1.05, 0.8, 1.05, 1, 1.6], [["", 4], ["Gust", 3], ["Sweet Song", 2, { aim: "strong", say: "{name} begins to sing." }], ["Raking Claws", 3]], [has("evadeChance", 18), weak("thunder", 160)], {}],
      ["Cursed Tome", "tome", null, "Construct", 9, [0.8, 0.5, 0.8, 1.3, 1.5, 0.9], [["Flying Pages", 4], ["Fireball", 2], ["Thunder", 2], ["Word of Silence", 3, { aim: "magic" }], ["Mana Thief", 6, { cond: { kind: "mpBelow", pct: 30 } }]], [has("magicReflect", 25), weak("fire", 200), ...MADE], { mp: 60, drops: [item("Mega Ether", 10)] }],
      ["Haunted Blade", "blade", null, "Spirit", 9, [0.8, 1.2, 1.4, 0.7, 0.8, 1.4], [["", 4], ["Phantom Blades", 3], ["Shadow Edge", 2]], [has("counterAttack", 30), has("critChance", 15), has("evadeChance", 10), weak("magic", 130), ...MADE], {}],
      ["Thunder Eel", "serpent", "#e8cc40", "Sea Creature", 9, [1, 1.05, 0.9, 1.1, 0.9, 1.2], [["", 3], ["Jolt", 4], ["Tail Sweep", 2], ["Tidal Wave", 1, { ready: 1 }]], [drinks("thunder"), touch("Shocked", 30), weak("poison", 130)], {}],
      ["Bone Mage", "skeleton", "#8fa8e0", "Undead", 9, [0.85, 0.7, 0.8, 1.2, 1.2, 1], [["", 1], ["Raise Dead", 8, { times: 2 }], ["Ice Shard", 4], ["Evil Curse", 2]], [has("riseAgain", 30), weak("magic", 125), ...DEAD], { mp: 70 }],
      ["Gargoyle", "gargoyle", null, "Construct", 10, [1.05, 1.1, 1.6, 0.8, 1, 0.9], [["wait", 8, { ...first, say: "The statue moves its eyes." }], ["", 4], ["Dive Attack", 3], ["Harden", 3, { times: 2 }]], [has("physDamage", 70), weak("thunder", 125), ...MADE, ...never("Turning to Stone", "Turned to Stone")], {}],
      ["Swamp Witch", "witch", null, "Humanoid", 10, [0.95, 0.7, 0.8, 1.2, 1.3, 1], [["", 1], ["Frog Hex", 4, { aim: "strong" }], ["Toxic Spit", 3], ["Dark Mending", 4, { cond: { kind: "friendHurt", pct: 50 } }], ["call:Giant Toad", 4, { times: 2, say: "Come here, my slimy darling!" }]], [has("magicDamage", 70), has("mpRegen", 5), ...never("Frog")], { mp: 80, gold: 1.5, drops: [item("Herbal Tonic", 2), item("Ether", 3)] }],
      ["Yeti", "yeti", null, "Beast", 10, [1.4, 1.1, 1, 0.9, 0.8, 0.8], [["", 4], ["Giant Snowball", 4], ["Frost Breath", 2], ["Lose Temper", 5, { ...hurt(35), times: 1 }]], [tough("ice", 0), weak("fire", 170), ...never("Chilled", "Frozen")], {}],
      ["Clockwork Guard", "clockwork", null, "Construct", 10, [1.1, 1.15, 1.5, 0.4, 0.8, 0.7], [["", 4], ["Wind Up", 4, { cond: every(3, 1) }], ["Big Club", 2], ["guard", 1]], [weak("thunder", 180), has("critEvade", 100), tough("poison", 0), ...MADE], { gold: 1.5 }],
      ["Cyclops", "cyclops", null, "Humanoid", 11, [1.7, 1.25, 1, 0.4, 0.7, 0.5], [["", 5], ["Big Club", 3, { ready: 1, say: "{name} lifts the club." }], ["Rockslide", 2]], [has("hitChance", 75), weak("thunder", 125)], { gold: 1.6 }],
      ["Sandworm", "sandworm", null, "Beast", 11, [1.6, 1.15, 1, 0.8, 0.8, 0.8], [["", 4], ["Quicksand", 3], ["Blinding Sand", 2], ["Body Slam", 3, { ready: 1, say: "{name} dives under the sand!" }]], [tough("fire", 50), tough("thunder", 30), weak("ice", 160)], {}],
      ["Dark Sorcerer", "sorcerer", null, "Humanoid", 12, [0.9, 0.6, 0.8, 1.25, 1.4, 1], [["Fireball", 3], ["Ice Shard", 3], ["Thunder", 3], ["Warding Chant", 4, { times: 2 }], ["Mana Thief", 8, { cond: { kind: "mpBelow", pct: 25 } }]], [has("magicEvade", 15), has("magicDamage", 70), weak("physical", 120)], { mp: 90, gold: 1.4, drops: [item("Mega Ether", 6)] }],
      ["Black Knight", "darkknight", null, "Humanoid", 13, [1.25, 1.15, 1.5, 0.7, 1, 0.9], [["", 4], ["Shadow Edge", 3], ["guard", 2], ["Royal Order", 3, { times: 1, ...crowd }]], [has("counterAttack", 25), has("guardDamage", 30), has("critChance", 8), weak("magic", 125)], { gold: 1.5 }],
      ["Iron Golem", "golem", "#7f93b0", "Construct", 14, [1.6, 1.2, 1.9, 0.4, 0.8, 0.4], [["", 4], ["Body Slam", 3], ["Rockslide", 2, { ready: 1 }], ["Harden", 2, { times: 1 }]], [has("physDamage", 60), weak("thunder", 170), has("critEvade", 100), tough("poison", 0), ...MADE], {}],
      // Bosses.
      ["King Slime", "kingslime", null, "Slime", 7, [5, 1.05, 1, 0.9, 1, 0.7], [["", 4], ["Body Slam", 3, { ready: 1, say: "{name} squishes itself flat..." }], ["call:Slime", 4, { times: 3, say: "Blub! Blub blub!" }], ["Royal Order", 2, { times: 2, ...crowd }]], [has("splitChance", 8), weak("fire", 130), ...never("Sleep", "Stun")], { boss: true, drops: [item("Golden Apple", 1)] }],
      ["Queen Wasp", "wasp", "#e05a3c", "Insect", 9, [4, 1.05, 0.9, 0.8, 0.8, 1.5], [["", 4], ["Poison Stinger", 3], ["call:Wasp", 5, { times: 3, say: "{name} buzzes an order." }], ["Battle Howl", 3, { times: 2, ...crowd }]], [has("evadeChance", 12), weak("fire", 140), tough("poison", 0), ...never("Sleep", "Stun")], { boss: true, drops: [item("Hi-Potion", 1)] }],
      ["Orc Warchief", "orc", "#b04a38", "Humanoid", 11, [4.5, 1.15, 1.1, 0.5, 0.9, 0.9], [["", 4], ["Axe Whirl", 3], ["Battle Drums", 3, { times: 2, ...crowd }], ["call:Orc Brute", 3, { times: 2, say: "To me, brothers!" }], ["Lose Temper", 6, { ...hurt(35), times: 1 }]], [has("critChance", 12), has("counterAttack", 10), ...never("Stun", "Sleep", "Charmed")], { boss: true, drops: [item("Hi-Potion", 1), item("Elixir", 4)] }],
      ["Old Treant", "treant", null, "Plant", 12, [5.5, 1.05, 1.3, 1, 1.1, 0.4], [["", 3], ["Strangling Vines", 3, { aim: "fresh" }], ["Stampede", 2], ["Lick Wounds", 3, { ...hurt(60), times: 3 }], ["call:Snapping Plant", 3, { times: 2, say: "Something grows between its roots." }]], [has("hpRegen", 1), weak("fire", 170), tough("ice", 60), tough("poison", 40), ...never("Stun", "Sleep", "Blind")], { boss: true, drops: [item("Golden Apple", 1), item("Life Elixir", 4)] }],
      ["Minotaur", "minotaur", null, "Humanoid", 13, [4.5, 1.25, 1.1, 0.4, 0.8, 1], [["", 4], ["Axe Whirl", 3], ["Gore", 4, { ready: 1, say: "{name} lowers its horns." }], ["Lose Temper", 8, { ...hurt(40), times: 1, say: "{name} sees red!" }]], [has("critChance", 15), weak("magic", 120), ...never("Stun", "Sleep", "Terrified")], { boss: true, drops: [item("Elixir", 3)] }],
      ["Vampire", "vampire", null, "Undead", 14, [4.5, 1.1, 1, 1.2, 1.2, 1.3], [["", 3], ["Blood Kiss", 4, { aim: "strong" }], ["Sweet Song", 2, { say: "Look into my eyes..." }], ["call:Blood Bat", 3, { times: 2, say: "Children of the night!" }], ["Vanish", 2, { times: 2 }]], [has("lifeSteal", 30), has("evadeChance", 10), weak("fire", 140), weak("magic", 120), ...DEAD, ...never("Stun")], { boss: true, drops: [item("Elixir", 3)] }],
      ["Phoenix", "phoenix", null, "Elemental", 16, [4, 1.15, 0.9, 1.2, 1.2, 1.5], [["", 3], ["Phoenix Dive", 4, { ready: 1 }], ["Inferno", 3], ["Lick Wounds", 2, { ...hurt(40), times: 2 }]], [has("riseAgain", 60), drinks("fire"), touch("Burn", 40), weak("ice", 170), ...never("Stun", "Sleep", "Burn")], { boss: true, drops: [item("Phoenix Feather", 1), item("Phoenix Feather", 2)] }],
      ["Pit Demon", "demon", null, "Demon", 16, [5, 1.15, 1.1, 1.15, 1.1, 1], [["", 4], ["Fire Breath", 3, { ready: 1, say: "{name} takes a deep breath." }], ["Count to Doom", 2, { aim: "strong", times: 2 }], ["call:Cinder Imp", 3, { times: 2, say: "Come and play, little ones!" }], ["Lose Temper", 5, { ...hurt(30), times: 1 }]], [tough("fire", 0), tough("poison", 50), weak("ice", 140), ...never("Stun", "Sleep", "Charmed", "Terrified", "Doom")], { boss: true, drops: [item("Elixir", 2)] }],
      ["Hydra", "hydra", null, "Dragon", 17, [5.5, 1.05, 1.1, 1.05, 1, 1], [["", 4], ["Bite", 4], ["Acid Spray", 3], ["Toxic Spit", 2], ["Lick Wounds", 3, { ...hurt(50), times: 3, say: "{name} grows a new head!" }]], [has("actionTimes", 100), has("hpRegen", 1), weak("fire", 160), tough("poison", 0), ...never("Stun", "Sleep", "Poison", "Deadly Poison")], { boss: true, drops: [item("Life Elixir", 2)] }],
      ["Kraken", "kraken", null, "Sea Creature", 18, [6, 1.15, 1, 1.15, 1, 0.9], [["", 3], ["Tentacle Squeeze", 4], ["Tidal Wave", 3, { ready: 1, say: "The water pulls back..." }], ["Ink Cloud", 4, { cond: every(4, 2) }], ["Feeding Frenzy", 2]], [has("attackTimes", 100), weak("thunder", 180), tough("fire", 60), tough("ice", 60), ...never("Stun", "Sleep", "Blind")], { boss: true, drops: [item("Life Elixir", 2)] }],
      ["Reaper", "reaper", null, "Undead", 19, [5, 1.2, 1, 1.2, 1.3, 1.4], [["", 3], ["Soul Reap", 4], ["Count to Doom", 3, { times: 3 }], ["Terrible Wail", 3], ["Life Drain", 3, hurt(50)]], [has("physDamage", 75), has("critChance", 15), has("evadeChance", 10), ...DEAD, ...never("Stun", "Doom", "Terrified", "Curse")], { boss: true, drops: [item("Elixir", 1)] }],
      ["Red Dragon", "dragon", null, "Dragon", 20, [6.5, 1.2, 1.3, 1.2, 1.2, 1], [["", 4], ["Fire Breath", 4, { ready: 1, say: "{name} takes a deep breath." }], ["Tail Sweep", 3], ["Raking Claws", 3], ["Lose Temper", 8, { ...hurt(35), times: 1, say: "{name} roars. The ground shakes!" }]], [has("actionTimes", 40), drinks("fire"), weak("ice", 150), has("critEvade", 50), ...never("Stun", "Sleep", "Charmed", "Terrified", "Burn")], { boss: true, drops: [item("Elixir", 1), item("Life Elixir", 2)] }],
      ["Ice Dragon", "dragon", "#6ab4e8", "Dragon", 20, [6.5, 1.15, 1.3, 1.25, 1.3, 1], [["", 4], ["Frost Breath", 4, { ready: 1, say: "{name} takes a deep breath." }], ["Deep Freeze", 3, { aim: "strong" }], ["Tail Sweep", 3], ["Warding Chant", 4, { ...hurt(50), times: 2 }]], [has("actionTimes", 40), drinks("ice"), touch("Chilled", 30), weak("fire", 150), has("critEvade", 50), ...never("Stun", "Sleep", "Charmed", "Terrified", "Frozen", "Chilled")], { boss: true, drops: [item("Elixir", 1), item("Life Elixir", 2)] }],
    ];
  },
  // What makes the starter game's own twelve different from each other: extra rows for
  // their Actions list, their traits, and their category.
  STARTER_MONSTERS() {
    const { weak, tough, drinks, gives, never, touch, has } = RA.MONSTER_TRAITS;
    const hurt = (pct) => ({ cond: { kind: "hpBelow", pct } }), crowd = { cond: { kind: "notAlone" } };
    return {
      Slime: { category: "Slime", traits: [has("splitChance", 20), weak("fire", 130)] },
      "Cave Bat": { category: "Beast", traits: [has("evadeChance", 12), has("lifeSteal", 25), weak("thunder", 130)] },
      "Orc Brute": { category: "Humanoid", actions: [["Lose Temper", 5, { ...hurt(40), times: 1, say: "{name} is getting angry!" }]], traits: [has("critChance", 8)] },
      Ghost: { category: "Spirit", actions: [["Life Drain", 2]], traits: [has("physDamage", 65), weak("magic", 130), ...never("Poison", "Bleed")] },
      Golem: { category: "Construct", actions: [["Harden", 2, { times: 1 }], ["Rockslide", 1, { ready: 1 }]], traits: [has("physDamage", 80), weak("thunder", 130), ...never("Poison", "Bleed", "Sleep")] },
      Wasp: { category: "Insect", traits: [has("evadeChance", 12), weak("fire", 130)] },
      "Dusk Wolf": { category: "Beast", actions: [["Battle Howl", 3, { ...crowd, times: 1 }]], traits: [has("critChance", 12), weak("fire", 120)] },
      Gloomcap: { category: "Plant", actions: [["Sleep Spores", 1]], traits: [touch("Poison", 30), weak("fire"), tough("poison", 30)] },
      Boneguard: { category: "Undead", traits: [has("riseAgain", 25), weak("magic", 120), ...never("Poison", "Bleed")] },
      "Cinder Imp": { category: "Demon", traits: [drinks("fire"), weak("ice", 160), has("evadeChance", 8)] },
      Shardling: { category: "Elemental", traits: [has("magicReflect", 20), weak("physical", 120), tough("ice", 50)] },
      "Mire Serpent": { category: "Beast", traits: [tough("poison", 0), weak("ice", 140), gives("Bleed", 10)] },
    };
  },
  // What the built-in enemies are like when they walk about on the map: a kind from
  // FOE_KINDS (src/shared/map-foe.ts) and what is different about this one. `helper`
  // names the enemy that comes to help.
  MONSTERS_ON_MAP() {
    const kind = (kind, more) => ({ kind, ...(more || {}) }), slow = { speed: 2 }, fast = { speed: 4 };
    const boss = (attacks, ...phases) => ({ kind: "boss", attacks, phases }), at = (below, more) => ({ below, pace: 3, ...more });
    return {
      Slime: kind("wanderer", slow), "Cave Bat": kind("chaser", { idle: "wander", attacks: [], touch: true, sight: 5, leash: 10 }),
      "Orc Brute": kind("guard", { attacks: ["strike", "slam"], speed: 2 }), Ghost: kind("wanderer", { walls: false, sight: 6, speed: 2, leash: 0 }),
      Golem: kind("guard", { attacks: ["slam"], speed: 1, push: 0, steady: true, pace: 1 }), Wasp: kind("charger", { ...fast, sight: 5 }),
      "Dusk Wolf": kind("chaser", { call: 6 }), Gloomcap: kind("ambusher", { attacks: ["ring"], fight: "stay", pace: 1 }), Boneguard: kind("guard"),
      "Cinder Imp": kind("archer", { attacks: ["shot", "skill"] }), Shardling: kind("turret", { attacks: ["spread"] }), "Mire Serpent": kind("ambusher", { attacks: ["strike", "charge"], sight: 3 }),
      "Sewer Rat": kind("wanderer", { fleeAt: 35, sight: 4 }), "Goblin Sneak": kind("chaser", { sight: 6, fleeAt: 30, leash: 10 }), "Web Spider": kind("ambusher", { sight: 3 }),
      "Giant Toad": kind("charger", { ...slow, sight: 5 }), "Spiked Snail": kind("wanderer", { speed: 1, push: 0 }), "Wild Boar": kind("charger"), "Rock Crab": kind("patroller", { speed: 2, push: 0 }),
      "Snapping Plant": kind("ambusher", { fight: "stay", push: 0 }), "Prickly Cactus": kind("turret", { attacks: ["ring"], touch: true, sight: 4 }), Jellyfish: kind("wanderer", { speed: 1, sight: 3 }),
      Razorfish: kind("chaser", { attacks: [], touch: true }), "Horned Beetle": kind("charger", slow), Zombie: kind("chaser", { speed: 1, sight: 6 }),
      Bandit: kind("patroller", { fleeAt: 25, call: 6 }), "Will-o'-Wisp": kind("archer", { fight: "chase", attacks: ["shot"], sight: 5, walls: false }), Scorpion: kind("wanderer", { attacks: ["strike"] }),
      "Storm Hawk": kind("charger", { ...fast, sight: 7 }), "Living Bomb": kind("chaser", { attacks: ["slam"], sight: 5, speed: 3, pace: 1 }), Scarecrow: kind("ambusher", { sight: 3, idle: "stand" }),
      "Magma Slime": kind("wanderer", { attacks: ["shot"] }), "Frost Slime": kind("wanderer", { attacks: ["shot"] }), "Goblin Shaman": kind("archer", { attacks: ["shot", "skill"], call: 7 }),
      "Cave Bear": kind("guard", { idle: "wander", attacks: ["strike", "slam"] }), "Rock Turtle": kind("guard", { speed: 1, push: 0, attacks: ["slam"] }), "Pumpkin Fiend": kind("turret", { attacks: ["spread", "skill"] }),
      "Blood Bat": kind("chaser", { attacks: ["charge"], touch: true }), Mimic: kind("ambusher", { idle: "stand", sight: 1, attacks: ["strike", "charge"], speed: 3 }),
      "Fire Spirit": kind("archer", { attacks: ["shot", "spread"] }), "Ice Spirit": kind("archer", { attacks: ["shot", "ring"], ...slow }), "Storm Spirit": kind("archer", { attacks: ["spread"], ...fast }),
      "Lizard Warrior": kind("patroller", { call: 5 }), Mummy: kind("guard", { speed: 1, sight: 6 }), "Dream Cap": kind("turret", { attacks: ["ring", "skill"], sight: 5, pace: 1 }), "Snow Wolf": kind("chaser", { attacks: ["strike", "charge"], call: 7 }),
      "Watching Eye": kind("turret", { attacks: ["shot", "spread"] }), Harpy: kind("charger", { ...fast, attacks: ["charge", "spread"] }), "Cursed Tome": kind("archer", { attacks: ["spread", "skill"] }),
      "Haunted Blade": kind("chaser", { attacks: ["strike", "charge"], pace: 3 }), "Thunder Eel": kind("patroller", { attacks: ["strike", "ring"] }), "Bone Mage": kind("archer", { attacks: ["shot", "skill"] }),
      Gargoyle: kind("ambusher", { idle: "stand", attacks: ["strike", "charge"], sight: 3, push: 0 }), "Swamp Witch": kind("archer", { attacks: ["shot", "skill"] }), Yeti: kind("chaser", { attacks: ["slam", "shot"], speed: 3 }),
      "Clockwork Guard": kind("patroller", { idle: "square", push: 0, steady: true }), Cyclops: kind("guard", { attacks: ["slam", "shot"], speed: 2, push: 0 }), Sandworm: kind("ambusher", { attacks: ["slam", "charge"], sight: 4 }),
      "Dark Sorcerer": kind("archer", { attacks: ["skill", "spread", "ring"] }), "Black Knight": kind("guard", { attacks: ["strike", "charge"], sight: 7, leash: 12, steady: true }),
      "Iron Golem": kind("guard", { attacks: ["slam", "ring"], speed: 1, push: 0, steady: true }),
      "King Slime": boss(["slam", "charge"], at(60, { say: "Blub! Blub blub!", helper: "Slime", count: 2 }), at(30, { attacks: ["slam", "ring"], speed: 4, say: "{name} wobbles with rage!" })),
      "Queen Wasp": boss(["charge", "spread"], at(65, { say: "{name} buzzes an order.", helper: "Wasp", count: 2 }), at(30, { attacks: ["charge", "ring"], speed: 5 })),
      "Orc Warchief": boss(["strike", "slam"], at(60, { say: "To me, brothers!", helper: "Orc Brute", count: 1 }), at(30, { attacks: ["strike", "slam", "charge"], pace: 4, speed: 4, say: "{name} loses his temper!" })),
      "Old Treant": { ...boss(["slam", "ring"], at(50, { say: "Something grows between its roots.", helper: "Snapping Plant", count: 2 })), speed: 1 },
      Minotaur: boss(["charge", "strike"], at(40, { attacks: ["charge", "slam"], pace: 4, speed: 4, say: "{name} sees red!" })),
      Vampire: boss(["strike", "spread"], at(60, { say: "Children of the night!", helper: "Blood Bat", count: 2 }), at(25, { attacks: ["charge", "ring"], speed: 5 })),
      Phoenix: boss(["charge", "spread"], at(50, { attacks: ["charge", "ring"], speed: 5 })),
      "Pit Demon": boss(["slam", "spread"], at(60, { say: "Come and play, little ones!", helper: "Cinder Imp", count: 2 }), at(30, { attacks: ["slam", "ring", "charge"], pace: 4 })),
      Hydra: { ...boss(["strike", "spread"], at(60, { attacks: ["strike", "spread", "ring"], say: "{name} grows a new head!" }), at(30, { pace: 4, say: "{name} grows another head!" })), speed: 2 },
      Kraken: { ...boss(["slam", "ring"], at(50, { attacks: ["slam", "ring", "spread"], say: "The water boils!" })), speed: 2 },
      Reaper: boss(["strike", "charge", "ring"], at(50, { pace: 4, speed: 5 })),
      "Red Dragon": boss(["spread", "slam", "strike"], at(60, { attacks: ["spread", "charge", "ring"] }), at(30, { pace: 4, speed: 4, say: "{name} roars. The ground shakes!" })),
      "Ice Dragon": boss(["spread", "slam", "strike"], at(60, { attacks: ["ring", "charge", "slam"] }), at(30, { pace: 4, speed: 4, say: "A freezing wind rises!" })),
    };
  },
  // Troops, by the names of who is in them. A boss's troop has the boss's name.
  MONSTER_TROOP_ROWS: [
    ["Rat Pack", "Sewer Rat", "Sewer Rat", "Sewer Rat"], ["Goblin Ambush", "Goblin Sneak", "Goblin Shaman", "Goblin Sneak"], ["Spider Nest", "Web Spider", "Web Spider"],
    ["Swamp Choir", "Giant Toad", "Giant Toad", "Giant Toad"], ["Slow but Sharp", "Spiked Snail", "Rock Turtle", "Spiked Snail"], ["Boar Charge", "Wild Boar", "Wild Boar"],
    ["Beach Party", "Rock Crab", "Jellyfish", "Rock Crab"], ["Hungry Garden", "Snapping Plant", "Gloomcap"], ["River Teeth", "Razorfish", "Razorfish", "Razorfish"],
    ["Beetle Duel", "Horned Beetle", "Horned Beetle"], ["Walking Dead", "Zombie", "Zombie", "Zombie"], ["Highway Robbers", "Bandit", "Bandit"],
    ["Ghost Lights", "Will-o'-Wisp", "Will-o'-Wisp", "Will-o'-Wisp"], ["Desert Sting", "Scorpion", "Prickly Cactus", "Scorpion"], ["Storm Wings", "Storm Hawk", "Harpy", "Storm Hawk"],
    ["Short Fuses", "Living Bomb", "Cinder Imp", "Living Bomb"], ["Harvest Night", "Pumpkin Fiend", "Scarecrow", "Pumpkin Fiend"], ["Slime Rainbow", "Magma Slime", "Slime", "Frost Slime"],
    ["Bear's Cave", "Cave Bear"], ["Sleeping Stones", "Golem"], ["Blood Moon", "Blood Bat", "Blood Bat", "Blood Bat"], ["Not a Treasure Chest", "Mimic"], ["Elemental Trio", "Fire Spirit", "Storm Spirit", "Ice Spirit"],
    ["Lizard Patrol", "Lizard Warrior", "Lizard Warrior"], ["Tomb Guards", "Boneguard", "Mummy", "Boneguard"], ["Sweet Dreams", "Dream Cap", "Dream Cap"], ["Snow Hunt", "Snow Wolf", "Yeti", "Snow Wolf"],
    ["Staring Contest", "Watching Eye", "Watching Eye"], ["Haunted Library", "Cursed Tome", "Haunted Blade", "Cursed Tome"], ["Stormy Waters", "Thunder Eel", "Thunder Eel"],
    ["Bone Choir", "Boneguard", "Bone Mage", "Boneguard"], ["Stone Watch", "Gargoyle", "Gargoyle"], ["Witch's Hut", "Giant Toad", "Swamp Witch"], ["Broken Workshop", "Clockwork Guard", "Living Bomb", "Clockwork Guard"],
    ["One-Eyed Giant", "Cyclops"], ["Under the Sand", "Sandworm"], ["The Black Guard", "Black Knight", "Dark Sorcerer"], ["Iron Gate", "Iron Golem"],
    ["Boss: King Slime", "King Slime"], ["Boss: Queen Wasp", "Wasp", "Queen Wasp", "Wasp"], ["Boss: Orc Warchief", "Orc Warchief", "Orc Brute"], ["Boss: Old Treant", "Old Treant"], ["Boss: Minotaur", "Minotaur"],
    ["Boss: Vampire", "Vampire"], ["Boss: Phoenix", "Phoenix"], ["Boss: Pit Demon", "Pit Demon"], ["Boss: Hydra", "Hydra"], ["Boss: Kraken", "Kraken"], ["Boss: Reaper", "Reaper"], ["Boss: Red Dragon", "Red Dragon"], ["Boss: Ice Dragon", "Ice Dragon"],
  ],
  /** An even fighter of a level, and what beating it pays. */
  monsterStats(level, shape, more) {
    const [hp, atk, def, mat, mdf, agi] = shape, at = (base, grow, times) => Math.max(1, Math.round((base + grow * level) * times));
    const stats = { mhp: at(26, 9.5, hp), atk: at(9, 1.9, atk), def: at(5, 1.3, def), mat: at(9, 1.9, mat), mdf: at(5, 1.3, mdf), agi: at(6, 0.9, agi) };
    if (more.mp) stats.mmp = more.mp;
    const worth = (6 + 2 * level + 0.9 * level * level) * (more.boss ? 5 : 1);
    return { stats, exp: Math.round(worth), gold: Math.round(worth * 1.2 * (more.gold || 1)) };
  },
  /** Give `project` (the starter game, with its own few skills, enemies and troops) all
   *  the built-in ones after them. */
  addMonsterLibrary(project) {
    const find = (list, name, what) => {
      const found = list.find((x) => x.name === name);
      if (!found) throw new Error("No built-in " + what + " is called " + name);
      return found.id;
    };
    const { skills, enemies, troops, items } = project, states = RA.defaultStates();
    const categories = RA.defaultTypes().enemyCategories, art = typeof AtlasArt !== "undefined" && AtlasArt.battlers;
    const stateId = (name) => find(states, name, "state");
    RA.addSkillRows(project, RA.MONSTER_SKILL_ROWS);
    const waiting = []; // enemies can call one that comes later in the list
    const actionOf = ([what, weight, more]) => {
      const row = { skillId: 0, weight, ...JSON.parse(JSON.stringify(more || {})) }, call = /^call:(.+)/.exec(what);
      if (call) { row.act = "call"; waiting.push([row, call[1]]); }
      else if (/^(guard|wait|flee)$/.test(what)) row.act = what;
      else if (what) row.skillId = find(skills, what, "skill");
      return row;
    };
    const traitOf = (t) => ({
      ...t,
      ...(t.type === "state" ? { key: t.key.replace(/:(.+)$/, (_m, name) => ":" + stateId(name)) } : {}),
      ...(t.key === "fallSkill" ? { value: find(skills, t.value, "skill") } : {}),
    });
    for (const [name, more] of Object.entries(RA.STARTER_MONSTERS())) {
      const e = enemies.find((x) => x.name === name);
      e.actions.push(...(more.actions || []).map(actionOf));
      e.traits = more.traits.map(traitOf);
      e.categoryId = find(categories, more.category, "category");
    }
    for (const [name, sprite, color, category, level, shape, actions, traits, more] of RA.MONSTER_ROWS()) {
      enemies.push({
        id: enemies.length + 1, name, sprite, color: color || (art && art.COLORS[sprite]) || "#5aa84f", ...RA.monsterStats(level, shape, more),
        actions: actions.map(actionOf), traits: traits.map(traitOf),
        ...(more.drops ? { drops: more.drops.map((d) => ({ kind: d.kind, id: find(items, d.name, "item"), denominator: d.denominator })) } : {}),
        categoryId: find(categories, category, "category"), ...(more.boss ? { boss: true } : {}),
      });
    }
    for (const [row, name] of waiting) row.enemyId = find(enemies, name, "enemy");
    for (const [name, map] of Object.entries(RA.MONSTERS_ON_MAP())) {
      for (const phase of map.phases || []) if (phase.helper) phase.helper = find(enemies, phase.helper, "enemy");
      enemies.find((x) => x.name === name).map = map;
    }
    for (const [name, ...members] of RA.MONSTER_TROOP_ROWS) troops.push({ id: troops.length + 1, name, enemies: members.map((m) => find(enemies, m, "enemy")) });
    return project;
  },
  // ---- the built-in states -------------------------------------------------
  // One row each: name, color, turns ("3-5", or "-" for no countdown), and what is
  // special about it. The headings are STATE_GROUPS in src/shared/state-rules.ts.
  // States name each other ("Frozen") here and get ids below. A row's place decides
  // its id and its icon, so new states go in a list of their own AFTER the last one;
  // scripts/build-icon-set.mjs paints an icon for each and says when one is missing.
  STATE_ICON_BASE: 90000,
  // The icons for items, weapons, armor and skills, by heading, in the order of their
  // numbers (from MORE_ICON_BASE up). scripts/build-icon-set.mjs writes this list from
  // scripts/item-icons.mjs, where new icons are added.
  MORE_ICON_BASE: 91000,
  MORE_ICONS: [
    ["Weapons", "Bronze Dagger|Steel Dagger|Golden Dagger|Crystal Dagger|Ember Dagger|Shadow Dagger|Bronze Short Sword|Steel Short Sword|Golden Short Sword|Crystal Short Sword|Ember Short Sword|Shadow Short Sword|Bronze Long Sword|Steel Long Sword|Golden Long Sword|Crystal Long Sword|Ember Long Sword|Shadow Long Sword|Bronze Greatsword|Steel Greatsword|Golden Greatsword|Crystal Greatsword|Ember Greatsword|Shadow Greatsword|Bronze Katana|Steel Katana|Golden Katana|Crystal Katana|Ember Katana|Shadow Katana|Bronze Scimitar|Steel Scimitar|Golden Scimitar|Crystal Scimitar|Ember Scimitar|Shadow Scimitar|Bronze Rapier|Steel Rapier|Golden Rapier|Crystal Rapier|Ember Rapier|Shadow Rapier|Bronze Axe|Steel Axe|Golden Axe|Crystal Axe|Ember Axe|Shadow Axe|Bronze Greataxe|Steel Greataxe|Golden Greataxe|Crystal Greataxe|Ember Greataxe|Shadow Greataxe|Bronze Hammer|Steel Hammer|Golden Hammer|Crystal Hammer|Ember Hammer|Shadow Hammer|Bronze Mace|Steel Mace|Golden Mace|Crystal Mace|Ember Mace|Shadow Mace|Bronze Spear|Steel Spear|Golden Spear|Crystal Spear|Ember Spear|Shadow Spear|Bronze Halberd|Steel Halberd|Golden Halberd|Crystal Halberd|Ember Halberd|Shadow Halberd|Bronze Trident|Steel Trident|Golden Trident|Crystal Trident|Ember Trident|Shadow Trident|Bronze Scythe|Steel Scythe|Golden Scythe|Crystal Scythe|Ember Scythe|Shadow Scythe|Bronze Staff|Steel Staff|Golden Staff|Crystal Staff|Ember Staff|Shadow Staff|Bronze Crook|Steel Crook|Golden Crook|Crystal Crook|Ember Crook|Shadow Crook|Bronze Wand|Steel Wand|Golden Wand|Crystal Wand|Ember Wand|Shadow Wand|Bronze Bow|Steel Bow|Golden Bow|Crystal Bow|Ember Bow|Shadow Bow|Bronze Crossbow|Steel Crossbow|Golden Crossbow|Crystal Crossbow|Ember Crossbow|Shadow Crossbow|Bronze Flail|Steel Flail|Golden Flail|Shadow Flail|Bronze Claws|Steel Claws|Golden Claws|Shadow Claws|Bronze Throwing Star|Steel Throwing Star|Golden Throwing Star|Shadow Throwing Star|Bronze Pistol|Steel Pistol|Golden Pistol|Shadow Pistol|Leather Whip|Thorn Whip|Wooden Boomerang|Moon Boomerang|Quiver|Slingshot|Crane Fan|Wave Fan|Bard's Harp|Silver Harp"],
    ["Armor", "Bronze Helm|Steel Helm|Golden Helm|Shadow Helm|Bronze Great Helm|Steel Great Helm|Golden Great Helm|Shadow Great Helm|Bronze Horned Helm|Steel Horned Helm|Golden Horned Helm|Shadow Horned Helm|Bronze Breastplate|Steel Breastplate|Golden Breastplate|Shadow Breastplate|Bronze Chainmail|Steel Chainmail|Golden Chainmail|Shadow Chainmail|Bronze Round Shield|Steel Round Shield|Golden Round Shield|Shadow Round Shield|Bronze Kite Shield|Steel Kite Shield|Golden Kite Shield|Shadow Kite Shield|Bronze Tower Shield|Steel Tower Shield|Golden Tower Shield|Shadow Tower Shield|Bronze Gauntlet|Steel Gauntlet|Golden Gauntlet|Shadow Gauntlet|Bronze Greaves|Steel Greaves|Golden Greaves|Shadow Greaves|Red Cap|Blue Cap|Green Cap|Violet Cap|Red Wizard Hat|Blue Wizard Hat|Green Wizard Hat|Violet Wizard Hat|Red Hood|Blue Hood|Green Hood|Violet Hood|Red Tunic|Blue Tunic|Green Tunic|Violet Tunic|Red Robe|Blue Robe|Green Robe|Violet Robe|Red Cloak|Blue Cloak|Green Cloak|Violet Cloak|Red Gloves|Blue Gloves|Green Gloves|Violet Gloves|Red Boots|Blue Boots|Green Boots|Violet Boots|Red Scarf|Blue Scarf|Green Scarf|Violet Scarf|Leather Belt|Champion's Belt|Fox Mask|Shadow Mask|Silver Tiara|Golden Tiara|Ruby Ring|Sapphire Ring|Emerald Ring|Diamond Ring|Onyx Ring|Guardian Band|Ember Band|Sun Amulet|Moon Amulet|Sea Amulet|Heart Amulet|Ruby Earrings|Sapphire Earrings|Jade Earrings|Pearl Bracelet|Amber Bracelet"],
    ["Potions", "Red Potion|Orange Potion|Yellow Potion|Green Potion|Teal Potion|Blue Potion|Violet Potion|Pink Potion|Red Tonic|Orange Tonic|Yellow Tonic|Green Tonic|Teal Tonic|Blue Tonic|Violet Tonic|Pink Tonic|Red Brew|Orange Brew|Yellow Brew|Green Brew|Teal Brew|Blue Brew|Violet Brew|Pink Brew|Red Vial|Orange Vial|Yellow Vial|Green Vial|Teal Vial|Blue Vial|Violet Vial|Pink Vial|Red Jug|Orange Jug|Yellow Jug|Green Jug|Teal Jug|Blue Jug|Violet Jug|Pink Jug|Red Heart Elixir|Orange Heart Elixir|Yellow Heart Elixir|Green Heart Elixir|Teal Heart Elixir|Blue Heart Elixir|Violet Heart Elixir|Pink Heart Elixir"],
    ["Food", "Red Apple|Green Apple|Pear|Banana|Orange|Lemon|Lime|Peach|Plum|Purple Grapes|Green Grapes|Cherries|Strawberry|Watermelon|Pumpkin|Carrot|Corn|Tomato|Onion|Red Onion|Cabbage|Chili Pepper|Green Pepper|Bread Loaf|Baguette|Croissant|Pretzel|Berry Pie|Apple Pie|Strawberry Cake|Chocolate Cake|Cookie|Pink Donut|Chocolate Donut|Cherry Candy|Mint Candy|Ice Cream|Egg|Fried Egg|Roast Meat|Raw Steak|Blue Fish|Red Fish|Golden Fish|Shrimp|Rice Ball|Salmon Sushi|Tuna Sushi|Tomato Soup|Hearty Stew|Pizza Slice|Sandwich|Honey Jar|Berry Jam|Foamy Mug|Grape Soda|Hot Tea|Cocoa|Milk Bottle|Meat Skewer|Acorn|Honeycomb"],
    ["Plants and materials", "Green Herb|Red Herb|Blue Herb|Golden Herb|Frost Herb|Daisy|Red Flower|Blue Flower|Violet Flower|Red Tulip|Golden Tulip|White Tulip|Pink Lotus|Moon Lotus|Lucky Clover|Red Mushroom|Brown Mushroom|Glowing Mushroom|Poison Mushroom|Seeds|Magic Beans|Log|Planks|White Feather|Raven Feather|Fire Feather|Sky Feather|Scallop Shell|Spiral Shell|Pearl|Black Pearl|Red Coral|Blue Coral|Starfish|Bone|Beast Fang|Dragon Fang|Sharp Talon|Beast Horn|Demon Horn|Unicorn Horn|Green Scales|Red Dragon Scales|Blue Dragon Scales|Golden Scales|Brown Hide|White Pelt|Wool|Black Wool|Red Thread|Golden Thread|Blue Cloth|Red Cloth|Silk|Rope|Copper Ore|Iron Ore|Gold Ore|Mythril Ore|Copper Ingot|Iron Ingot|Gold Ingot|Mythril Ingot|Blue Crystal|Red Crystal|Green Crystal|Violet Crystal|Golden Crystal|Clear Crystal|Pink Crystal|Round Ruby|Round Sapphire|Round Topaz|Round Opal|Aquamarine Drop|Amethyst Drop|Garnet Drop|Square Emerald|Square Onyx|Square Rose Quartz|Coal|Green Jelly|Blue Jelly|Red Jelly|Star Dust|Fairy Dust|Dragon Egg|Forest Egg|Night Egg"],
    ["Tools and treasures", "Lantern|Ghost Lantern|Torch|Blue Torch|Candle|Red Candle|Treasure Map|Compass|Telescope|Hourglass|Magic Hourglass|Rusty Key|Silver Key|Golden Key|Skeleton Key|Padlock|Money Bag|Red Pouch|Backpack|Pickaxe|Golden Pickaxe|Shovel|Hoe|Sickle|Watering Can|Fishing Rod|Water Bucket|Milk Bucket|Saw|Scissors|Anvil|Mortar and Pestle|Golden Bell|Silver Bell|Wooden Flute|Silver Flute|Lute|War Drum|Letter|Royal Letter|Old Scroll|Magic Scroll|Sealed Scroll|Blue Sealed Scroll|Red Tome|Blue Tome|Green Tome|Violet Book|Black Tome|White Tome|Quill and Ink|Magnifying Glass|Hand Mirror|Crystal Ball|Red Die|White Die|Rag Doll|Teddy Bear|Stone Idol|Golden Idol|Trophy|Gold Medal|Silver Medal|Bronze Medal|Red Flag|Blue Flag|Ticket|Gold Coin|Silver Coin|Copper Coin|Stack of Coins|Stack of Silver|Tent|Campfire|Dynamite|Smoke Bomb|Bear Trap|Grappling Hook|Anchor|Ship's Wheel|Message in a Bottle|Tombstone|Umbrella|Heart Container|Paw Charm"],
    ["Magic", "Fire Bolt|Fire Orb|Fire Rain|Fire Wave|Fire Crescent|Fire Lance|Fire Burst|Fire Nova|Fire Ward|Fire Pillar|Ice Bolt|Ice Orb|Ice Rain|Ice Wave|Ice Crescent|Ice Lance|Ice Burst|Ice Nova|Ice Ward|Ice Pillar|Thunder Bolt|Thunder Orb|Thunder Rain|Thunder Wave|Thunder Crescent|Thunder Lance|Thunder Burst|Thunder Nova|Thunder Ward|Thunder Pillar|Water Bolt|Water Orb|Water Rain|Water Wave|Water Crescent|Water Lance|Water Burst|Water Nova|Water Ward|Water Pillar|Wind Bolt|Wind Orb|Wind Rain|Wind Wave|Wind Crescent|Wind Lance|Wind Burst|Wind Nova|Wind Ward|Wind Pillar|Earth Bolt|Earth Orb|Earth Rain|Earth Wave|Earth Crescent|Earth Lance|Earth Burst|Earth Nova|Earth Ward|Earth Pillar|Light Bolt|Light Orb|Light Rain|Light Wave|Light Crescent|Light Lance|Light Burst|Light Nova|Light Ward|Light Pillar|Shadow Bolt|Shadow Orb|Shadow Rain|Shadow Wave|Shadow Crescent|Shadow Lance|Shadow Burst|Shadow Nova|Shadow Ward|Shadow Pillar|Poison Bolt|Poison Orb|Poison Rain|Poison Wave|Poison Crescent|Poison Lance|Poison Burst|Poison Nova|Poison Ward|Poison Pillar|Arcane Bolt|Arcane Orb|Arcane Rain|Arcane Wave|Arcane Crescent|Arcane Lance|Arcane Burst|Arcane Nova|Arcane Ward|Arcane Pillar"],
    ["Techniques", "Quick Slash|Blood Slash|Golden Slash|Dark Slash|Triple Slash|Fierce Claws|Cross Slash|Crimson Cross|Holy Cross Slash|Whirlwind Slash|Fire Whirl|Shadow Whirl|Triple Thrust|Dragon Thrust|Ground Smash|Meteor Smash|Straight Punch|Iron Punch|Rising Fist|Burning Fist|Shield Bash|Holy Bash|War Cry|Rally|Terrible Roar|Taunting Shout|Take Aim|Weak Spot|Hunter's Mark|Three Arrows|Fire Arrows|Poison Arrows|Arrow Rain|Star Arrow Rain|Piercing Arrow|Flaming Arrow|Frozen Arrow|Storm Arrow|Light Arrow|Venom Arrow|Quick Step|Shadow Step|Charge|Backstab|Assassinate|Pickpocket|Snatch|Smoke Screen|Poison Smoke|Dark Mist|Silent Steps|Broken Shield|Split Armor|Mighty Arm|Giant's Arm|Venom Blade|Bleeding Blade|Twin Daggers|Crossed Swords|Crossed Axes|Sword and Star|Soul Sword|Blood Sword"],
    ["Help and trouble", "Green Cross|Golden Cross|Healing Heart|Healing Light|Nature's Heart|Party Hearts|Healing Rain|Healing Spring|Angel's Grace|Fallen Wings|Prayer|Dark Prayer|Hex Barrier|Golden Barrier|Dark Barrier|Red Aura|Blue Aura|Golden Aura|Violet Aura|Green Aura|Rise|Great Rise|Magic Rise|Fall|Magic Fall|Bright Idea|Hypnosis|Dizzy Spin|Whirlpool|Star Circle|Blood Circle|Holy Circle|Portal|Shadow Gate|Falling Meteor|Ice Comet|Shooting Star|Dark Star|Black Hole|Galaxy|Magic Hand|Fire Hand|Shadow Hand|Tornado|Fire Tornado|Earthquake|Lava Quake|Climbing Thorns|Blood Vines|Stop Time|Haste Clock|Slow Clock|Lullaby|Battle Hymn|Healing Song|Holy Grail|Life Exchange|Evil Eye|Dragon's Might|Phoenix Flame|Reaper"],
    ["Weapons", "Wooden Club|Knotted Cudgel|Spiked Club|Thorn Club|Stone Club|Bone Club|Frying Pan|Bronze Great Club|Steel Great Club|Golden Great Club|Crystal Great Club|Ember Great Club|Shadow Great Club|Ember Claws|Crystal Claws|Iron Knuckles|Tiger Knuckles|Dragon Claws|Frost Claws|Flame Tongue|Frostbrand|Thunder Edge|Sunblade|Venom Fang|Moon Dagger|Quake Axe|Blood Axe|Storm Spear|Tide Trident|Leaf Bow|Star Bow|Healer's Staff|Sage's Staff|Firestarter Wand|Snow Wand|Holy Hammer|Thunder Hammer"],
    ["Armor", "Flamebath Robe|Snowfall Robe|Phoenix Robe|Star Robe|Angel's Robe|Thorn Mail|Storm Mail|Dragon Mail|Healing Mail|Smoke Cloak|Vampire Cloak|Leaf Cloak|Mirror Shield|Spiked Shield|Sun Shield|Frost Shield|Feather Buckler|Wing Boots|Phoenix Feather Charm|Witch's Hat"],
  ],
  /** The number of a built-in icon by its name ("Fire Bolt"). */
  iconNamed(name) {
    if (!RA.iconNumbers) RA.iconNumbers = new Map(RA.MORE_ICONS.flatMap((group) => group[1].split("|")).map((n, i) => [n, RA.MORE_ICON_BASE + i]));
    return RA.iconNumbers.get(name);
  },
  STATE_ROWS() {
    const stat = (key, value) => ({ type: "param", key, value });
    const element = (key, value) => ({ type: "element", key, value });
    const special = (key, value) => ({ type: "special", key, value: value == null ? 100 : value });
    const noSkills = (...types) => types.map((t) => ({ type: "skill", key: "sealType:" + t, value: 100 }));
    const gives = (name, value) => ({ type: "state", key: "attack:" + name, value });
    const immune = (...names) => names.map((n) => ({ type: "state", key: "resist:" + n, value: 100 }));
    const strikes = (key) => ({ type: "element", key: "attack:" + key, value: 100 });
    const others = (names, own) => names.filter((n) => n !== own);
    const BLADES = ["Flaming Weapon", "Icy Weapon", "Thunder Weapon", "Poisoned Blade", "Magic Weapon"];
    const STANCES = ["Attack Stance", "Defense Stance", "Mage Stance", "Swift Stance", "Meditating"];
    const blade = (name, says, ...traits) => ({ replaces: others(BLADES, name), traits, msgAdd: says });
    const stance = (name, says, ...traits) => ({ replaces: others(STANCES, name), traits, msgAdd: says, msgEnd: "{name} relaxes." });
    const road = (steps, says, ...traits) => ({ forever: true, removeAtEnd: false, stepsToRemove: steps, traits, msgAdd: says });
    return {
      "Hurts every turn": [
        ["Deadly Poison", "#6fae3a", "4-6", { hpTurn: -20, element: "poison", effect: "poison", replaces: ["Poison"], msgAdd: "{name} is badly poisoned!", msgEnd: "{name} gets over the poison." }],
        ["Frostbite", "#8fd4f4", "3-4", { hpTurn: -9, element: "ice", endedBy: ["fire"], effect: "ice", traits: [stat("agi", 80)], msgAdd: "{name}'s fingers go numb with cold!", msgEnd: "{name} warms up again." }],
        ["Shocked", "#f4dc4c", "2-4", { hpTurn: -8, element: "thunder", restrict: "act", restrictChance: 25, motion: "shiver", effect: "thunder", msgAdd: "{name} is crackling with electricity!", msgHeld: "{name} gets a shock and can't move!", msgEnd: "{name} stops crackling." }],
        ["Acid", "#a8d838", "3-4", { hpTurn: -8, element: "poison", effect: "poison", traits: [stat("def", 75)], msgAdd: "Acid eats into {name}'s armor!", msgEnd: "The acid on {name} dries up." }],
        ["Leeches", "#c87f8c", "3-5", { hpTurn: -9, element: "physical", endedBy: ["fire"], msgAdd: "Leeches cling to {name}!", msgEnd: "The leeches let go of {name}." }],
        ["Heatstroke", "#ff9a48", "3-4", { hpTurn: -6, element: "fire", endedBy: ["ice"], effect: "drowsy", traits: [stat("atk", 80)], msgAdd: "The heat is too much for {name}!", msgEnd: "{name} cools down." }],
        ["Plague", "#8a9a3c", "-", { hpTurn: -6, element: "poison", spread: 20, removeAtEnd: false, stepsToRemove: 200, effect: "poison", msgAdd: "{name} has caught the plague!", msgEnd: "{name} is healthy again." }],
        ["Mana Leak", "#7790df", "3-5", { traits: [special("mpRegen", -10)], msgAdd: "Magic is leaking out of {name}!", msgEnd: "{name} stops losing magic." }],
        ["Curse", "#b07fd3", "4-6", { hpTurn: -6, element: "magic", effect: "curse", traits: [special("recovery", 50), stat("luk", 50)], msgAdd: "{name} is cursed!", msgEnd: "The curse on {name} is lifted." }],
        ["Haunted", "#9aa8c8", "3-5", { hpTurn: -5, element: "magic", traits: [special("hitChance", -15)], msgAdd: "A ghost is following {name}!", msgEnd: "The ghost leaves {name} alone." }],
        ["Nightmare", "#9589c6", "2-3", { hpTurn: -10, element: "magic", restrict: "act", removeByDamage: 50, replaces: ["Sleep"], effect: "drowsy", msgAdd: "{name} falls into a nightmare!", msgHeld: "{name} is trapped in a bad dream!", msgEnd: "{name} wakes with a start!" }],
        ["Thorny Vines", "#4fa44f", "3-4", { hpTurn: -7, element: "physical", endedBy: ["fire"], traits: [stat("agi", 70)], msgAdd: "Thorny vines wrap around {name}!", msgEnd: "{name} gets free of the vines." }],
      ],
      "Can't act": [
        ["Paralyzed", "#e8c83c", "3-5", { restrict: "act", restrictChance: 50, effect: "stun", msgAdd: "{name} is paralyzed!", msgHeld: "{name} is paralyzed and can't move!", msgEnd: "{name} can move freely again." }],
        ["Frozen", "#7ad0ff", "2-3", { restrict: "act", motion: "ice", endedBy: ["fire"], replaces: ["Burn", "Chilled", "Heatstroke"], effect: "frozen", msgAdd: "{name} is frozen solid!", msgHeld: "{name} is frozen solid!", msgEnd: "{name} thaws out!" }],
        ["Turned to Stone", "#a8a8a0", "4-6", { restrict: "act", motion: "stone", showTurns: true, replaces: ["Turning to Stone"], effect: "petrify", traits: [special("damageTaken", 40)], msgAdd: "{name} turns to stone!", msgHeld: "{name} is a statue!", msgEnd: "{name} is made of flesh and blood again!" }],
        ["Stopped in Time", "#c8b8f4", "1-2", { restrict: "act", showTurns: true, msgAdd: "Time stops for {name}!", msgHeld: "Time stands still for {name}!", msgEnd: "Time goes on for {name}." }],
        ["Webbed", "#dcdce8", "2-3", { restrict: "act", restrictChance: 60, endedBy: ["fire"], effect: "webbed", traits: [stat("agi", 60)], msgAdd: "{name} is caught in a sticky web!", msgHeld: "{name} struggles in the web!", msgEnd: "{name} tears free of the web." }],
        ["Knocked Down", "#c89868", "1-2", { restrict: "act", traits: [special("physDamage", 130)], msgAdd: "{name} is knocked off their feet!", msgHeld: "{name} is on the ground!", msgEnd: "{name} gets back up." }],
        ["In a Bubble", "#8ad8e8", "2-3", { restrict: "act", motion: "float", removeByDamage: 100, traits: [special("magicDamage", 50)], msgAdd: "{name} is trapped in a bubble!", msgHeld: "{name} drifts about in a bubble!", msgEnd: "Pop! {name} is out of the bubble." }],
        ["Exhausted", "#9090a5", "1-2", { restrict: "act", effect: "drowsy", msgAdd: "{name} is worn out!", msgHeld: "{name} has to catch their breath.", msgEnd: "{name} is ready to go again." }],
        ["Drowsy", "#9aa4e0", "2", { becomes: "Sleep", showTurns: true, effect: "drowsy", traits: [stat("agi", 80)], msgAdd: "{name} is getting sleepy...", msgEnd: "{name} can't keep their eyes open!" }],
        ["Chilled", "#b4e4f8", "2", { becomes: "Frozen", showTurns: true, motion: "shiver", endedBy: ["fire"], replaces: ["Burn"], effect: "ice", traits: [stat("agi", 70)], msgAdd: "{name} is shivering with cold!", msgEnd: "{name} stops shivering." }],
        ["Turning to Stone", "#c0b8a0", "3", { becomes: "Turned to Stone", showTurns: true, traits: [stat("agi", 60)], msgAdd: "{name}'s feet are turning to stone!", msgEnd: "The stone has reached {name}'s head!" }],
        ["Giggles", "#ffb0d0", "2-4", { restrict: "act", restrictChance: 40, motion: "shiver", msgAdd: "{name} gets the giggles!", msgHeld: "{name} can't stop laughing!", msgEnd: "{name} calms down." }],
        ["Dancing", "#f08ad8", "1-2", { restrict: "act", motion: "sway", removeByDamage: 50, msgAdd: "{name} starts to dance!", msgHeld: "{name} can't stop dancing!", msgEnd: "{name} stops dancing." }],
      ],
      "Loses control": [
        ["Confused", "#e8a0e0", "2-4", { restrict: "any", motion: "sway", removeByDamage: 40, effect: "confusion", msgAdd: "{name} is confused!", msgHeld: "{name} is confused!", msgEnd: "{name} can think clearly again." }],
        ["Charmed", "#ff80b0", "2-3", { restrict: "ally", removeByDamage: 50, effect: "charm", msgAdd: "{name} has fallen in love with the enemy!", msgHeld: "{name} is under a charm!", msgEnd: "The charm on {name} is broken." }],
        ["Berserk", "#ed6659", "3-4", { restrict: "foe", effect: "rage", traits: [stat("atk", 150), stat("def", 70)], msgAdd: "{name} goes berserk!", msgHeld: "{name} is blind with rage!", msgEnd: "{name} calms down." }],
        ["Taunted", "#f07848", "2-3", { restrict: "foe", effect: "rage", msgAdd: "{name} takes the bait!", msgHeld: "{name} is too angry to think!", msgEnd: "{name} is no longer angry." }],
        ["Terrified", "#988aba", "2-3", { restrict: "act", restrictChance: 60, motion: "shiver", traits: [stat("atk", 80)], msgAdd: "{name} is terrified!", msgHeld: "{name} is too scared to move!", msgEnd: "{name} feels brave again." }],
        ["Panicking", "#f0c070", "2-3", { restrict: "any", restrictChance: 50, motion: "shiver", traits: [stat("agi", 120)], msgAdd: "{name} panics!", msgHeld: "{name} lashes out in panic!", msgEnd: "{name} takes a deep breath." }],
        ["Hypnotized", "#a878e8", "3-4", { restrict: "ally", removeByDamage: 100, motion: "sway", effect: "confusion", msgAdd: "{name} is hypnotized!", msgHeld: "{name} obeys the enemy!", msgEnd: "{name} snaps out of it!" }],
      ],
      "Can't use skills": [
        ["Silenced", "#98a8c0", "3-5", { effect: "silence", traits: noSkills("magic", "heal"), msgAdd: "{name} can't speak a word!", msgEnd: "{name} has their voice back." }],
        ["Weary", "#b89a78", "3-4", { traits: noSkills("phys"), msgAdd: "{name}'s arms feel heavy!", msgEnd: "{name}'s arms feel strong again." }],
        ["Forgetful", "#c8c0e0", "2-3", { effect: "confusion", traits: noSkills("phys", "magic", "heal"), msgAdd: "{name} forgets every skill they know!", msgEnd: "{name} remembers everything!" }],
        ["Disarmed", "#c8ccd8", "2-4", { traits: [{ type: "equip", key: "seal:weapon", value: 100 }, stat("atk", 70)], msgAdd: "{name}'s weapon is knocked away!", msgEnd: "{name} picks up their weapon." }],
        ["Chained", "#9098a8", "2-4", { effect: "chained", traits: [...noSkills("phys"), stat("agi", 60)], msgAdd: "{name} is wrapped in chains!", msgEnd: "{name} breaks the chains!" }],
        ["Frog", "#78c850", "3-4", { motion: "small", traits: [...noSkills("phys", "magic", "heal"), stat("atk", 40), stat("def", 60), stat("agi", 120)], msgAdd: "{name} is turned into a frog! Ribbit!", msgEnd: "{name} is no longer a frog." }],
      ],
      "Weaker": [
        ["Blind", "#8f8fa2", "3-4", { effect: "blind", traits: [special("hitChance", -50)], msgAdd: "{name} can't see a thing!", msgEnd: "{name} can see again." }],
        ["Jinxed", "#aa81d7", "3-5", { traits: [special("hitChance", -15), special("critChance", -100), stat("luk", 50)], msgAdd: "{name} is out of luck!", msgEnd: "{name}'s bad luck is over." }],
        ["No Healing", "#ce768f", "3-4", { effect: "heartbreak", traits: [special("recovery", 0)], msgAdd: "{name}'s wounds won't close!", msgEnd: "{name} can be healed again." }],
        ["Shrunk", "#a0d0a0", "3-4", { motion: "small", replaces: ["Giant"], traits: [stat("atk", 60), stat("def", 60), special("evadeChance", 20)], msgAdd: "{name} shrinks!", msgEnd: "{name} is their old size again." }],
        ["Weakened", "#d88070", "3-5", { effect: "statdown", replaces: ["Strong"], traits: [stat("atk", 75)], msgAdd: "{name} feels weak!", msgEnd: "{name}'s strength is back." }],
        ["Cracked Armor", "#c0a060", "3-5", { effect: "statdown", replaces: ["Tough"], traits: [stat("def", 75)], msgAdd: "{name}'s armor cracks!", msgEnd: "{name}'s armor is fixed." }],
        ["Foggy Mind", "#8898b8", "3-5", { effect: "statdown", replaces: ["Bright Mind"], traits: [stat("mat", 75)], msgAdd: "{name}'s head is full of fog!", msgEnd: "The fog in {name}'s head lifts." }],
        ["Open Mind", "#b890d8", "3-5", { effect: "statdown", replaces: ["Calm Mind"], traits: [stat("mdf", 75)], msgAdd: "Nothing guards {name}'s mind!", msgEnd: "{name}'s mind is safe again." }],
        ["Slowed", "#7e95ac", "3-5", { effect: "statdown", replaces: ["Haste", "Double Time"], traits: [stat("agi", 60)], msgAdd: "{name} slows down!", msgEnd: "{name} is back up to speed." }],
        ["Sick", "#a0b060", "3-5", { spread: 10, traits: [stat("atk", 85), stat("def", 85), stat("mat", 85), stat("mdf", 85)], msgAdd: "{name} feels sick!", msgEnd: "{name} feels better." }],
        ["Dizzy", "#e0c890", "2-3", { motion: "sway", effect: "stun", traits: [special("hitChance", -25), stat("agi", 80)], msgAdd: "The world is spinning around {name}!", msgEnd: "{name} stands steady again." }],
        ["Weighed Down", "#8b92a0", "3-4", { traits: [stat("agi", 70), special("evadeChance", -20)], msgAdd: "Everything feels heavy to {name}!", msgEnd: "{name} feels light again." }],
        ["Hungry", "#c89050", "-", { removeAtEnd: false, stepsToRemove: 400, replaces: ["Well Fed"], traits: [stat("atk", 85), stat("mat", 85)], msgAdd: "{name}'s stomach is growling!", msgEnd: "{name} isn't hungry any more." }],
        ["Homesick", "#88a8d0", "3-5", { restrict: "act", restrictChance: 20, traits: [stat("mdf", 80)], msgAdd: "{name} misses home!", msgHeld: "{name} is thinking of home.", msgEnd: "{name} cheers up." }],
      ],
      "Takes more damage": [
        ["Exposed", "#f09060", "2-4", { traits: [special("damageTaken", 125)], msgAdd: "{name}'s guard is down!", msgEnd: "{name} is on guard again." }],
        ["Marked", "#ec6875", "3-4", { traits: [special("targetRate", 400), special("physDamage", 115)], msgAdd: "Everybody has their eye on {name}!", msgEnd: "{name} is no longer marked." }],
        ["Fragile", "#c8e0f0", "2-4", { traits: [special("physDamage", 150)], msgAdd: "{name} becomes as fragile as glass!", msgEnd: "{name} is no longer fragile." }],
        ["Hexed", "#bf77d2", "2-4", { effect: "curse", traits: [special("magicDamage", 150)], msgAdd: "A hex settles on {name}!", msgEnd: "The hex on {name} fades." }],
        ["Soaked", "#4898e0", "3-4", { replaces: ["Burn", "Covered in Oil", "Heatstroke"], traits: [element("thunder", 200), element("ice", 150), element("fire", 50)], msgAdd: "{name} is dripping wet!", msgEnd: "{name} is dry again." }],
        ["Covered in Oil", "#af8b70", "3-5", { endedBy: ["fire"], traits: [element("fire", 200), stat("agi", 85)], msgAdd: "{name} is covered in oil!", msgEnd: "The oil on {name} is gone." }],
        ["Muddy", "#b48a58", "3-4", { traits: [element("ice", 150), element("thunder", 50), stat("agi", 85)], msgAdd: "{name} is covered in mud!", msgEnd: "The mud falls off {name}." }],
        ["Magnetic", "#d67489", "3-4", { traits: [element("thunder", 150), special("evadeChance", -30)], msgAdd: "{name} pulls metal like a magnet!", msgEnd: "{name} is no longer magnetic." }],
      ],
      "Heals every turn": [
        ["Mana Flow", "#58a0ff", "3-5", { effect: "mana", replaces: ["Mana Leak"], traits: [special("mpRegen", 8)], msgAdd: "Magic flows into {name}!", msgEnd: "The flow of magic to {name} stops." }],
        ["Nature's Gift", "#70c060", "3-5", { hpTurn: 6, effect: "heal", replaces: ["Poison"], traits: [element("poison", 50)], msgAdd: "Nature looks after {name}!", msgEnd: "Nature's gift to {name} fades." }],
        ["Great Regen", "#40e080", "3-4", { hpTurn: 15, effect: "heal", replaces: ["Regen"], msgAdd: "{name} begins to heal quickly!", msgEnd: "{name} stops healing." }],
        ["Vampire", "#de6f89", "3-5", { traits: [special("lifeSteal", 30), element("fire", 125)], msgAdd: "{name} thirsts for life!", msgEnd: "{name}'s fangs are gone." }],
        ["Second Wind", "#90e8c8", "2-3", { hpTurn: 10, effect: "heal", traits: [special("mpRegen", 5)], replaces: ["Exhausted", "Weary"], msgAdd: "{name} gets a second wind!", msgEnd: "{name}'s second wind is over." }],
      ],
      "Stronger": [
        ["Strong", "#ff7048", "3-5", { effect: "statup", replaces: ["Weakened"], traits: [stat("atk", 130)], msgAdd: "{name} feels strong!", msgEnd: "{name}'s strength is back to normal." }],
        ["Tough", "#e0a840", "3-5", { effect: "statup", replaces: ["Cracked Armor"], traits: [stat("def", 130)], msgAdd: "{name} toughens up!", msgEnd: "{name}'s defense is back to normal." }],
        ["Bright Mind", "#60b0ff", "3-5", { effect: "statup", replaces: ["Foggy Mind"], traits: [stat("mat", 130)], msgAdd: "{name}'s mind is bright!", msgEnd: "{name}'s magic is back to normal." }],
        ["Calm Mind", "#b8a0f8", "3-5", { effect: "statup", replaces: ["Open Mind"], traits: [stat("mdf", 130)], msgAdd: "{name}'s mind is calm!", msgEnd: "{name}'s mind is back to normal." }],
        ["Haste", "#f8d848", "3-5", { effect: "haste", replaces: ["Slowed"], traits: [stat("agi", 150)], msgAdd: "{name} speeds up!", msgEnd: "{name} is back to normal speed." }],
        ["Double Time", "#ffb038", "2-3", { effect: "haste", replaces: ["Slowed", "Haste"], traits: [special("actionTimes", 100)], msgAdd: "{name} moves twice as fast as everyone else!", msgEnd: "{name} is back to normal speed." }],
        ["Sharp Eye", "#f06070", "3-5", { effect: "statup", replaces: ["Blind"], traits: [special("critChance", 25)], msgAdd: "{name} spots every weakness!", msgEnd: "{name}'s eyes get tired." }],
        ["Lucky", "#68d068", "3-5", { effect: "sparkle", replaces: ["Jinxed"], traits: [stat("luk", 200), special("critChance", 10), special("evadeChance", 10)], msgAdd: "Luck is on {name}'s side!", msgEnd: "{name}'s luck runs out." }],
        ["Heroic", "#ffd040", "3-4", { motion: "glow", effect: "aura", traits: [stat("atk", 115), stat("def", 115), stat("mat", 115), stat("mdf", 115)], msgAdd: "{name} feels like a hero!", msgEnd: "{name} feels ordinary again." }],
        ["Focused", "#88c8ff", "2-3", { effect: "aura", traits: [stat("atk", 150), stat("mat", 150)], msgAdd: "{name} gathers all their power!", msgEnd: "{name} loses focus." }],
        ["Inspired", "#f8a0f0", "3-4", { effect: "sparkle", traits: ["phys", "magic", "heal"].map((key) => ({ type: "skill", key, value: 120 })), msgAdd: "{name} is inspired!", msgEnd: "{name}'s inspiration fades." }],
        ["Free Magic", "#7888ff", "2-3", { effect: "mana", traits: [special("mpCost", 0)], msgAdd: "{name}'s skills cost no MP!", msgEnd: "{name}'s skills cost MP again." }],
        ["Fury", "#ec6b50", "2-3", { effect: "rage", traits: [special("attackTimes", 100), stat("def", 80)], msgAdd: "{name} attacks in a fury!", msgEnd: "{name}'s fury is spent." }],
        ["Adrenaline", "#ff5078", "2-3", { effect: "haste", becomes: "Exhausted", showTurns: true, traits: [stat("atk", 130), stat("agi", 130)], msgAdd: "{name}'s heart is racing!", msgEnd: "{name}'s rush is over." }],
        ["Fighting Spirit", "#ff9850", "3-5", { effect: "aura", replaces: ["Terrified", "Panicking"], traits: [stat("atk", 115), special("critChance", 15), ...immune("Terrified", "Panicking")], msgAdd: "{name} won't back down!", msgEnd: "{name}'s fighting spirit fades." }],
        ["Giant", "#c58359", "3-4", { motion: "big", replaces: ["Shrunk"], traits: [stat("atk", 140), stat("def", 120), stat("agi", 75)], msgAdd: "{name} grows huge!", msgEnd: "{name} is their old size again." }],
        ["Battle Song", "#f0a0c0", "3-4", { effect: "sparkle", spread: 50, traits: [stat("atk", 110), stat("agi", 110)], msgAdd: "{name} hums a catchy battle song!", msgEnd: "{name}'s song is over." }],
      ],
      "Protected": [
        ["Shielded", "#6098e8", "3-5", { effect: "guard", traits: [special("physDamage", 60)], msgAdd: "A shield floats in front of {name}!", msgEnd: "{name}'s shield is gone." }],
        ["Stone Skin", "#a89878", "2-4", { effect: "guard", traits: [special("physDamage", 30), stat("agi", 70)], msgAdd: "{name}'s skin turns hard as rock!", msgEnd: "{name}'s skin is soft again." }],
        ["Magic Shell", "#a078f0", "3-5", { effect: "barrier", traits: [special("magicDamage", 50)], msgAdd: "A magic shell surrounds {name}!", msgEnd: "{name}'s magic shell fades." }],
        ["Barrier", "#58c8e8", "4-6", { effect: "barrier", absorb: 25, msgAdd: "A barrier forms around {name}!", msgEnd: "{name}'s barrier is gone." }],
        ["Force Field", "#50e8d0", "4-6", { effect: "barrier", absorb: 50, replaces: ["Barrier"], msgAdd: "A force field hums around {name}!", msgEnd: "{name}'s force field is gone." }],
        ["Mirror", "#d8e8ff", "2-3", { effect: "barrier", traits: [special("magicReflect", 100)], msgAdd: "Magic bounces off {name}!", msgEnd: "{name}'s mirror shatters." }],
        ["Ready to Strike Back", "#f07060", "2-3", { effect: "guard", traits: [special("counterAttack", 60)], msgAdd: "{name} is ready to strike back!", msgEnd: "{name} stops waiting." }],
        ["Thorn Armor", "#58a058", "3-5", { traits: [special("thorns", 40)], msgAdd: "{name}'s armor grows thorns!", msgEnd: "{name}'s thorns fall off." }],
        ["Invisible", "#c0d8e8", "2-3", { motion: "ghost", removeByDamage: 50, replaces: ["Marked"], traits: [special("targetRate", 10), special("evadeChance", 40)], msgAdd: "{name} vanishes from sight!", msgEnd: "{name} can be seen again." }],
        ["Invincible", "#fff0a0", "2", { motion: "glow", effect: "aura", traits: [special("damageTaken", 0)], msgAdd: "Nothing can hurt {name}!", msgEnd: "{name} can be hurt again." }],
        ["Afterimages", "#a0b8f0", "2-3", { effect: "haste", traits: [special("evadeChance", 50)], msgAdd: "There are three of {name}!", msgEnd: "There is only one {name} again." }],
        ["Pure", "#f8f4ff", "3-5", { effect: "cleanse", replaces: ["Poison", "Deadly Poison", "Sleep", "Paralyzed", "Confused", "Silenced", "Blind", "Curse"], traits: immune("Poison", "Deadly Poison", "Sleep", "Paralyzed", "Confused", "Silenced", "Blind", "Curse"), msgAdd: "{name} is pure of heart!", msgEnd: "{name} is no longer protected." }],
        ["Bodyguard", "#8291b6", "3-5", { effect: "guard", traits: [special("substitute"), stat("def", 120)], msgAdd: "{name} stands guard over their friends!", msgEnd: "{name} steps back." }],
        ["Fire Ward", "#f06838", "4-6", { effect: "barrier", traits: [element("fire", 25)], replaces: ["Burn"], msgAdd: "Fire can hardly touch {name}!", msgEnd: "{name}'s fire ward fades." }],
        ["Ice Ward", "#68c0f0", "4-6", { effect: "barrier", traits: [element("ice", 25)], replaces: ["Frostbite", "Chilled"], msgAdd: "Ice can hardly touch {name}!", msgEnd: "{name}'s ice ward fades." }],
        ["Thunder Ward", "#e8d050", "4-6", { effect: "barrier", traits: [element("thunder", 25)], replaces: ["Shocked"], msgAdd: "Lightning can hardly touch {name}!", msgEnd: "{name}'s thunder ward fades." }],
        ["Rainbow Shield", "#f0a8d8", "3-4", { effect: "barrier", traits: ["fire", "ice", "thunder", "poison", "magic"].map((key) => element(key, 60)), msgAdd: "A rainbow shields {name}!", msgEnd: "The rainbow around {name} fades." }],
      ],
      "Magic weapons": [
        ["Flaming Weapon", "#ff7030", "4-6", { effect: "fire", ...blade("Flaming Weapon", "{name}'s weapon bursts into flames!", strikes("fire"), stat("atk", 110)) }],
        ["Icy Weapon", "#78c8f8", "4-6", { effect: "ice", ...blade("Icy Weapon", "Frost covers {name}'s weapon!", strikes("ice"), gives("Chilled", 25)) }],
        ["Thunder Weapon", "#f0dc50", "4-6", { effect: "thunder", ...blade("Thunder Weapon", "{name}'s weapon crackles with lightning!", strikes("thunder"), gives("Shocked", 25)) }],
        ["Poisoned Blade", "#90c040", "4-6", { effect: "poison", ...blade("Poisoned Blade", "{name}'s weapon drips with poison!", strikes("poison"), gives("Poison", 40)) }],
        ["Magic Weapon", "#c890ff", "4-6", { effect: "aura", ...blade("Magic Weapon", "{name}'s weapon glows with magic!", strikes("magic"), stat("atk", 110), special("critChance", 10)) }],
      ],
      "Fighting styles": [
        ["Attack Stance", "#f06040", "-", stance("Attack Stance", "{name} gets ready to attack with everything!", stat("atk", 130), stat("def", 80))],
        ["Defense Stance", "#5890e0", "-", stance("Defense Stance", "{name} holds the line!", stat("def", 130), stat("mdf", 130), stat("atk", 75), special("targetRate", 200))],
        ["Mage Stance", "#a679f1", "-", stance("Mage Stance", "{name} opens up to the flow of magic!", stat("mat", 130), special("mpCost", 80), stat("def", 80))],
        ["Swift Stance", "#58d0a0", "-", stance("Swift Stance", "{name} is light on their feet!", stat("agi", 130), special("evadeChance", 10), stat("atk", 90))],
        ["Meditating", "#e0c8f8", "-", { ...stance("Meditating", "{name} meditates.", special("mpRegen", 12), stat("def", 80), stat("agi", 80)), hpTurn: 4 }],
      ],
      "When time runs out": [
        ["Doom", "#a587c3", "3", { showTurns: true, endHp: -100, effect: "doom", msgAdd: "{name} is doomed!", msgEnd: "{name}'s time is up!" }],
        ["Ticking Bomb", "#e56c5f", "3", { showTurns: true, endHp: -35, element: "fire", msgAdd: "A bomb is stuck to {name}! Tick, tock...", msgEnd: "Boom! The bomb on {name} goes off!" }],
        ["Healing Seed", "#88d058", "3", { good: true, showTurns: true, endHp: 40, effect: "heal", msgAdd: "A healing seed is planted on {name}!", msgEnd: "The seed on {name} bursts into bloom!" }],
        ["Never Give Up", "#ff8048", "3-5", { good: true, lastStand: 1, effect: "aura", msgAdd: "{name} refuses to give up!", msgHeld: "{name} hangs on!", msgEnd: "{name}'s courage fades." }],
        ["Phoenix Blessing", "#ff9838", "-", { good: true, lastStand: 30, effect: "fire", msgAdd: "A phoenix watches over {name}!", msgHeld: "The phoenix lifts {name} back up!", msgEnd: "The phoenix leaves {name}." }],
      ],
      "On the road": [
        ["Well Fed", "#f0b060", "-", { ...road(400, "{name} is well fed!", stat("mhp", 115), stat("atk", 105)), replaces: ["Hungry"] }],
        ["Good Mood", "#ffd860", "-", road(500, "{name} is in a good mood!", special("expRate", 125))],
        ["Treasure Sense", "#e8b838", "-", road(500, "{name} can smell treasure!", special("dropDouble"))],
        ["Gold Rush", "#f8d040", "-", road(500, "{name} hears coins jingle!", special("goldDouble"))],
        ["Quiet Steps", "#98a8d8", "-", road(500, "{name} walks without a sound!", special("encounterHalf"))],
        ["Monster Repellent", "#90c8a0", "-", road(200, "Monsters can't stand the smell of {name}!", special("encounterNone"))],
      ],
    };
  },
  defaultStates() {
    const own = (id, name, color, group, rest) => ({ id, name, icon: RA.STATE_ICON_BASE + id - 1, color, group, restrict: "none", hpTurn: 0, minTurns: 3, maxTurns: 5, removeAtEnd: true, ...rest });
    // The first eight are as old as RPGAtlas itself and keep their ids.
    const list = [
      own(1, "Poison", "#a050d8", "Hurts every turn", { hpTurn: -12, element: "poison", msgAdd: "{name} is poisoned!", msgEnd: "The poison in {name} wears off." }),
      own(2, "Stun", "#e8d44f", "Can't act", { restrict: "act", minTurns: 1, maxTurns: 2, msgAdd: "{name} is stunned!", msgHeld: "{name} is stunned and can't move!", msgEnd: "{name} shakes off the stun." }),
      own(3, "Regen", "#70e090", "Heals every turn", { good: true, hpTurn: 8, maxTurns: 4 }),
      own(4, "Burn", "#ff7a30", "Hurts every turn", { hpTurn: -10, minTurns: 2, maxTurns: 4, element: "fire", endedBy: ["ice"], msgAdd: "{name} is on fire!", msgEnd: "The flames on {name} go out." }),
      own(5, "Bleed", "#d0384a", "Hurts every turn", { hpTurn: -14, minTurns: 2, maxTurns: 3, element: "physical", msgAdd: "{name} is bleeding!", msgEnd: "{name} stops bleeding." }),
      own(6, "Sleep", "#7a8ad8", "Can't act", { restrict: "act", minTurns: 2, maxTurns: 3, removeByDamage: 100, effect: "drowsy", msgAdd: "{name} falls asleep!", msgHeld: "{name} is fast asleep.", msgEnd: "{name} wakes up!" }),
      own(7, "Blessing", "#f4e28a", "Heals every turn", { good: true, hpTurn: 12 }),
      own(8, "Float", "#a8dcff", "Protected", { good: true, motion: "float", traits: [{ type: "special", key: "evadeChance", value: 20 }] }),
    ];
    const GOOD = ["Heals every turn", "Stronger", "Protected", "Magic weapons", "Fighting styles", "On the road"];
    for (const [group, rows] of Object.entries(RA.STATE_ROWS()))
      for (const [name, color, turns, rest] of rows) {
        const [min, max] = turns === "-" ? [1, 1] : turns.split("-").map(Number);
        list.push(own(list.length + 1, name, color, group, {
          minTurns: min, maxTurns: max || min, ...(turns === "-" ? { forever: true } : {}), ...(GOOD.includes(group) ? { good: true } : {}), ...rest,
        }));
      }
    const idOf = (name) => {
      const found = list.find((s) => s.name === name);
      if (!found) throw new Error("No built-in state is called " + name);
      return found.id;
    };
    for (const s of list) {
      if (s.becomes) s.becomes = idOf(s.becomes);
      if (s.replaces) s.replaces = s.replaces.map(idOf);
      if (s.traits) s.traits = s.traits.map((t) => (t.type !== "state" ? t : { ...t, key: t.key.replace(/:(.+)$/, (_m, name) => ":" + idOf(name)) }));
    }
    return list;
  },
  // --- Explicit schema versioning -------------------------------------
  // project.meta.formatVersion is an integer schema version. Projects saved
  // before this field existed are treated as version 0. RA.FORMAT_VERSION is
  // the current (latest) schema version; RA.migrations is an ordered registry
  // of { version, migrate(project) } steps, each upgrading from (version - 1)
  // to `version`. migrateProject() below runs every step whose version is
  // greater than the project's current formatVersion, in ascending order,
  // then stamps meta.formatVersion to RA.FORMAT_VERSION.
  //
  // Forward-compat guard: if a project's formatVersion is ALREADY GREATER than
  // RA.FORMAT_VERSION (e.g. the file was saved by a newer build and opened in
  // an older one), migrateProject() runs NO steps and does NOT touch the
  // stamped formatVersion (never downgrade it) — the project is returned as-is
  // so an older build doesn't silently mangle a newer save format.
  FORMAT_VERSION: 2,
  migrations: [
    {
      // v0 -> v1: the pre-existing ad-hoc migration (decor2 layer, shadows,
      // passability overrides, heights, plugins, quests, custom characters,
      // input bindings, type lists, etc). Also adopts pre-rebrand "driftwood"
      // engine projects. Behavior preserved exactly from the legacy
      // (unversioned) migrateProject().
      version: 1,
      migrate(p) { RA._migrateV0toV1(p); },
    },
    {
      // v1 -> v2 (Phase 5, Gameplay Systems): purely additive backfills —
      // the animations collection, battle-mode system fields, follower/
      // minimap/vehicle settings, the per-map region layer, and per-troop
      // battle-event pages. A v1 project gains only empty/default fields;
      // behavior is unchanged until an author uses them.
      version: 2,
      migrate(p) { RA._migrateV1toV2(p); },
    },
  ],
  // upgrade older projects in place (adds the decor2 layer, shadows,
  // passability overrides, plugins and custom characters)
  _migrateV0toV1(p) {
    p.meta.engine = "rpgatlas"; // also adopts pre-rebrand "driftwood" projects
    p.meta.version = 3;
    p.plugins = p.plugins || [];
    p.quests = p.quests || [];
    p.commonEvents = Array.isArray(p.commonEvents) ? p.commonEvents : [];
    p.commonEvents = p.commonEvents
      .filter((commonEvent) => commonEvent && typeof commonEvent === "object")
      .map((commonEvent, index) => {
        const next = Object.assign(RA.defaultCommonEvent(), commonEvent);
        next.id = Number(next.id) || index + 1;
        next.name = String(next.name || "Common Event");
        next.trigger = ["none", "auto", "parallel"].includes(next.trigger)
          ? next.trigger
          : "none";
        next.switchId = Math.max(0, Number(next.switchId) || 0);
        next.commands = Array.isArray(next.commands) ? next.commands : [];
        return next;
      });
    p.customChars = p.customChars || [];
    p.commandPresets = Array.isArray(p.commandPresets) ? p.commandPresets : [];
    p.assets = p.assets || {};
    p.assets.tiles = p.assets.tiles || {};
    p.system = p.system || {};
    if (!Array.isArray(p.system.switches)) p.system.switches = [];
    if (!Array.isArray(p.system.variables)) p.system.variables = [];
    // v3 system options (screen, UI, fonts, sounds, transparency, battle view)
    const sys = p.system;
    if (sys.startTransparent == null) sys.startTransparent = false;
    if (!sys.battleView) sys.battleView = "side";
    if (!sys.screenWidth) sys.screenWidth = 816;
    if (!sys.screenHeight) sys.screenHeight = 624;
    if (sys.uiWidth == null) sys.uiWidth = 0;
    if (sys.uiHeight == null) sys.uiHeight = 0;
    if (!sys.screenScale) sys.screenScale = 1.6;
    if (!sys.fontText) sys.fontText = RA.FONTS[0].v;
    if (!sys.fontMenu) sys.fontMenu = RA.FONTS[0].v;
    if (!sys.fontSize) sys.fontSize = 15;
    if (sys.windowOpacity == null) sys.windowOpacity = 93;
    sys.windowColor = RA.normalizeWindowColor(sys.windowColor);
    sys.hudDesign = RA.normalizeHudDesign(sys.hudDesign);
    sys.sounds = Object.assign(RA.defaultSounds(), RA.splitSystemSounds(sys.sounds));
    sys.music = Object.assign(RA.defaultMusic(), sys.music || {});
    // v3 input bindings (keyboard + gamepad, remappable). Backfill per action so a partial
    // author override survives while new/missing actions gain defaults.
    const defInput = RA.defaultInput();
    sys.input = sys.input || {};
    sys.input.keyboard = Object.assign({}, defInput.keyboard, sys.input.keyboard || {});
    sys.input.gamepad = Object.assign({}, defInput.gamepad, sys.input.gamepad || {});
    if (Array.isArray(sys.input.keyboard.attack) && sys.input.keyboard.attack.length === 1 && sys.input.keyboard.attack[0] === "KeyJ") {
      sys.input.keyboard.attack = defInput.keyboard.attack.slice();
    }
    if (sys.input.stickDeadzone == null) sys.input.stickDeadzone = defInput.stickDeadzone;
    if (sys.eightDirectionMovement == null) sys.eightDirectionMovement = false;
    // v3 element/skill/weapon/armor/equipment type lists (Database ▸ Types)
    const defTypes = RA.defaultTypes();
    sys.types = sys.types || {};
    for (const k of Object.keys(defTypes)) {
      if (!Array.isArray(sys.types[k]) || !sys.types[k].length) sys.types[k] = defTypes[k];
    }
    if (!Array.isArray(p.tilesets) || !p.tilesets.length) {
      p.tilesets = [{ id: 1, name: "Default", tileProps: {} }];
    }
    for (const ts of p.tilesets) ts.tileProps = ts.tileProps || {};
    for (const m of p.maps || []) if (m.tilesetId == null) m.tilesetId = 1;
    if (!Array.isArray(p.states)) p.states = RA.defaultStates();
    p.quests = (p.quests || []).filter((q) => q && typeof q === "object").map((q) => {
      const next = Object.assign({
        name: "Quest",
        shortDesc: "",
        desc: "",
        category: "side",
        visible: true,
        objectives: [],
        startReqs: [],
        failConditions: [],
        rewards: [],
        failEffects: [],
        failText: "",
        nextQuestIds: [],
        autoStartNext: false,
        allowRestartOnFail: false,
        canAbandon: false,
      }, q);
      next.objectives = (next.objectives || []).filter((obj) => obj && typeof obj === "object").map((obj) => Object.assign({
        kind: "event",
        label: "",
        count: 1,
        enemyId: 0,
        itemKind: "item",
        id: 0,
        targetMapId: 0,
        targetEventId: 0,
        consumeOnComplete: false,
      }, obj));
      next.failConditions = (next.failConditions || []).filter((fc) => fc && typeof fc === "object").map((fc) => Object.assign({
        kind: "manual",
        id: 0,
        val: true,
        cmp: ">=",
        troopId: 0,
        enemyId: 0,
        count: 1,
      }, fc));
      if (!Array.isArray(next.startReqs)) next.startReqs = [];
      if (!Array.isArray(next.failConditions)) next.failConditions = [];
      if (!Array.isArray(next.rewards)) next.rewards = [];
      if (!Array.isArray(next.failEffects)) next.failEffects = [];
      if (!Array.isArray(next.nextQuestIds)) next.nextQuestIds = [];
      return next;
    });
    for (const c of p.classes || []) {
      if (!Array.isArray(c.traits)) c.traits = [];
      c.traits = c.traits.filter((t) => t && typeof t === "object").map((t) => ({
        type: String(t.type || "param"),
        key: String(t.key || "atk"),
        value: Number(t.value == null ? 100 : t.value),
      }));
    }
    for (const skill of p.skills || []) {
      if (!skill.element) skill.element = RA.elementOfSkill(skill);
    }
    const iconDefaults = {
      classes: [0, 1, 2, 3, 64, 65, 66, 67],
      skills: [8, 11, 9, 18, 10, 15, 96, 97, 98, 99, 117, 119],
      items: [24, 27, 25, 31, 110, 104, 109, 111],
      weapons: [48, 49, 51, 52, 53, 83, 72, 79],
      armors: [56, 57, 58, 61, 55, 59, 88, 95],
    };
    for (const [key, defaults] of Object.entries(iconDefaults)) {
      for (let i = 0; i < (p[key] || []).length; i++) {
        if (p[key][i].icon == null) p[key][i].icon = defaults[i % defaults.length];
      }
    }
    for (const m of p.maps || []) {
      const n = m.width * m.height;
      if (!m.layers.decor2 || m.layers.decor2.length !== n) m.layers.decor2 = new Array(n).fill(0);
      if (!m.shadows || m.shadows.length !== n) m.shadows = new Array(n).fill(0);
      if (!m.passOv || m.passOv.length !== n) m.passOv = new Array(n).fill(0);
      if (!m.heights || m.heights.length !== n) m.heights = new Array(n).fill(0);
      for (const ev of m.events || []) {
        for (const page of ev.pages || []) {
          page.combat = RA.convertActionCombat(page);
        }
      }
    }
    // Pre-rebrand projects carry Drift_* built-ins: rename them to Atlas_* and
    // refresh their engine-maintained code (Atlas_Core keeps a window.Drift
    // alias so old Script commands keep working).
    if (typeof AtlasBuiltins !== "undefined") {
      for (const pl of p.plugins) {
        if (!pl || typeof pl.key !== "string" || pl.key.indexOf("Drift_") !== 0) continue;
        const spec = AtlasBuiltins.specByKey(pl.key.replace("Drift_", "Atlas_"));
        if (!spec) continue;
        if (pl.name === pl.key) pl.name = spec.key;
        pl.key = spec.key;
        if (pl.builtin) pl.code = AtlasBuiltins.bodyOf(spec.fn);
      }
    }
    for (const pl of p.plugins) {
      if (!pl || typeof pl !== "object") continue;
      const spec = typeof AtlasBuiltins !== "undefined" && pl.key ? AtlasBuiltins.specByKey(pl.key) : null;
      if (spec) {
        pl.pluginId = spec.pluginId;
        pl.version = spec.version;
        pl.author = spec.author;
        pl.description = spec.desc || "";
        pl.dependencies = (spec.dependencies || []).slice();
        if (pl.builtin) pl.code = AtlasBuiltins.bodyOf(spec.fn);
      } else {
        pl.pluginId = String(pl.pluginId || pl.key || ("plugin." + (pl.id || "legacy"))).trim();
        pl.version = String(pl.version || "1.0.0").trim();
        pl.author = String(pl.author || "").trim();
        pl.description = String(pl.description || "").trim();
        pl.dependencies = Array.isArray(pl.dependencies) ? pl.dependencies.map((dep) => String(dep).trim()).filter(Boolean) : [];
      }
    }
    // Install the engine's bundled plugins once, so existing projects gain them
    // too. We only seed missing ones, and only the first time — a deliberately
    // removed built-in stays removed.
    if (!p.meta.builtinsSeeded && typeof AtlasBuiltins !== "undefined") {
      let nextId = (p.plugins.reduce((mx, pl) => Math.max(mx, pl.id || 0), 0) || 0) + 1;
      for (const spec of AtlasBuiltins.missingFor(p.plugins)) {
        p.plugins.push(AtlasBuiltins.make(spec.key, nextId++));
      }
      p.meta.builtinsSeeded = true;
    }
  },
  // The built-in battle animations. `at` is in ticks (60/s), durations in ms.
  // "effect" items are the painted effects of src/shared/battle-effects.ts.
  // Ids are for good: starter skills and older projects point at them, so new ones
  // go at the END of the list, whatever their heading.
  stockAnimations() {
    const cast = (color) => [{ at: 0, type: "sound", se: "magic" }, { at: 0, type: "effect", effect: "cast", anchor: "source", color }];
    const fx = (at, effect, more) => Object.assign({ at, type: "effect", effect }, more);
    const strike = (at, effect, more) => [{ at, type: "sound", se: effect }, fx(at, effect, more)];
    const bolt = (at, of, color) => ({ at, type: "effect", effect: "bolt", of, color });
    const flash = (at, color, opacity, duration) => ({ at, type: "flash", anchor: "screen", color, opacity, duration });
    const shake = (at, power, duration) => ({ at, type: "shake", power, speed: 6, duration: duration || 18 });
    /** Sounds, one after another: se(0, "slash", 14, "slash"). */
    const se = (...list) => list.flatMap((at, i) => (i % 2 ? [] : [{ at, type: "sound", se: list[i + 1] }]));
    const pictures = (at, of, motion, count, more) => fx(at, "pictures", Object.assign({ of, motion, count }, more));
    const BLOWS = "Blows and weapons", FIRE = "Fire", ICE = "Ice and water", SKY = "Thunder and wind", LAND = "Earth and nature", LIGHT = "Light";
    const DARK = "Shadow", STARS = "Stars, time and magic", HELP = "Help and protection", ILL = "Ailments", LIFE = "Feelings and the map";
    const list = [
      ["Slash", BLOWS, [...strike(0, "slash"), { at: 10, type: "particles", kind: "hit", shape: "burst", count: 14, radius: 58, size: 7, duration: 620 }]],
      ["Fire Burst", FIRE, [...cast("#ff8a30"), bolt(38, "fire", "#ff8a30"), ...strike(64, "fire"), flash(66, "#ff8830", 0.22, 420), shake(72, 4)]],
      ["Healing Light", HELP, [...cast("#79e8a2"), ...strike(38, "heal"), { at: 74, type: "particles", kind: "heal", shape: "ring", count: 16, radius: 56, size: 6, duration: 700 }]],
      ["Meteor", FIRE, [...cast("#ff8a30"), { at: 38, type: "effect", effect: "meteor" }, { at: 78, type: "sound", se: "earth" }, { at: 80, type: "sound", se: "fire" }, flash(80, "#ff8830", 0.3, 500), shake(80, 8)]],
      ["Arrow Shot", BLOWS, [{ at: 0, type: "sound", se: "arrow" }, bolt(4, "arrow", "#c8f070"), { at: 30, type: "effect", effect: "arrow" }, { at: 30, type: "sound", se: "stab" }]],
      ["Frost Bloom", ICE, [...cast("#8edcff"), bolt(38, "ice", "#8edcff"), ...strike(64, "ice")]],
      ["Lightning Strike", SKY, [...cast("#fff06a"), ...strike(38, "thunder"), shake(44, 6)]],
      ["Holy Pillar", LIGHT, [...cast("#ffe48a"), ...strike(38, "holy"), flash(58, "#fff4c8", 0.2, 500)]],
      ["Shadow Grasp", DARK, [...cast("#9a5cff"), bolt(38, "dark", "#9a5cff"), ...strike(64, "dark"), shake(108, 4)]],
      ["Revival", HELP, [...cast("#ffe9a8"), ...strike(38, "revive")]],
      ["Flame Slash", BLOWS, [...strike(0, "slash", { color: "#ff9a50" }), ...strike(12, "fire", { scale: 0.9 }), shake(14, 4)]],
      ["Shadow Slash", BLOWS, [...strike(0, "slash", { color: "#b070ff" }), ...strike(12, "dark", { scale: 0.8, duration: 1100 })]],

      ["Punch", BLOWS, [...se(0, "miss", 7, "hit"), fx(0, "blunt", { scale: 0.8 })]],
      ["Heavy Blow", BLOWS, [...strike(0, "blunt", { scale: 1.3 }), shake(8, 4)]],
      ["Flying Fists", BLOWS, [fx(0, "punches"), ...se(3, "hit", 10, "hit", 17, "hit", 25, "hit", 32, "hit", 42, "blunt"), shake(42, 5)]],
      ["Claw Swipe", BLOWS, [...strike(0, "claw")]],
      ["Raking Paws", BLOWS, [fx(0, "maul"), ...se(0, "roar", 6, "claw", 22, "claw"), shake(24, 4)]],
      ["Snapping Jaws", BLOWS, [fx(0, "bite"), ...se(0, "roar", 16, "claw", 18, "break"), shake(17, 4)]],
      ["Stab", BLOWS, [...strike(0, "stab")]],
      ["Critical Strike", BLOWS, [...strike(0, "slash"), ...strike(10, "crit", { scale: 1.2 }), flash(10, "#ffffff", 0.35, 260), shake(11, 5)]],
      ["Flurry of Cuts", BLOWS, [fx(0, "flurry"), ...se(2, "slash", 13, "slash", 24, "slash", 35, "slash"), shake(36, 3)]],
      ["Cross Cut", BLOWS, [fx(0, "crosscut"), ...se(0, "slash", 12, "slash", 18, "crit")]],
      ["Rising Slash", BLOWS, [fx(0, "rising"), ...se(0, "jump", 6, "slash")]],
      ["Spinning Blade", BLOWS, [fx(0, "whirl"), ...se(0, "slash", 14, "slash", 28, "slash")]],
      ["Hundred Cuts", BLOWS, [fx(0, "flurry"), fx(24, "flurry", { color: "#ffd0a0" }), fx(62, "crosscut", { scale: 1.3 }), ...se(2, "slash", 12, "slash", 22, "slash", 32, "slash", 42, "slash", 62, "slash", 76, "crit"), flash(78, "#ffffff", 0.4, 300), shake(78, 6)]],
      ["Hammer Slam", BLOWS, [fx(0, "slam"), ...se(4, "miss", 18, "blunt", 19, "earth"), shake(18, 8, 24)]],
      ["Axe Cleave", BLOWS, [fx(0, "cleave"), ...se(8, "slash", 16, "crit"), shake(16, 5)]],
      ["Spears from Below", BLOWS, [fx(0, "impale"), ...se(4, "earth", 9, "stab", 14, "stab"), shake(10, 4)]],
      ["Fan of Knives", BLOWS, [fx(0, "knives"), ...se(0, "arrow", 14, "stab", 22, "stab")]],
      ["Throwing Stars", BLOWS, [pictures(0, "shuriken", "throw", 5, { duration: 900 }), ...se(0, "arrow", 5, "arrow", 10, "arrow", 22, "stab", 30, "stab")]],
      ["Rain of Arrows", BLOWS, [fx(0, "arrowrain"), ...se(0, "arrow", 8, "arrow", 16, "stab", 26, "arrow", 36, "stab")]],
      ["Rain of Swords", BLOWS, [...cast("#9ac8ff"), fx(38, "swordrain"), ...se(44, "slash", 52, "stab", 62, "stab", 72, "stab"), shake(54, 4, 40)]],
      ["Gunshots", BLOWS, [fx(0, "gunshot"), ...se(0, "explosion", 9, "explosion", 18, "explosion"), shake(18, 3)]],
      ["Thrown Bomb", BLOWS, [fx(0, "bomb"), ...se(0, "jump", 31, "explosion"), flash(32, "#ffb060", 0.3, 400), shake(32, 8, 26)]],
      ["Explosion", BLOWS, [...strike(0, "explosion"), flash(2, "#ffb060", 0.35, 400), shake(4, 9, 30)]],
      ["Frost Slash", BLOWS, [...strike(0, "slash", { color: "#a8e4ff" }), ...strike(12, "ice", { scale: 0.9 })]],
      ["Thunder Slash", BLOWS, [...strike(0, "slash", { color: "#fff06a" }), ...strike(12, "thunder", { scale: 0.9 }), shake(16, 5)]],
      ["Holy Slash", BLOWS, [fx(0, "crosscut", { color: "#ffe48a" }), ...se(0, "slash", 12, "slash"), ...strike(16, "holy", { scale: 0.9 })]],
      ["Gale Slash", BLOWS, [fx(0, "rising", { color: "#a8f0cc" }), ...se(6, "slash"), ...strike(10, "wind", { scale: 0.9 })]],
      ["Poison Fang", BLOWS, [fx(0, "bite", { color: "#a452dc" }), ...se(16, "claw"), ...strike(18, "poison", { scale: 0.9 })]],
      ["Blazing Fists", BLOWS, [fx(0, "punches", { color: "#ff8a30" }), ...se(3, "hit", 10, "hit", 17, "hit", 25, "hit", 32, "hit", 42, "blunt"), ...strike(40, "fire"), shake(42, 6)]],

      ["Fireball", FIRE, [...se(0, "fire"), bolt(0, "fire", "#ff8a30"), ...strike(26, "fire"), shake(28, 3)]],
      ["Pillar of Fire", FIRE, [...cast("#ff8a30"), fx(38, "firepillar"), ...se(38, "explosion", 50, "fire"), flash(50, "#ff8830", 0.2, 500), shake(50, 5)]],
      ["Ring of Fire", FIRE, [...cast("#ff8a30"), fx(38, "firering"), ...se(38, "fire", 82, "explosion"), flash(82, "#ff8830", 0.25, 420), shake(83, 6)]],
      ["Firebird", FIRE, [...cast("#ffb040"), fx(38, "phoenix"), ...se(38, "chirp", 58, "wind", 88, "fire", 90, "explosion"), flash(90, "#ff9040", 0.35, 600), shake(90, 7)]],
      ["Dragon Breath", FIRE, [fx(0, "dragonfire"), ...se(0, "roar", 24, "fire", 50, "fire"), shake(36, 5, 36)]],
      ["Lava Burst", FIRE, [fx(0, "eruption"), ...se(0, "rumble", 17, "explosion", 26, "fire"), shake(4, 4, 50)]],
      ["Blue Flame", FIRE, [...cast("#4a9cff"), bolt(38, "magic", "#4a9cff"), ...strike(64, "fire", { color: "#4a9cff" })]],
      ["Meteor Shower", FIRE, [...cast("#ff8a30"), fx(38, "meteors"), ...se(38, "fall", 60, "explosion", 74, "fire", 90, "explosion", 106, "earth"), flash(62, "#ff8830", 0.2, 700), shake(60, 6, 70)]],
      ["Inferno", FIRE, [...cast("#ff6030"), fx(38, "firering"), fx(80, "firepillar", { scale: 1.3 }), fx(92, "explosion"), ...se(38, "fire", 80, "fire", 92, "explosion"), flash(92, "#ff7020", 0.4, 700), shake(92, 9, 34)]],

      ["Ice Lance", ICE, [...se(0, "ice"), bolt(0, "icicle", "#8edcff"), ...se(26, "stab", 28, "break"), fx(26, "stab", { color: "#a8e4ff" }), fx(32, "ice", { scale: 0.7 })]],
      ["Falling Icicles", ICE, [...cast("#8edcff"), fx(38, "icicles"), ...se(40, "ice", 54, "break", 66, "break", 78, "break")]],
      ["Blizzard", ICE, [...cast("#8edcff"), fx(38, "blizzard"), ...se(38, "wind", 60, "ice", 84, "wind"), flash(60, "#cfeaff", 0.16, 900)]],
      ["Frozen Solid", ICE, [...cast("#8edcff"), fx(38, "frozen"), ...se(42, "ice", 111, "break"), shake(111, 5)]],
      ["Absolute Zero", ICE, [...cast("#c8f0ff"), fx(38, "blizzard", { scale: 1.2 }), fx(90, "frozen", { scale: 1.2 }), ...se(38, "wind", 64, "ice", 94, "ice", 163, "break", 165, "crit"), flash(163, "#ffffff", 0.55, 600), shake(163, 8)]],
      ["Water Shot", ICE, [...se(0, "water"), bolt(0, "water", "#5ab4ff"), fx(26, "splash", { scale: 1.3 }), ...se(26, "splash")]],
      ["Water Burst", ICE, [...cast("#5ab4ff"), ...strike(38, "water"), ...se(60, "splash")]],
      ["Great Wave", ICE, [...cast("#5ab4ff"), fx(38, "wave"), ...se(38, "water", 76, "splash", 78, "blunt"), shake(76, 5, 30)]],
      ["Bubbles", ICE, [fx(0, "bubbles"), ...se(0, "water", 34, "coin", 46, "coin")]],
      ["Geyser", ICE, [fx(0, "geyser"), ...se(0, "rumble", 14, "splash", 18, "water"), shake(2, 3, 30)]],

      ["Spark", SKY, [...se(0, "thunder"), bolt(0, "thunder", "#fff06a"), fx(26, "stun"), ...se(26, "hit")]],
      ["Thunderstorm", SKY, [...cast("#fff06a"), fx(38, "storm"), ...se(38, "wind", 58, "thunder", 75, "thunder", 89, "thunder", 101, "thunder"), flash(58, "#ffffff", 0.3, 260), flash(89, "#ffffff", 0.3, 260), shake(58, 5, 50)]],
      ["Ball Lightning", SKY, [...cast("#8ab8ff"), fx(38, "orb"), ...se(38, "charge", 86, "thunder", 87, "explosion"), flash(87, "#c8dcff", 0.35, 360), shake(87, 6)]],
      ["Whirlwind", SKY, [...cast("#a8f0cc"), ...strike(38, "wind"), ...se(62, "wind")]],
      ["Blades of Wind", SKY, [fx(0, "gale"), ...se(0, "wind", 14, "slash", 24, "slash", 34, "slash", 44, "slash")]],
      ["Hurricane", SKY, [...cast("#a8f0cc"), fx(38, "wind", { scale: 1.5, duration: 2100 }), fx(50, "leaves"), fx(74, "gale", { scale: 1.2 }), ...se(38, "wind", 66, "wind", 88, "slash", 98, "slash", 108, "wind"), shake(60, 5, 80)]],
      ["Wrath of the Storm", SKY, [...cast("#ffe65a"), fx(38, "storm", { scale: 1.2 }), fx(112, "thunder", { scale: 1.4 }), ...se(38, "rumble", 58, "thunder", 75, "thunder", 89, "thunder", 116, "explosion", 118, "thunder"), flash(116, "#ffffff", 0.6, 500), shake(116, 9, 34)]],

      ["Stone Throw", LAND, [...se(0, "jump"), bolt(0, "earth", "#d8a868"), ...strike(26, "blunt")]],
      ["Stone Spikes", LAND, [...cast("#d8a868"), ...strike(38, "earth"), shake(44, 5)]],
      ["Earthquake", LAND, [fx(0, "quake"), ...se(0, "rumble", 12, "earth", 40, "rumble", 56, "earth"), shake(4, 8, 80)]],
      ["Falling Boulder", LAND, [...cast("#d8a868"), fx(38, "boulder"), ...se(40, "fall", 62, "earth", 80, "break"), shake(62, 9, 26)]],
      ["Thorny Vines", LAND, [...cast("#7cd858"), fx(38, "vines"), ...se(38, "grass", 56, "grass", 74, "stab")]],
      ["Dance of Petals", LAND, [...cast("#ff9ac8"), fx(38, "petals"), ...se(38, "wind", 76, "slash")]],
      ["Storm of Leaves", LAND, [...cast("#8adc68"), fx(38, "leaves"), ...se(38, "wind", 52, "grass", 72, "slash")]],
      ["Sandstorm", LAND, [...cast("#e8c080"), fx(38, "sandstorm"), ...se(38, "wind", 66, "wind"), shake(66, 3, 30)]],
      ["Mushroom Spores", LAND, [fx(0, "spores"), ...se(0, "grass", 8, "jump", 30, "poison")]],
      ["Poison Cloud", LAND, [...cast("#a452dc"), ...strike(38, "poison")]],
      ["Venom Shot", LAND, [...se(0, "miss"), bolt(0, "poison", "#a452dc"), ...strike(26, "poison")]],
      ["Wrath of Nature", LAND, [...cast("#7cd858"), fx(38, "vines", { scale: 1.2 }), fx(76, "quake"), fx(96, "leaves", { scale: 1.2 }), ...se(38, "grass", 74, "earth", 100, "wind", 132, "slash"), shake(78, 7, 60)]],

      ["Ray of Light", LIGHT, [...se(0, "holy"), bolt(0, "holy", "#ffe48a"), fx(26, "sparkle", { scale: 1.2 }), ...se(26, "hit")]],
      ["Sword of Judgement", LIGHT, [...cast("#ffe48a"), fx(38, "judgement"), ...se(38, "holy", 74, "slash", 75, "explosion"), flash(75, "#fff4c8", 0.4, 600), shake(75, 7)]],
      ["Great Cross", LIGHT, [...cast("#ffe48a"), fx(38, "grandcross"), ...se(38, "bell", 64, "holy"), flash(66, "#fff4c8", 0.3, 600)]],
      ["Rain of Light", LIGHT, [...cast("#ffe48a"), fx(38, "lightrain"), ...se(38, "holy", 52, "stab", 62, "stab", 72, "stab"), shake(54, 3, 40)]],
      ["Blazing Sun", LIGHT, [...cast("#ffc040"), fx(38, "sunburst"), ...se(38, "charge", 78, "fire", 80, "holy"), flash(78, "#ffd870", 0.35, 700)]],
      ["Moonlight", LIGHT, [...cast("#a8c4ff"), fx(38, "moonlight"), ...se(38, "bell", 78, "holy")]],
      ["Rainbow Burst", LIGHT, [...cast("#ffb8e8"), fx(38, "prism"), ...se(38, "charge", 70, "magic", 72, "levelup")]],
      ["Falling Feathers", LIGHT, [...cast("#fff0b8"), fx(38, "feathers"), ...se(38, "wind", 80, "holy")]],
      ["Final Light", LIGHT, [...cast("#ffe48a"), fx(38, "lightrain"), fx(84, "grandcross", { scale: 1.2 }), fx(120, "judgement", { scale: 1.3 }), ...se(38, "holy", 54, "stab", 66, "stab", 110, "bell", 157, "explosion", 158, "holy"), flash(157, "#ffffff", 0.7, 800), shake(157, 9, 34)]],

      ["Black Hole", DARK, [...cast("#9a5cff"), fx(38, "blackhole"), ...se(38, "dark", 70, "rumble", 131, "explosion"), shake(60, 3, 60), flash(131, "#d0a8ff", 0.4, 500), shake(131, 8)]],
      ["Life Drain", DARK, [...cast("#ff5a7a"), fx(38, "drain"), ...se(38, "dark", 84, "heal")]],
      ["Magic Drain", DARK, [...cast("#5a9cff"), fx(38, "drain", { color: "#5a9cff" }), ...se(38, "dark", 84, "charge")]],
      ["Curse", DARK, [...cast("#a45cff"), fx(38, "curse"), ...se(38, "ghost", 92, "dark")]],
      ["Restless Spirits", DARK, [...cast("#9adcff"), fx(38, "ghosts"), ...se(38, "ghost", 66, "dark", 90, "ghost")]],
      ["Swarm of Bats", DARK, [fx(0, "bats"), ...se(0, "wind", 8, "chirp", 24, "claw", 42, "claw")]],
      ["Grasping Hands", DARK, [...cast("#9a5cff"), fx(38, "grasp"), ...se(38, "rumble", 50, "ghost", 82, "dark"), shake(82, 4)]],
      ["Reaper's Scythe", DARK, [...cast("#a45cff"), fx(38, "reap"), ...se(38, "ghost", 58, "slash", 64, "crit"), flash(64, "#c8a0ff", 0.3, 300)]],
      ["Rain of Cursed Swords", DARK, [...cast("#a45cff"), fx(38, "darkrain"), ...se(40, "dark", 52, "stab", 62, "stab", 72, "stab"), shake(54, 4, 40)]],
      ["Nightmare", DARK, [...cast("#7a4ae0"), fx(38, "ghosts", { color: "#b070ff" }), fx(74, "grasp"), fx(116, "curse", { scale: 1.2 }), ...se(38, "ghost", 78, "rumble", 118, "heartbeat", 136, "heartbeat", 170, "dark"), flash(170, "#6030a0", 0.45, 700), shake(170, 6)]],

      ["Magic Missile", STARS, [...se(0, "magic"), bolt(0, "magic", "#a894ff"), fx(26, "magic", { scale: 0.8, duration: 1000 }), ...se(46, "hit")]],
      ["Magic Burst", STARS, [...cast("#a894ff"), ...strike(38, "magic"), ...se(66, "explosion"), shake(67, 4)]],
      ["Star Shot", STARS, [...se(0, "chirp"), bolt(0, "star", "#ffe48a"), fx(26, "sparkle"), ...se(26, "coin", 32, "hit")]],
      ["Falling Stars", STARS, [...cast("#ffe48a"), fx(38, "starfall"), ...se(40, "fall", 60, "magic", 76, "coin", 90, "magic", 104, "coin")]],
      ["Exploding Star", STARS, [...cast("#8a9cff"), fx(38, "nova"), ...se(38, "charge", 85, "explosion", 86, "magic"), flash(85, "#ffffff", 0.6, 700), shake(85, 8, 30)]],
      ["Circle of Signs", STARS, [...cast("#a894ff"), fx(38, "runes"), ...se(38, "charge", 60, "tick", 74, "tick", 88, "tick", 100, "magic")]],
      ["Magic Gate", STARS, [...cast("#a07cff"), fx(38, "gate"), ...se(38, "teleport", 91, "magic")]],
      ["Stop Time", STARS, [...cast("#8ad0ff"), fx(38, "time"), ...se(40, "tick", 52, "tick", 62, "tick", 70, "tick", 77, "tick", 83, "tick", 99, "bell"), flash(99, "#c8e8ff", 0.35, 500)]],
      ["Dream Butterflies", STARS, [...cast("#d0a0ff"), fx(38, "dream"), ...se(38, "sleep", 76, "bell")]],
      ["Magic Cards", STARS, [fx(0, "cards"), ...se(0, "page", 8, "page", 28, "slash", 34, "magic")]],
      ["Great Beam", STARS, [...cast("#6ad0ff"), fx(38, "beam"), ...se(38, "charge", 66, "explosion", 68, "thunder"), flash(66, "#c8f0ff", 0.3, 700), shake(66, 7, 50)]],
      ["Big Bang", STARS, [...cast("#8a9cff"), fx(38, "blackhole"), fx(108, "nova", { scale: 1.4 }), ...se(38, "rumble", 80, "charge", 155, "explosion", 158, "explosion"), shake(60, 3, 80), flash(155, "#ffffff", 0.85, 1100), shake(155, 9, 50)]],

      ["Quick Heal", HELP, [...strike(0, "heal", { scale: 0.85 })]],
      ["Greater Heal", HELP, [...cast("#79e8a2"), fx(38, "angel", { color: "#b8ffcc" }), ...strike(52, "heal", { scale: 1.2 }), ...se(80, "holy")]],
      ["Blooming Flowers", HELP, [...cast("#8af07c"), fx(38, "bloom"), ...se(38, "grass", 74, "heal")]],
      ["Drink Potion", HELP, [fx(0, "potion"), ...se(10, "potion", 43, "heal")]],
      ["Magic Restored", HELP, [fx(0, "mana"), ...se(0, "charge", 45, "magic")]],
      ["Attack Up", HELP, [fx(0, "statup", { color: "#ff7a50" }), ...se(0, "buff")]],
      ["Defence Up", HELP, [fx(0, "statup", { color: "#5aa0ff" }), ...se(0, "buff")]],
      ["Magic Up", HELP, [fx(0, "statup", { color: "#b080ff" }), ...se(0, "buff")]],
      ["Speed Up", HELP, [fx(0, "statup", { color: "#7ae890" }), ...se(0, "buff")]],
      ["Power Down", HELP, [fx(0, "statdown"), ...se(0, "debuff")]],
      ["Shield", HELP, [fx(0, "guard"), ...se(0, "equip", 18, "block")]],
      ["Magic Barrier", HELP, [...cast("#6ae0ff"), fx(38, "barrier"), ...se(38, "charge", 64, "bell")]],
      ["Cleansing", HELP, [fx(0, "cleanse"), ...se(0, "water", 36, "heal")]],
      ["Angel Wings", HELP, [...cast("#fff0b0"), fx(38, "angel"), ...se(38, "wind", 80, "holy")]],
      ["Haste", HELP, [fx(0, "haste"), ...se(0, "wind", 24, "buff")]],
      ["Flaring Aura", HELP, [fx(0, "aura"), ...se(0, "charge", 30, "fire"), shake(30, 2, 30)]],
      ["Level Up", HELP, [fx(0, "levelup"), ...se(0, "levelup")]],

      ["Poisoned", ILL, [...strike(0, "poison", { scale: 0.75 })]],
      ["Sleep", ILL, [fx(0, "drowsy"), ...se(0, "sleep")]],
      ["Confusion", ILL, [fx(0, "confusion"), ...se(0, "debuff", 20, "chirp")]],
      ["Stunned", ILL, [fx(0, "stun"), ...se(0, "hit", 8, "thunder")]],
      ["Silence", ILL, [fx(0, "silence"), ...se(0, "whistle", 34, "buzzer")]],
      ["Blindness", ILL, [fx(0, "blind"), ...se(0, "debuff", 44, "dark")]],
      ["Charm", ILL, [fx(0, "charm"), ...se(0, "chirp", 30, "bell")]],
      ["Broken Heart", ILL, [fx(0, "heartbreak"), ...se(0, "heartbeat", 24, "break")]],
      ["Rage", ILL, [fx(0, "rage"), ...se(0, "roar", 12, "fire"), shake(12, 3)]],
      ["Turned to Stone", ILL, [fx(0, "petrify"), ...se(0, "rumble", 53, "earth")]],
      ["Spider Webs", ILL, [fx(0, "webbed"), ...se(0, "miss", 14, "grass", 28, "grass")]],
      ["Chains", ILL, [fx(0, "chained"), ...se(0, "unlock", 14, "unlock", 34, "lever")]],
      ["Doom", ILL, [fx(0, "doom"), ...se(0, "ghost", 20, "tick", 40, "tick", 60, "tick", 91, "dark")]],

      ["Surprise!", LIFE, [fx(0, "surprise"), ...se(0, "alert")]],
      ["Question", LIFE, [fx(0, "wonder"), ...se(0, "chirp")]],
      ["Love", LIFE, [pictures(0, "heart", "rise", 8), ...se(0, "heartbeat", 18, "heartbeat")]],
      ["Music", LIFE, [fx(0, "music"), ...se(0, "whistle", 40, "bell")]],
      ["Fireworks", LIFE, [fx(0, "fireworks"), ...se(0, "whistle", 14, "explosion", 34, "explosion", 54, "explosion", 78, "explosion")]],
      ["Confetti", LIFE, [fx(0, "confetti"), ...se(0, "explosion", 4, "success")]],
      ["Shower of Coins", LIFE, [fx(0, "coins"), ...se(0, "coin", 10, "coin", 20, "coin", 32, "coin")]],
      ["Treasure Found", LIFE, [fx(0, "sparkle", { scale: 1.3 }), pictures(6, "gem", "pop", 1, { duration: 1500 }), ...se(0, "chest", 10, "item")]],
      ["Crowned", LIFE, [pictures(0, "crown", "pop", 1, { duration: 1800 }), fx(6, "confetti"), ...se(0, "success")]],
      ["Sparkles", LIFE, [fx(0, "sparkle"), ...se(0, "bell")]],
      ["Puff of Smoke", LIFE, [fx(0, "smoke"), ...se(0, "teleport")]],
      ["Splash", LIFE, [...strike(0, "splash")]],
      ["Teleport", LIFE, [fx(0, "warp"), ...se(0, "teleport")]],
      ["Vanish", LIFE, [fx(0, "vanish"), ...se(0, "enemydown")]],
    ];
    return list.map(([name, group, items], i) => ({ id: i + 1, name, target: "target", group, items: items.sort((a, b) => a.at - b.at) }));
  },
  // The first three used to be a few short sparks. A project that still has them
  // exactly as they came gets the new ones; an edited animation is left alone.
  _oldStockAnimations: {
    "Slash": [{ at: 0, type: "sound", se: "slash" }, { at: 0, type: "particles", kind: "hit", shape: "burst", count: 12, radius: 44, size: 7, duration: 420 }, { at: 4, type: "flash", anchor: "target", color: "#ffffff", opacity: 0.85, duration: 200 }],
    "Fire Burst": [{ at: 0, type: "sound", se: "magic" }, { at: 0, type: "projectile", color: "#ff9d36", size: 10, duration: 330 }, { at: 18, type: "sound", se: "fire" }, { at: 20, type: "particles", kind: "fire", shape: "burst", count: 18, radius: 54, size: 8, duration: 520 }, { at: 22, type: "flash", anchor: "screen", color: "#ff8830", opacity: 0.25, duration: 260 }, { at: 22, type: "shake", power: 4, speed: 6, duration: 18 }],
    "Healing Light": [{ at: 0, type: "sound", se: "heal" }, { at: 0, type: "particles", kind: "heal", shape: "spiral", count: 16, radius: 42, size: 7, duration: 720 }, { at: 30, type: "particles", kind: "heal", shape: "ring", count: 14, radius: 48, size: 6, duration: 480 }],
  },
  upgradeStockAnimations(p) {
    const fresh = this.stockAnimations();
    for (const a of p.animations || []) {
      const was = a && this._oldStockAnimations[a.name];
      if (was && JSON.stringify(a.items) === JSON.stringify(was)) a.items = fresh.find((f) => f.name === a.name).items;
    }
  },
  // v1 -> v2 (Phase 5): gameplay-systems backfills. Idempotent; every field
  // is additive and inert at its default, so a migrated project plays
  // identically until an author opts in.
  _migrateV1toV2(p) {
    if (!Array.isArray(p.animations)) p.animations = [];
    const sys = p.system || (p.system = {});
    if (sys.battleSystem !== "atb" && sys.battleSystem !== "ctb") sys.battleSystem = "turn";
    if (sys.atbWait == null) sys.atbWait = true;
    if (sys.followers == null) sys.followers = false;
    if (sys.minimap == null) sys.minimap = false;
    if (sys.eightDirectionMovement == null) sys.eightDirectionMovement = false;
    if (!sys.hudDesign) sys.hudDesign = RA.defaultHudDesign();
    if (!sys.vehicles || typeof sys.vehicles !== "object") sys.vehicles = {};
    for (const m of p.maps || []) {
      const n = m.width * m.height;
      if (!Array.isArray(m.regions) || m.regions.length !== n) m.regions = new Array(n).fill(0);
    }
    for (const tr of p.troops || []) {
      if (!Array.isArray(tr.pages)) tr.pages = [];
    }
  },
  // Ensure a map carries the full set of tile/plane arrays the editor and engine
  // index UNGUARDED: the four tile layers plus shadows/passOv/heights/regions,
  // each exactly width*height long. Idempotent — a correctly-sized array is left
  // as-is (so migrateProject stays a no-op on an already-normal project); a
  // missing or wrong-length one is (re)built filled with 0, the "empty" value for
  // every plane. This is the invariant newMap() guarantees. Mutates + returns m.
  normalizeMapPlanes(m) {
    if (!m || typeof m !== "object") return m;
    const n = m.width * m.height;
    if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) return m; // no valid array length to size by
    const layers = m.layers && typeof m.layers === "object" ? m.layers : (m.layers = {});
    for (const role of ["ground", "decor", "decor2", "over"]) {
      if (!Array.isArray(layers[role]) || layers[role].length !== n) layers[role] = new Array(n).fill(0);
    }
    for (const plane of ["shadows", "passOv", "heights", "regions"]) {
      if (!Array.isArray(m[plane]) || m[plane].length !== n) m[plane] = new Array(n).fill(0);
    }
    return m;
  },
  // Run every registered migration step whose version is greater than the
  // project's current meta.formatVersion (missing == 0), in ascending order,
  // then stamp meta.formatVersion to RA.FORMAT_VERSION. See the comment above
  // RA.FORMAT_VERSION for the forward-compat guard's exact behavior.
  migrateProject(p) {
    if (!p || !p.meta) return p;
    const current = Number(p.meta.formatVersion) || 0;
    if (current > RA.FORMAT_VERSION) return p; // forward-compat: don't touch it
    for (const step of RA.migrations) {
      if (step.version > current) step.migrate(p);
    }
    RA.upgradeStockAnimations(p);
    // Backfill every map's tile/plane arrays. The version-gated steps above only
    // fire for OLDER projects; an already-current (v2) project — every MZ/MV
    // import, or a project holding a map some tool left partial — would otherwise
    // slip through with a missing/short plane and crash the first render on load
    // ("crashes on launch until restored"). migrateProject is the one boundary
    // every entry path runs (editor load/import, engine boot, standalone export),
    // so normalizing here fixes them all at once.
    if (Array.isArray(p.maps)) for (const m of p.maps) RA.normalizeMapPlanes(m);
    // Enemies on the map from before version 2.12, in files of any age: the version-gated
    // steps above only see very old ones.
    if (Array.isArray(p.maps))
      for (const m of p.maps) for (const ev of (m && m.events) || [])
        for (const page of (ev && ev.pages) || []) if (page && page.combat) page.combat = RA.convertActionCombat(page);
    // Project-owned 32×32 icon cells. Normalize at every supported load
    // boundary, including already-current v2 projects.
    p.assets = p.assets && typeof p.assets === "object" ? p.assets : {};
    p.assets.tiles = p.assets.tiles && typeof p.assets.tiles === "object" ? p.assets.tiles : {};
    p.assets.icons = Array.isArray(p.assets.icons)
      ? p.assets.icons.filter((src) => typeof src === "string" && /^data:image\//.test(src))
      : [];
    // Reusable conversation/cutscene assets. This normalization intentionally
    // runs for already-current v2 projects too: the feature is additive and
    // older documents simply gain an empty collection.
    p.dialogues = Array.isArray(p.dialogues)
      ? p.dialogues.map((dialogue, index) => RA.normalizeDialogue(dialogue, index))
      : [];
    // Up to 2.8 every game stopped growing at screenScale, 1.6 unless changed. Only
    // a number somebody picked is still a limit; the rest now fill their window.
    if (p.system && !p.system.screenFit)
      p.system.screenFit = p.system.screenScale && Number(p.system.screenScale) !== 1.6 ? "limit" : "fit";
    // Optional eight-direction grid movement. Normalize at every load boundary
    // because already-current v2 projects skip the version-gated migrations.
    p.system = p.system && typeof p.system === "object" ? p.system : {};
    p.system.eightDirectionMovement = p.system.eightDirectionMovement === true;
    // Database ▸ Types lists. Backfill any missing/empty list at every load
    // boundary too, so already-current v2 projects and MZ/MV imports gain
    // lists added after they were saved (currency types, enemy categories and
    // item rarities shipped this way). Existing/customized lists are kept.
    const defTypes = RA.defaultTypes();
    p.system.types = p.system.types && typeof p.system.types === "object" ? p.system.types : {};
    for (const k of Object.keys(defTypes)) {
      if (!Array.isArray(p.system.types[k]) || !p.system.types[k].length) p.system.types[k] = defTypes[k];
    }
    // Online multiplayer settings (Project Beacon MP7·A). Normalized at every
    // load boundary (already-current v2 projects and MZ/MV imports gain the
    // block after they were saved). Inert at its default — `enabled:false` keeps
    // the game byte-identical until an author turns multiplayer on in the DB.
    p.system.multiplayer = RA.normalizeMultiplayer(p.system.multiplayer);
    p.meta.formatVersion = RA.FORMAT_VERSION;
    return p;
  },
};

const DataDefaults = (() => {
  const T = Assets.T;

  function newMap(id, name, width, height, groundTile) {
    const n = width * height;
    return {
      id, name, width, height,
      tilesetId: 1,
      music: "field",
      encounters: { troops: [], rate: 0 },
      layers: {
        ground: new Array(n).fill(groundTile == null ? T.grass : groundTile),
        decor: new Array(n).fill(0),
        decor2: new Array(n).fill(0),
        over: new Array(n).fill(0),
      },
      shadows: new Array(n).fill(0),   // 4-bit quadrant mask per tile: 1=TL 2=TR 4=BL 8=BR
      passOv: new Array(n).fill(0),    // passability override: 0=auto 1=force pass 2=force block
      heights: new Array(n).fill(0),   // HD-2D elevation in tile units (visual only; 0 = flat)
      regions: new Array(n).fill(0),   // region tag per tile: 0 = none, 1-63 (Phase 5)
      events: [],
    };
  }

  function newPage() {
    return {
      name: "",
      cond: {
        switchId: 0, varId: 0, varVal: 0, selfSw: "",
        questId: 0, questStatus: "active",
        objectiveQuestId: 0, objectiveIndex: 0, objectiveStatus: "completed",
      },
      charset: "", dir: 0,
      moveType: "fixed", trigger: "action", priority: "same", through: false,
      combat: RA.defaultActionCombat(),
      commands: [],
    };
  }

  function newEvent(id, x, y, name) {
    return { id, name: name || ("EV" + String(id).padStart(3, "0")), x, y, pages: [newPage()] };
  }

  // ---- map building helpers (sample game) ----
  function L(map, layer) { return map.layers[layer]; }
  function set(map, layer, x, y, t) {
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return;
    L(map, layer)[y * map.width + x] = t;
  }
  function fillRect(map, layer, x1, y1, x2, y2, t) {
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) set(map, layer, x, y, t);
  }
  function shadowCol(map, x, y1, y2, mask) {
    for (let y = y1; y <= y2; y++) {
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      map.shadows[y * map.width + x] |= mask;
    }
  }
  function ev(map, x, y, name, pageSetup) {
    const e = newEvent(RA.nextId(map.events), x, y, name);
    pageSetup(e);
    map.events.push(e);
    return e;
  }
  function page(opts, commands) {
    const p = newPage();
    Object.assign(p, opts);
    if (opts.cond) p.cond = Object.assign(newPage().cond, opts.cond);
    p.commands = commands || [];
    return p;
  }

  // ---------- sample maps ----------
  function buildVillage() {
    const W = 28, m = newMap(1, "Meridian Village", W, 17, T.grass); // fills a widescreen game
    m.music = "town";
    m.ambience = [{ key: "builtin:forest", vol: 0.3 }]; // birds
    // scattered flora
    const r = (() => { let s = 99; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
    for (let y = 0; y < 17; y++) for (let x = 0; x < W; x++) {
      const v = r();
      if (v < 0.06) set(m, "ground", x, y, T.flowers);
      else if (v < 0.12) set(m, "ground", x, y, T.tallgrass);
    }
    // tree border
    for (let x = 0; x < W; x++) { set(m, "decor", x, 0, T.tree); set(m, "decor", x, 16, T.tree); }
    for (let y = 0; y < 17; y++) { set(m, "decor", 0, y, T.tree); set(m, "decor", W - 1, y, T.tree); }
    set(m, "decor", 12, 0, 0); // north gap → cave
    // pond
    fillRect(m, "ground", 3, 11, 7, 14, T.water);
    fillRect(m, "ground", 4, 12, 6, 13, T.deepwater);
    fillRect(m, "ground", 3, 10, 7, 10, T.sand);
    // paths
    fillRect(m, "ground", 12, 0, 12, 16, T.path);
    fillRect(m, "ground", 1, 9, W - 2, 9, T.path);
    // house A (red roof, enterable)
    fillRect(m, "ground", 15, 3, 20, 6, T.dirt);
    fillRect(m, "decor", 15, 3, 20, 4, T.roof_red);
    fillRect(m, "decor", 15, 5, 20, 6, T.wall_wood);
    set(m, "decor", 17, 6, T.door);
    set(m, "decor", 19, 6, T.window);
    // house B (blue roof, locked)
    fillRect(m, "ground", 4, 2, 8, 4, T.dirt);
    fillRect(m, "decor", 4, 2, 8, 2, T.roof_blue);
    fillRect(m, "decor", 4, 3, 8, 4, T.wall_brick);
    set(m, "decor", 6, 4, T.door);
    set(m, "decor", 7, 4, T.window);
    // soft shadows along the east walls of the houses (left half of the next tile)
    shadowCol(m, 21, 4, 6, 1 | 4);
    shadowCol(m, 9, 3, 4, 1 | 4);
    // dressing
    set(m, "decor", 14, 7, T.fence); set(m, "decor", 15, 7, T.fence); set(m, "decor", 16, 7, T.fence);
    set(m, "decor", 21, 6, T.barrel);
    set(m, "decor", 2, 6, T.bush); set(m, "decor", 10, 3, T.rock);
    set(m, "decor", 18, 12, T.tree); set(m, "decor", 19, 13, T.tree); set(m, "decor", 17, 14, T.pine);
    set(m, "decor", 9, 12, T.pine);
    set(m, "decor", 24, 4, T.pine); set(m, "decor", 25, 6, T.bush); set(m, "decor", 24, 12, T.tree); set(m, "decor", 25, 14, T.rock);

    // HD-2D config (enable the WebGL 3D rendering path)
    m.hd2d = { enabled: true, tilt: 50, bloom: false, dof: false, fog: false, lights: true, ambient: 0.45, edge: "fill" };
    // Light test
    m.lights = [{ rx: 12, ry: 8, color: "#FFFF00", radius: 64 }];

    // ---- events ----
    ev(m, 13, 8, "Elder", (e) => {
      e.pages[0] = page({ charset: "elder", moveType: "fixed", trigger: "action" }, [
        { t: "text", name: "Elder Rowan", text: "Welcome to \\c[2]Meridian Village\\c[0], traveler.\nBefore you head north, would you greet our merchant\nand make sure his supply crates arrived?" },
        { t: "questStart", questId: 1 },
        { t: "text", name: "", text: "Started quest: Market Introduction" },
        { t: "text", name: "Elder Rowan", text: "Press [b]Z[/b] or [b]Enter[/b] to talk and confirm.\nPress [b]X[/b] or [b]Esc[/b] to open the menu." },
      ]);
      e.pages.push(page({ cond: { questId: 1, questStatus: "active" }, charset: "elder", moveType: "fixed", trigger: "action" }, [
        { t: "text", name: "Elder Rowan", text: "Please check in with our merchant by the crossroads.\nHe has supplies waiting for the village." },
      ]));
      e.pages.push(page({ cond: { questId: 1, questStatus: "completed" }, charset: "elder", moveType: "fixed", trigger: "action" }, [
        { t: "text", name: "Elder Rowan", text: "You've already helped the village settle in.\nTilda has been asking after you as well." },
      ]));
      e.pages.push(page({ cond: { questId: 4, questStatus: "active" }, charset: "elder", moveType: "fixed", trigger: "action" }, [
        { t: "text", name: "Elder Rowan", text: "So Vale sent you with the news? I appreciate the honesty." },
        { t: "questAdvanceObj", questId: 4, objIndex: 0, amount: 1 },
        { t: "questComplete", questId: 4 },
      ]));
    });
    ev(m, 10, 11, "Villager", (e) => {
      e.pages[0] = page({ charset: "villager_m", moveType: "random", trigger: "action" }, [
        { t: "text", name: "Villager", face: "villager_m", text: "The pond is lovely this time of year.\nJust don't fall in \\i[15]!" },
      ]);
      e.pages.push(page({ cond: { questId: 3, questStatus: "active" }, charset: "villager_m", moveType: "random", trigger: "action" }, [
        { t: "text", name: "Hunter Vale", text: "Have you dealt with two dusk wolves in the cave yet?" },
      ]));
      e.pages.push(page({ cond: { questId: 3, questStatus: "active", objectiveQuestId: 3, objectiveIndex: 0, objectiveStatus: "completed" }, charset: "villager_m", moveType: "random", trigger: "action" }, [
        { t: "text", name: "Hunter Vale", text: "You really did it? Excellent work.\nI'll pay you right away." },
        { t: "questComplete", questId: 3 },
      ]));
      e.pages.push(page({ cond: { questId: 3, questStatus: "completed" }, charset: "villager_m", moveType: "random", trigger: "action" }, [
        { t: "text", name: "Hunter Vale", text: "Those dusk wolves won't trouble the road for a while.\nYou have my thanks." },
      ]));
      e.pages.push(page({ cond: { questId: 3, questStatus: "failed" }, charset: "villager_m", moveType: "random", trigger: "action" }, [
        { t: "if", cond: { kind: "quest", questId: 4, status: "completed" }, then: [
          { t: "text", name: "Hunter Vale", text: "Elder Rowan took the news better than I expected.\nThank you for smoothing things over." },
        ], else: [
          { t: "if", cond: { kind: "quest", questId: 4, status: "active" }, then: [
            { t: "text", name: "Hunter Vale", text: "Please tell Elder Rowan I had to hire another sword.\nI hate leaving him in the dark." },
          ], else: [
            { t: "text", name: "Hunter Vale", text: "I had to hire another hunter after those defeats.\nWould you at least carry the news back to Elder Rowan?" },
            { t: "questStart", questId: 4 },
          ] },
        ] },
      ]));
    });
    ev(m, 11, 8, "Sign", (e) => {
      e.pages[0] = page({ charset: "sign", trigger: "action", priority: "same" }, [
        { t: "text", name: "", text: "— Meridian Village —\nNorth: Whispering Cave" },
      ]);
    });
    ev(m, 21, 4, "Chest", (e) => {
      e.pages[0] = page({ charset: "chest", trigger: "action" }, [
        { t: "se", name: "chest" },
        { t: "item", kind: "item", id: 1, op: "add", val: 2 },
        { t: "text", name: "", text: "Found \\item[1] ×2!" },
        { t: "selfsw", key: "A", val: true },
      ]);
      e.pages.push(page({ cond: { selfSw: "A" }, charset: "chest_open", trigger: "action" }, [
        { t: "text", name: "", text: "The chest is empty." },
      ]));
    });
    ev(m, 16, 8, "Merchant", (e) => {
      e.pages[0] = page({ charset: "merchant", trigger: "action" }, [
        { t: "if", cond: { kind: "quest", questId: 1, status: "active" }, then: [
          { t: "text", name: "Merchant", text: "Ah, Elder Rowan sent you? Good timing.\nThe supply crates made it in before sundown." },
          { t: "questAdvanceObj", questId: 1, objIndex: 0, amount: 1 },
          { t: "questComplete", questId: 1 },
          { t: "text", name: "Merchant", text: "If you see Tilda in the cottage, tell her I'm still selling Potions.\nShe looked worried earlier." },
        ], else: [] },
        { t: "text", name: "Merchant", text: "Welcome! Take a look at my wares." },
        { t: "shop", goods: [
          { kind: "item", id: 1 }, { kind: "item", id: 2 }, { kind: "item", id: 3 }, { kind: "item", id: 9 },
          { kind: "weapon", id: 1 }, { kind: "weapon", id: 2 }, { kind: "weapon", id: 3 },
          { kind: "armor", id: 1 }, { kind: "armor", id: 2 }, { kind: "armor", id: 3 },
        ] },
      ]);
    });
    ev(m, 6, 6, "Bren", (e) => {
      e.pages[0] = page({ charset: "cleric", trigger: "action" }, [
        { t: "text", name: "Bren", text: "I'm Bren, a wandering cleric.\nYou look like you could use a healer." },
        { t: "choices", options: ["Join us!", "Not now"], branches: [
          [
            { t: "party", op: "add", actorId: 3 },
            { t: "se", name: "levelup" },
            { t: "text", name: "", text: "Bren joined the party!" },
            { t: "selfsw", key: "A", val: true },
          ],
          [ { t: "text", name: "Bren", text: "I'll be here if you change your mind." } ],
        ] },
      ]);
      e.pages.push(page({ cond: { selfSw: "A" }, charset: "", trigger: "action" }, []));
    });
    ev(m, 14, 10, "Save Crystal", (e) => {
      e.pages[0] = page({ charset: "savepoint", trigger: "action", priority: "below" }, [
        { t: "se", name: "heal" },
        { t: "heal", full: true },
        { t: "text", name: "", text: "The party rests. HP and MP restored!" },
        { t: "save" },
      ]);
    });
    ev(m, 17, 6, "Door A", (e) => {
      e.pages[0] = page({ charset: "", trigger: "touch", priority: "below", through: true }, [
        { t: "se", name: "door" },
        { t: "transfer", mapId: 3, x: 4, y: 6, dir: 3 },
      ]);
    });
    ev(m, 6, 4, "Door B", (e) => {
      e.pages[0] = page({ charset: "", trigger: "touch", priority: "below", through: true }, [
        { t: "text", name: "", text: "The door is locked." },
      ]);
    });
    ev(m, 12, 0, "To Cave", (e) => {
      e.pages[0] = page({ charset: "", trigger: "touch", priority: "below", through: true }, [
        // Atlas_Transitions: an iris wipe into the cave; Atlas_Weather adds fog there.
        { t: "script", code: "if (window.Atlas) Atlas.transition = 'iris';" },
        { t: "transfer", mapId: 2, x: 8, y: 10, dir: 3 },
      ]);
    });
    return m;
  }

  function buildCave() {
    const m = newMap(2, "Whispering Cave", 16, 12, T.cavefloor);
    m.music = "cave";
    m.ambience = [{ key: "builtin:cave", vol: 0.7 }];
    m.encounters = { troops: [1, 2, 5, 6, 7, 8, 9, 10, 11], rate: 14 };
    // walls
    fillRect(m, "decor", 0, 0, 15, 0, T.cavewall);
    fillRect(m, "decor", 0, 11, 15, 11, T.cavewall);
    fillRect(m, "decor", 0, 0, 0, 11, T.cavewall);
    fillRect(m, "decor", 15, 0, 15, 11, T.cavewall);
    set(m, "decor", 8, 11, 0); // south exit
    // formations
    fillRect(m, "decor", 3, 3, 4, 4, T.cavewall);
    fillRect(m, "decor", 11, 6, 13, 7, T.cavewall);
    set(m, "decor", 5, 8, T.rock); set(m, "decor", 12, 2, T.rock);
    fillRect(m, "ground", 1, 9, 3, 10, T.lava);
    set(m, "ground", 6, 2, T.mushroom); set(m, "ground", 10, 9, T.mushroom);

    // HD-2D showcase (Phase 2): the cave demos the new renderer features —
    // point-light shadows off the rock formations, auto materials (the lava
    // pool and crystal glow in the dark), dust motes, vignette + night grade.
    m.hd2d = {
      enabled: true, tilt: 55, lights: true, ambient: 0.3,
      pointShadows: true, materials: true, dropShadows: true,
      weather: "motes", vignette: true, lut: "night", fxaa: true,
      fog: { color: "#0a0a14" },
    };
    m.lights = [
      { rx: 8, ry: 1, color: "#88eeff", radius: 220 }, // the crystal
      { rx: 2, ry: 9.5, color: "#ff8844", radius: 260 }, // lava glow
    ];

    ev(m, 8, 2, "Guardian", (e) => {
      e.pages[0] = page({ charset: "flame", trigger: "action" }, [
        { t: "text", name: "???", text: "A hulking orc blocks the way\nto the glowing crystal!" },
        { t: "se", name: "encounter" },
        { t: "battle", troopId: 3, escape: false, lose: false },
        { t: "selfsw", key: "A", val: true },
        { t: "text", name: "", text: "The guardian has been defeated!" },
      ]);
      e.pages.push(page({ cond: { selfSw: "A" }, charset: "", trigger: "action" }, []));
    });
    ev(m, 8, 1, "Crystal", (e) => {
      e.pages[0] = page({ charset: "crystal", trigger: "action" }, [
        { t: "if", cond: { kind: "selfsw", key: "A" }, then: [
          { t: "text", name: "", text: "The crystal hums softly." },
        ], else: [
          { t: "se", name: "magic" },
          { t: "text", name: "", text: "You touch the Whispering Crystal...\nA warm light fills the party!" },
          { t: "heal", full: true },
          { t: "gold", op: "add", val: 200 },
          { t: "text", name: "", text: "Received 200 G!" },
          { t: "selfsw", key: "A", val: true },
          { t: "switch", id: 1, val: true },
        ] },
      ]);
    });
    ev(m, 8, 11, "To Village", (e) => {
      e.pages[0] = page({ charset: "", trigger: "touch", priority: "below", through: true }, [
        // back to a plain fade for the village (its perMap entry clears the fog)
        { t: "script", code: "if (window.Atlas) Atlas.transition = 'fade';" },
        { t: "transfer", mapId: 1, x: 12, y: 1, dir: 0 },
      ]);
    });
    return m;
  }

  function buildInterior() {
    const m = newMap(3, "Cottage", 10, 8, T.woodfloor);
    m.music = "town";
    fillRect(m, "decor", 0, 0, 9, 1, T.wall_wood);
    fillRect(m, "decor", 0, 2, 0, 7, T.wall_wood);
    fillRect(m, "decor", 9, 2, 9, 7, T.wall_wood);
    fillRect(m, "decor", 1, 7, 8, 7, T.wall_wood);
    set(m, "decor", 4, 7, 0); // doorway
    set(m, "decor", 3, 1, T.window); set(m, "decor", 6, 1, T.window);
    set(m, "decor", 2, 3, T.table); set(m, "decor", 1, 3, T.chair); set(m, "decor", 3, 3, T.chair);
    set(m, "decor", 7, 2, T.bed);
    set(m, "decor", 1, 2, T.shelf);
    set(m, "decor", 8, 5, T.pot);
    fillRect(m, "ground", 4, 3, 5, 5, T.carpet);

    ev(m, 5, 4, "Resident", (e) => {
      e.pages[0] = page({ charset: "villager_f", moveType: "random", trigger: "action" }, [
        { t: "if", cond: { kind: "quest", questId: 2, status: "completed" }, then: [
          { t: "text", name: "Tilda", text: "That Potion did the trick.\nThank you again for hurrying it over." },
        ], else: [
          { t: "if", cond: { kind: "quest", questId: 2, status: "active" }, then: [
            { t: "if", cond: { kind: "item", itemKind: "item", id: 1 }, then: [
              { t: "text", name: "Tilda", text: "You found a Potion? Oh, wonderful!" },
              { t: "questComplete", questId: 2 },
            ], else: [
              { t: "text", name: "Tilda", text: "If you're heading through the village, could you bring me just one Potion?\nThe merchant should have plenty." },
            ] },
          ], else: [
            { t: "if", cond: { kind: "quest", questId: 1, status: "completed" }, then: [
              { t: "text", name: "Tilda", text: "Since you're helping everyone... could you fetch me a Potion?\nI'd pay you back, of course." },
              { t: "questStart", questId: 2 },
              { t: "text", name: "", text: "Started quest: Tilda's Tonic" },
            ], else: [
              { t: "text", name: "Tilda", text: "Make yourself at home!\nThe bed is free if you need a rest." },
            ] },
          ] },
        ] },
      ]);
    });
    ev(m, 7, 2, "Bed", (e) => {
      e.pages[0] = page({ charset: "", trigger: "action", priority: "below", through: true }, [
        { t: "choices", options: ["Rest", "Leave it"], branches: [
          [
            { t: "se", name: "heal" },
            { t: "heal", full: true },
            { t: "text", name: "", text: "You take a short nap.\nHP and MP fully restored!" },
          ],
          [],
        ] },
      ]);
    });
    ev(m, 4, 7, "Exit", (e) => {
      e.pages[0] = page({ charset: "", trigger: "touch", priority: "below", through: true }, [
        { t: "se", name: "door" },
        { t: "transfer", mapId: 1, x: 17, y: 7, dir: 0 },
      ]);
    });
    return m;
  }

  // ---------- default database ----------
  function newProject() {
    const proj = {
      meta: { engine: "rpgatlas", version: 3, builtinsSeeded: true, animLibrary: RA.stockAnimations().length, stateLibrary: RA.defaultStates().length, formatVersion: RA.FORMAT_VERSION },
      plugins: typeof AtlasBuiltins !== "undefined" ? AtlasBuiltins.seed(1) : [],
      quests: [
        {
          id: 1,
          name: "Market Introduction",
          shortDesc: "Speak with the merchant for Elder Rowan.",
          desc: "Elder Rowan asked you to stop by the crossroads merchant and confirm that the village supply crates arrived safely.",
          category: "side",
          visible: true,
          objectives: [{ kind: "event", label: "Report to the merchant", count: 1 }],
          startReqs: [],
          failConditions: [],
          rewards: [{ kind: "gold", amount: 40 }],
          failEffects: [],
          failText: "",
          nextQuestIds: [2],
          autoStartNext: false,
          allowRestartOnFail: false,
          canAbandon: false,
        },
        {
          id: 2,
          name: "Tilda's Tonic",
          shortDesc: "Bring Tilda a Potion from the village shop.",
          desc: "Tilda in the cottage is feeling faint and asked for a single Potion. Buy one from the merchant and bring it to her.",
          category: "side",
          visible: true,
          objectives: [{ kind: "fetch", label: "Bring Tilda a Potion", itemKind: "item", id: 1, count: 1, targetMapId: 3, targetEventId: 1, consumeOnComplete: true }],
          startReqs: [{ kind: "quest", questId: 1, status: "completed" }],
          failConditions: [],
          rewards: [{ kind: "exp", amount: 30 }, { kind: "gold", amount: 25 }, { kind: "item", itemKind: "item", id: 3, count: 1 }],
          failEffects: [],
          failText: "",
          nextQuestIds: [],
          autoStartNext: false,
          allowRestartOnFail: false,
          canAbandon: false,
        },
        {
          id: 3,
          name: "Wolf Hunt",
          shortDesc: "Defeat two dusk wolves in Whispering Cave.",
          desc: "Hunter Vale wants the road north made safer. Defeat two dusk wolves in Whispering Cave, then return to him for your reward.",
          category: "side",
          visible: true,
          objectives: [{ kind: "kill", label: "Defeat dusk wolves", enemyId: 7, count: 2 }],
          startReqs: [],
          failConditions: [{ kind: "enemyDefeatCount", enemyId: 7, count: 2 }],
          rewards: [{ kind: "exp", amount: 45 }, { kind: "gold", amount: 35 }],
          failEffects: [{ kind: "switch", id: 2, val: "true" }, { kind: "questUnlock", questId: 4 }],
          failText: "Hunter Vale hired another hunter after too many losses, so the original reward is gone.",
          nextQuestIds: [],
          autoStartNext: false,
          allowRestartOnFail: false,
          canAbandon: true,
        },
        {
          id: 4,
          name: "Bad News Travels",
          shortDesc: "Bring Elder Rowan news of Vale's replacement hunter.",
          desc: "After failing the wolf hunt, Hunter Vale asks you to let Elder Rowan know that someone else took the contract.",
          category: "side",
          visible: true,
          objectives: [{ kind: "event", label: "Tell Elder Rowan what happened", count: 1 }],
          startReqs: [{ kind: "quest", questId: 3, status: "failed" }],
          failConditions: [],
          rewards: [{ kind: "gold", amount: 12 }],
          failEffects: [],
          failText: "",
          nextQuestIds: [],
          autoStartNext: false,
          allowRestartOnFail: false,
          canAbandon: false,
        },
      ],
      customChars: [],
      commandPresets: [],
      commonEvents: [],
      dialogues: [],
      tilesets: [{ id: 1, name: "Default", tileProps: {} }],
      assets: { tiles: {}, icons: [] },
      system: {
        title: "Atlas Quest",
        startMapId: 1, startX: 12, startY: 12, startDir: 3,
        party: [1, 2],
        startGold: 150,
        currency: "G",
        switches: [], variables: [],
        startTransparent: false,
        battleView: "side",
        screenWidth: 1280, screenHeight: 720,
        // Flat pictures face the screen on 3D maps, so nobody looks squashed.
        // Games made before this have no such setting and keep their own look.
        billboard: { characters: "screen", props: "screen" },
        uiWidth: 0, uiHeight: 0,
        screenFit: "fit", screenScale: 1.6,
        fontText: RA.FONTS[0].v, fontMenu: RA.FONTS[0].v,
        fontSize: 15, windowOpacity: 93, windowColor: RA.DEFAULT_WINDOW_COLOR,
        sounds: RA.defaultSounds(),
        music: RA.defaultMusic(),
        types: RA.defaultTypes(),
        input: RA.defaultInput(),
        battleSystem: "turn", atbWait: true,       // Phase 5 battle mode
        followers: false, minimap: false,          // Phase 5 map systems
        abs: { helpers: true },                    // Action Combat: friends who walk along fight as well
        eightDirectionMovement: false,             // optional diagonal grid steps
        hudDesign: RA.defaultHudDesign(),           // visual HUD + message layout
        vehicles: {},                              // Phase 5 vehicles (boat/ship/airship)
      },
      // Battle animations (Phase 5): keyframed timelines over the battle-fx
      // primitives. `at` is in ticks (60/s); effect durations in ms.
      animations: RA.stockAnimations(),
      actors: [
        { id: 1, name: "Ardan", classId: 1, level: 1, charset: "hero",    weaponId: 1, armorId: 1 },
        { id: 2, name: "Mira",  classId: 2, level: 1, charset: "heroine", weaponId: 3, armorId: 3, row: "back" },
        { id: 3, name: "Bren",  classId: 3, level: 1, charset: "cleric",  weaponId: 3, armorId: 1, row: "back" },
        { id: 4, name: "Slip",  classId: 4, level: 1, charset: "kid",     weaponId: 1, armorId: 1 },
      ],
      classes: [
        { id: 1, name: "Warrior", icon: 0, base: { mhp: 48, mmp: 10, atk: 13, def: 11, mat: 6,  mdf: 7,  agi: 8 },
          growth: { mhp: 9, mmp: 1.5, atk: 2.6, def: 2.2, mat: 1.1, mdf: 1.4, agi: 1.6 },
          traits: [{ type: "param", key: "atk", value: 110 }, { type: "special", key: "critChance", value: 8 }],
          learnings: [{ level: 3, skillId: 4 }] },
        { id: 2, name: "Mage", icon: 1, base: { mhp: 32, mmp: 24, atk: 7, def: 7, mat: 14, mdf: 11, agi: 9 },
          growth: { mhp: 5.5, mmp: 4, atk: 1.2, def: 1.3, mat: 2.8, mdf: 2.2, agi: 1.7 },
          traits: [{ type: "skill", key: "magic", value: 115 }, { type: "element", key: "fire", value: 80 }],
          learnings: [{ level: 1, skillId: 1 }, { level: 2, skillId: 26 }, { level: 4, skillId: 3 }, { level: 7, skillId: 5 }] },
        { id: 3, name: "Cleric", icon: 2, base: { mhp: 38, mmp: 20, atk: 9, def: 9, mat: 12, mdf: 13, agi: 7 },
          growth: { mhp: 7, mmp: 3.5, atk: 1.6, def: 1.8, mat: 2.4, mdf: 2.6, agi: 1.3 },
          traits: [{ type: "skill", key: "heal", value: 120 }, { type: "state", key: "1", value: 50 }],
          learnings: [{ level: 1, skillId: 2 }, { level: 2, skillId: 8 }, { level: 5, skillId: 25 }, { level: 6, skillId: 6 }] },
        { id: 4, name: "Rogue", icon: 3, base: { mhp: 40, mmp: 14, atk: 11, def: 8, mat: 8, mdf: 8, agi: 14 },
          growth: { mhp: 7.5, mmp: 2, atk: 2.2, def: 1.6, mat: 1.5, mdf: 1.5, agi: 2.8 },
          traits: [{ type: "param", key: "agi", value: 115 }, { type: "special", key: "critChance", value: 12 }],
          learnings: [{ level: 3, skillId: 4 }] },
        { id: 5, name: "Paladin", icon: 64, base: { mhp: 50, mmp: 12, atk: 11, def: 14, mat: 7, mdf: 12, agi: 6 },
          growth: { mhp: 9.5, mmp: 1.8, atk: 2.2, def: 2.8, mat: 1.2, mdf: 2.3, agi: 1.1 },
          traits: [{ type: "param", key: "def", value: 110 }, { type: "special", key: "guardDamage", value: 70 }],
          learnings: [{ level: 2, skillId: 16 }, { level: 5, skillId: 21 }] },
        { id: 6, name: "Ranger", icon: 65, base: { mhp: 40, mmp: 12, atk: 12, def: 8, mat: 7, mdf: 8, agi: 13 },
          growth: { mhp: 7.5, mmp: 1.8, atk: 2.4, def: 1.6, mat: 1.3, mdf: 1.5, agi: 2.6 },
          traits: [{ type: "param", key: "agi", value: 110 }, { type: "special", key: "critChance", value: 10 }],
          learnings: [{ level: 1, skillId: 14 }, { level: 4, skillId: 22 }] },
        { id: 7, name: "Dark Knight", icon: 66, base: { mhp: 46, mmp: 14, atk: 14, def: 10, mat: 9, mdf: 7, agi: 8 },
          growth: { mhp: 8.5, mmp: 2, atk: 2.8, def: 1.9, mat: 1.7, mdf: 1.2, agi: 1.6 },
          traits: [{ type: "param", key: "atk", value: 115 }, { type: "special", key: "damageTaken", value: 110 }],
          learnings: [{ level: 3, skillId: 15 }, { level: 6, skillId: 18 }] },
        { id: 8, name: "Sage", icon: 67, base: { mhp: 34, mmp: 26, atk: 7, def: 8, mat: 13, mdf: 12, agi: 8 },
          growth: { mhp: 6, mmp: 4.2, atk: 1.2, def: 1.5, mat: 2.6, mdf: 2.4, agi: 1.5 },
          traits: [{ type: "skill", key: "magic", value: 110 }, { type: "skill", key: "heal", value: 110 }],
          learnings: [{ level: 1, skillId: 2 }, { level: 3, skillId: 17 }, { level: 5, skillId: 23 }, { level: 6, skillId: 25 }, { level: 8, skillId: 24 }] },
      ],
      skills: [
        { id: 1, name: "Fireball",     icon: 8,  type: "magic", power: 26, mp: 5,  scope: "enemy",   color: "#f07030", animationId: 2 },
        { id: 2, name: "Heal",         icon: 11, type: "heal",  power: 40, mp: 4,  scope: "ally",    color: "#70e090", animationId: 3 },
        { id: 3, name: "Ice Shard",    icon: 9,  type: "magic", power: 38, mp: 8,  scope: "enemy",   color: "#80c8f0" },
        { id: 4, name: "Power Strike", icon: RA.iconNamed("Mighty Arm"), type: "phys",  power: 24, mp: 3,  scope: "enemy",   color: "#f0d060", animationId: 1 },
        { id: 5, name: "Thunder",      icon: 10, type: "magic", power: 34, mp: 12, scope: "enemies", color: "#e8e870" },
        { id: 6, name: "Group Heal",   icon: RA.iconNamed("Green Cross"), type: "heal",  power: 30, mp: 10, scope: "allies",  color: "#70e090" },
        { id: 7, name: "Venom Sting",  icon: 12, type: "phys",  power: 8,  mp: 0,  scope: "enemy",   color: "#a050d8", stateId: 1, stateChance: 65 },
        { id: 8, name: "Purify",       icon: 11, type: "heal",  power: 10, mp: 3,  scope: "ally",    color: "#e8e8a0", stateId: 1, stateOp: "remove" },
        { id: 9, name: "Spore Cloud",   icon: 12, type: "magic", power: 12, mp: 0,  scope: "enemy",   color: "#b86ad8", stateId: 1, stateChance: 50 },
        { id: 10, name: "Bone Crush",   icon: RA.iconNamed("Bone"), type: "phys", power: 18, mp: 0,  scope: "enemy",   color: "#e8ddba", stateId: 5, stateChance: 45 },
        { id: 11, name: "Ember Hex",    icon: 8,  type: "magic", power: 22, mp: 0,  scope: "enemy",   color: "#ff7048" },
        { id: 12, name: "Static Burst", icon: 10, type: "magic", power: 20, mp: 0,  scope: "enemy",   color: "#8de8ff", stateId: 2, stateChance: 25 },
        { id: 13, name: "Flame Slash",  icon: 72,  type: "phys",  power: 30, mp: 6,  scope: "enemy",   color: "#ff8040", element: "fire", animationId: 11, stateId: 4, stateChance: 40 },
        { id: 14, name: "Aimed Shot",   icon: 79,  type: "phys",  power: 26, mp: 4,  scope: "enemy",   color: "#c8e858", animationId: 5 },
        { id: 15, name: "Shadow Edge",  icon: 81,  type: "phys",  power: 34, mp: 8,  scope: "enemy",   color: "#9060c8", animationId: 12 },
        { id: 16, name: "Holy Smite",   icon: 99,  type: "magic", power: 32, mp: 8,  scope: "enemy",   color: "#f8e8a0" },
        { id: 17, name: "Blizzard",     icon: 97,  type: "magic", power: 30, mp: 13, scope: "enemies", color: "#a0d8f8", element: "ice" },
        { id: 18, name: "Inferno",      icon: 96,  type: "magic", power: 33, mp: 15, scope: "enemies", color: "#ff7030", element: "fire", animationId: 2, stateId: 4, stateChance: 35 },
        { id: 19, name: "Chain Lightning", icon: 98, type: "magic", power: 28, mp: 12, scope: "enemies", color: "#f8f080", element: "thunder" },
        { id: 20, name: "Regrowth",     icon: 117, type: "heal",  power: 26, mp: 5,  scope: "ally",    color: "#80e8a0", stateId: 3, stateChance: 100, animationId: 3 },
        { id: 21, name: "Sanctuary",    icon: 115, type: "heal",  power: 24, mp: 12, scope: "allies",  color: "#f8e8b0", animationId: 3, stateId: 7, stateChance: 100 },
        { id: 22, name: "Venom Volley", icon: 106, type: "phys",  power: 14, mp: 6,  scope: "enemies", color: "#b070d8", stateId: 1, stateChance: 45 },
        { id: 23, name: "Moonbeam",     icon: 68,  type: "magic", power: 38, mp: 11, scope: "enemy",   color: "#b0c0f8", stateId: 6, stateChance: 35 },
        { id: 24, name: "Meteor",       icon: 119, type: "magic", power: 44, mp: 20, scope: "enemies", color: "#ff9048", element: "fire", animationId: 4 },
        { id: 25, name: "Revive",       icon: 99,  type: "heal",  power: 60, mp: 16, scope: "ally",    color: "#f8e8b0", revive: true, animationId: 10 },
        { id: 26, name: "Levitate",     icon: 15,  type: "heal",  power: 0,  mp: 3,  scope: "ally",    color: "#a8dcff", formula: "0", stateId: 8, stateChance: 100, desc: "Lifts one ally off the ground. Physical attacks miss them more often." },
      ],
      states: RA.defaultStates(),
      items: [
        { id: 1, name: "Potion",    icon: 24, price: 50,  hp: 50,  mp: 0,  desc: "Restores 50 HP." },
        { id: 2, name: "Hi-Potion", icon: 27, price: 180, hp: 150, mp: 0,  desc: "Restores 150 HP." },
        { id: 3, name: "Ether",     icon: 25, price: 120, hp: 0,   mp: 30, desc: "Restores 30 MP." },
        { id: 4, name: "Elixir",    icon: 31, price: 600, hp: 9999, mp: 9999, desc: "Fully restores HP and MP." },
        { id: 5, name: "Herbal Tonic", icon: 110, price: 25,  hp: 25,  mp: 0,   desc: "A bitter field remedy. Restores 25 HP." },
        { id: 6, name: "Golden Apple", icon: 104, price: 250, hp: 120, mp: 20,  desc: "Restores 120 HP and 20 MP." },
        { id: 7, name: "Mega Ether",   icon: 109, price: 400, hp: 0,   mp: 100, desc: "Restores 100 MP." },
        { id: 8, name: "Life Elixir",  icon: 111, price: 900, hp: 500, mp: 100, desc: "Restores 500 HP and 100 MP." },
        { id: 9, name: "Phoenix Feather", icon: 112, price: 300, hp: 80, mp: 0, desc: "Revives a fallen ally, restoring 80 HP. Has no effect on the living.", revive: true },
      ],
      weapons: [
        { id: 1, name: "Bronze Sword", icon: 48, price: 100, wtypeId: 2, params: { atk: 5 } },
        { id: 2, name: "Iron Sword",   icon: 49, price: 350, wtypeId: 2, params: { atk: 10 } },
        { id: 3, name: "Oak Staff",    icon: 51, price: 90,  wtypeId: 6, params: { atk: 3, mat: 4 } },
        { id: 4, name: "Crystal Rod",  icon: 52, price: 420, wtypeId: 7, params: { atk: 5, mat: 10 } },
        { id: 5, name: "Hunting Bow",  icon: 53, price: 130, wtypeId: 5, params: { atk: 6, agi: 2 } },
        { id: 6, name: "Battle Axe",   icon: 83, price: 380, wtypeId: 3, params: { atk: 12 } },
        { id: 7, name: "Flame Sword",  icon: 72, price: 800, wtypeId: 2, params: { atk: 14, mat: 4 } },
        { id: 8, name: "Gale Bow",     icon: 79, price: 860, wtypeId: 5, params: { atk: 13, agi: 4 } },
      ],
      armors: [
        { id: 1, name: "Leather Vest", icon: 56, price: 80,  atypeId: 3, etypeId: 4, params: { def: 4 } },
        { id: 2, name: "Chainmail",    icon: 57, price: 320, atypeId: 4, etypeId: 4, params: { def: 9 } },
        { id: 3, name: "Cloth Robe",   icon: 58, price: 60,  atypeId: 2, etypeId: 4, params: { def: 2, mdf: 3 } },
        { id: 4, name: "Mage Cloak",   icon: 61, price: 280, atypeId: 2, etypeId: 4, params: { def: 4, mdf: 8 } },
        { id: 5, name: "Iron Shield",  icon: 55, price: 150, atypeId: 5, etypeId: 2, params: { def: 5 } },
        { id: 6, name: "Steel Helm",   icon: 59, price: 140, atypeId: 4, etypeId: 3, params: { def: 4 } },
        { id: 7, name: "Golden Mail",  icon: 88, price: 900, atypeId: 4, etypeId: 4, params: { def: 14, mdf: 6 } },
        { id: 8, name: "Swift Boots",  icon: 95, price: 420, atypeId: 1, etypeId: 5, params: { def: 2, agi: 6 } },
      ],
      enemies: [
        { id: 1, name: "Slime", sprite: "slime", color: "#5aa84f",
          stats: { mhp: 34, atk: 10, def: 6, mat: 4, mdf: 4, agi: 6 }, exp: 8, gold: 12,
          actions: [{ skillId: 0, weight: 5 }] },
        { id: 2, name: "Cave Bat", sprite: "bat", color: "#7a5a9a",
          stats: { mhp: 26, atk: 12, def: 4, mat: 6, mdf: 6, agi: 14 }, exp: 10, gold: 14,
          actions: [{ skillId: 0, weight: 5 }] },
        { id: 3, name: "Orc Brute", sprite: "orc", color: "#6a9a4a",
          stats: { mhp: 110, atk: 18, def: 11, mat: 6, mdf: 8, agi: 7 }, exp: 40, gold: 80,
          actions: [{ skillId: 0, weight: 5 }, { skillId: 4, weight: 2 }] },
        { id: 4, name: "Ghost", sprite: "ghost", color: "#9ab8d8",
          stats: { mhp: 44, atk: 8, def: 6, mat: 16, mdf: 14, agi: 10 }, exp: 22, gold: 30,
          actions: [{ skillId: 0, weight: 3 }, { skillId: 3, weight: 3 }] },
        { id: 5, name: "Golem", sprite: "golem", color: "#8a8a96",
          stats: { mhp: 150, atk: 22, def: 18, mat: 4, mdf: 10, agi: 4 }, exp: 60, gold: 120,
          actions: [{ skillId: 0, weight: 5 }] },
        { id: 6, name: "Wasp", sprite: "wasp", color: "#d8b04f",
          stats: { mhp: 22, atk: 14, def: 4, mat: 4, mdf: 4, agi: 18 }, exp: 9, gold: 10,
          actions: [{ skillId: 0, weight: 5 }, { skillId: 7, weight: 3 }] },
        { id: 7, name: "Dusk Wolf", sprite: "wolf", color: "#50668a",
          stats: { mhp: 52, atk: 17, def: 8, mat: 4, mdf: 7, agi: 16 }, exp: 20, gold: 24,
          actions: [{ skillId: 0, weight: 6 }, { skillId: 4, weight: 2 }] },
        { id: 8, name: "Gloomcap", sprite: "shroom", color: "#a94f91",
          stats: { mhp: 58, atk: 8, def: 9, mat: 15, mdf: 14, agi: 5 }, exp: 24, gold: 28,
          actions: [{ skillId: 0, weight: 3 }, { skillId: 9, weight: 5 }] },
        { id: 9, name: "Boneguard", sprite: "skeleton", color: "#b8ad91",
          stats: { mhp: 68, atk: 18, def: 12, mat: 5, mdf: 8, agi: 10 }, exp: 28, gold: 34,
          actions: [{ skillId: 0, weight: 5 }, { skillId: 10, weight: 3 }] },
        { id: 10, name: "Cinder Imp", sprite: "imp", color: "#b7464f",
          stats: { mhp: 46, atk: 10, def: 7, mat: 19, mdf: 12, agi: 15 }, exp: 30, gold: 38,
          actions: [{ skillId: 0, weight: 2 }, { skillId: 11, weight: 5 }] },
        { id: 11, name: "Shardling", sprite: "crystal", color: "#50b9d0",
          stats: { mhp: 82, atk: 12, def: 17, mat: 18, mdf: 18, agi: 6 }, exp: 36, gold: 48,
          actions: [{ skillId: 0, weight: 3 }, { skillId: 12, weight: 4 }] },
        { id: 12, name: "Mire Serpent", sprite: "serpent", color: "#4f9a72",
          stats: { mhp: 74, atk: 20, def: 10, mat: 10, mdf: 11, agi: 13 }, exp: 34, gold: 42,
          actions: [{ skillId: 0, weight: 5 }, { skillId: 7, weight: 3 }] },
      ],
      troops: [
        { id: 1, name: "Slime x2", enemies: [1, 1] },
        { id: 2, name: "Bat Flock", enemies: [2, 2, 2] },
        { id: 3, name: "Orc Patrol", enemies: [3, 1] },
        { id: 4, name: "Ghosts", enemies: [4, 4] },
        { id: 5, name: "Wasp Swarm", enemies: [6, 6] },
        { id: 6, name: "Dusk Pack", enemies: [7, 7] },
        { id: 7, name: "Fungal Circle", enemies: [8, 1, 8] },
        { id: 8, name: "Bone Patrol", enemies: [9, 9] },
        { id: 9, name: "Cinder Mischief", enemies: [10, 10, 2] },
        { id: 10, name: "Crystal Ward", enemies: [11, 4] },
        { id: 11, name: "Mire Hunters", enemies: [12, 6] },
      ],
      maps: [],
    };
    for (let i = 1; i <= 50; i++) proj.system.switches.push("");
    for (let i = 1; i <= 50; i++) proj.system.variables.push("");
    proj.system.switches[0] = "Crystal Found";
    proj.system.switches[1] = "Wolf Hunt Lost";
    RA.addMonsterLibrary(proj);
    RA.addHeroLibrary(proj);
    RA.addGearLibrary(proj);
    for (const s of proj.skills) if (!s.element) s.element = RA.elementOfSkill(s); // as every loaded game has it
    proj.maps = [buildVillage(), buildCave(), buildInterior()];
    // Like every new Show Text, the starter game's messages shrink to fit.
    (function fit(node) {
      if (!node || typeof node !== "object") return;
      if (node.t === "text") node.shrinkWidth = node.shrinkHeight = true;
      for (const key of Object.keys(node)) fit(node[key]);
    })(proj.maps.map((m) => m.events));
    return proj;
  }

  return { newProject, newMap, newEvent, newPage };
})();
if (typeof window !== "undefined") {
  window.RA = RA;
  window.DataDefaults = DataDefaults;
}
