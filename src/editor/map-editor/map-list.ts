/* RPGAtlas — src/editor/map-editor/map-list.ts
   Map list, add/delete map, random map generator, map properties, resize.
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 1):
   logic unchanged, closure vars routed through editor-state.ts; calls into
   not-yet-extracted sections go through editorHooks.
   Copyright (C) 2026 RPGAtlas contributors - GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, DataDefaults, RA, LAYER_ORDER, editorState as S, curMap, t } from "../editor-state";
import { pictureSel } from "../art-picker";
import { $, h, tIn, nIn, sel, chk, field, row, tick, ticks, group, hint, dbOpts, MUSIC_OPTS, BGS_OPTS } from "../dom";
import { modal, confirmBox, showPopupMenu } from "../modals";
import { touch } from "../persistence";
import { renderMap } from "./map-render";
import { heightsOf, regionsOf, shadowsOf, passOvOf } from "./painting";
import { setStatus, flashStatus } from "./status";
import { viewportDirty } from "./hd-viewport";
import { walkCommands } from "../event-editor/command-list";
import { beginEdit, endEdit } from "../edit-scope";
import { subTabs } from "../database/shared";
import { shiftBuild } from "../../shared/blocks";
import { mapSizeFor } from "../../shared/map-size";
import { NEW_TEXT } from "../../shared/show-text";

  // ============================ map list ============================
  export function rebuildMapList() {
    const ul = $("maplist");
    ul.innerHTML = "";
    // The web view's own menu (Refresh, Print…) has no business over the list.
    ul.oncontextmenu = (e: MouseEvent) => e.preventDefault();
    for (const m of S.proj.maps) {
      const pick = () => { S.curMapId = m.id; S.selectedEvent = null; rebuildMapList(); renderMap(); setStatus(); };
      const li = h("li", {
        class: m.id === S.curMapId ? "sel" : "",
        onclick: pick,
        ondblclick() { openMapProps(); },
        oncontextmenu(e: MouseEvent) {
          if (m.id !== S.curMapId) pick(); // the menu acts on the map under the pointer
          showPopupMenu(e.clientX, e.clientY, [{ label: t("Edit Map"), onClick: () => openMapProps() }]);
        },
      }, m.id + ": " + m.name);
      ul.appendChild(li);
    }
  }
  export function addMap() {
    const id = RA.nextId(S.proj.maps);
    const m = DataDefaults.newMap(id, t("Map {id}", { id }), ...mapSizeFor(S.proj.system), Assets.T.grass);
    S.proj.maps.push(m);
    S.curMapId = id;
    rebuildMapList(); renderMap(); touch();
    openMapProps();
  }
  export function deleteMap() {
    if (S.proj.maps.length <= 1) { alert(t("A project needs at least one map.")); return; }
    const m = curMap();
    confirmBox(t("Delete map \"{name}\"? This cannot be undone.", { name: m.name }), () => {
      const danglers: any[] = [];
      for (const om of S.proj.maps) {
        if (om.id === m.id) continue;
        for (const ev of om.events) {
          walkCommands(ev.pages.flatMap((pg: any) => pg.commands || []), (c: any) => {
            if (c.t === "transfer" && c.mapId === m.id) danglers.push(om.name + " → " + ev.name);
          });
        }
      }
      S.proj.maps = S.proj.maps.filter((x: any) => x.id !== m.id);
      if (S.proj.system.startMapId === m.id) S.proj.system.startMapId = S.proj.maps[0].id;
      S.curMapId = S.proj.maps[0].id;
      rebuildMapList(); renderMap(); touch();
      if (danglers.length) {
        alert(t("Map \"{name}\" was deleted, but these events still have a Transfer Player command targeting it and need to be fixed manually:\n\n{list}", { name: m.name, list: danglers.join("\n") }));
      }
    });
  }

  export function openMapGenProps() {
    const work = {
      name: "Random Map",
      width: 24,
      height: 18,
      theme: "grassland",
      style: "wilderness",
      density: "medium",
      setStart: true
    };

    const content = h("div", null,
      row(
        field("Name", tIn(work, "name")),
        field("Width", nIn(work, "width", 8, 100)),
        field("Height", nIn(work, "height", 8, 100))
      ),
      row(field("Theme", sel(work, "theme", [
        { v: "grassland", l: t("Grassland / Forest") },
        { v: "desert", l: t("Desert / Oasis") },
        { v: "cave", l: t("Cave / Lava") },
        { v: "snow", l: t("Snow / Ice") },
        { v: "swamp", l: t("Swamp / Marsh") }
      ])),
      field("Generator Style", sel(work, "style", [
        { v: "wilderness", l: t("Wilderness (Open)") },
        { v: "cellular", l: t("Cave (Cellular Automata)") },
        { v: "maze", l: t("Maze / Labyrinth") },
        { v: "islands", l: t("Islands") }
      ])),
      field("Object Density", sel(work, "density", [
        { v: "sparse", l: t("Sparse") },
        { v: "medium", l: t("Medium") },
        { v: "dense", l: t("Dense") }
      ]))),
      ticks(tick("Set as Starting Map", chk(work, "setStart"), "New games begin here."))
    );

    modal({
      title: "Generate Random Map",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Generate", primary: true, onClick(close: any) {
          const m = performMapGeneration(work);
          S.proj.maps.push(m);
          S.curMapId = m.id;
          if (work.setStart) {
            S.proj.system.startMapId = m.id;
            S.proj.system.startX = m.tempStartX;
            S.proj.system.startY = m.tempStartY;
          }
          delete m.tempStartX;
          delete m.tempStartY;
          
          close();
          rebuildMapList();
          renderMap();
          touch();
          flashStatus(t("Generated map \"{name}\"", { name: m.name }));
        } },
        { label: "Cancel" }
      ]
    });
  }

  export function performMapGeneration(opts: any) {
    const w = parseInt(opts.width) || 20;
    const h = parseInt(opts.height) || 15;
    const n = w * h;
    const id = RA.nextId(S.proj.maps);
    
    const [music, background] = (({
      cave: ["cave", "cave"], desert: ["desert", "wind"], snow: ["snow", "wind"], swamp: ["mystery", "swamp"],
    }) as Record<string, string[]>)[opts.theme] || ["field", "forest"];
    
    const m: any = {
      id, name: opts.name || ("Random Map " + id), width: w, height: h,
      tilesetId: (S.proj.tilesets && S.proj.tilesets[0]) ? S.proj.tilesets[0].id : 1,
      music,
      ambience: [{ key: "builtin:" + background, vol: 0.4 }],
      encounters: { troops: [], rate: 0 },
      layers: {
        ground: new Array(n).fill(0),
        decor: new Array(n).fill(0),
        decor2: new Array(n).fill(0),
        over: new Array(n).fill(0),
      },
      shadows: new Array(n).fill(0),
      passOv: new Array(n).fill(0),
      heights: new Array(n).fill(0),
      regions: new Array(n).fill(0),
      events: [],
    };

    const T = Assets.T;
    
    const themes: any = {
      grassland: {
        floor: T.grass,
        patches: [
          { t: T.flowers, p: 0.08 },
          { t: T.tallgrass, p: 0.12 },
          { t: T.dirt, p: 0.05 }
        ],
        water: T.water,
        deepwater: T.deepwater,
        wall: T.cliff,
        decor: [
          { t: T.tree, w: 4 },
          { t: T.pine, w: 3 },
          { t: T.bush, w: 3 },
          { t: T.rock, w: 2 },
          { t: T.flowerpot, w: 1 }
        ]
      },
      desert: {
        floor: T.sand,
        patches: [
          { t: T.dirt, p: 0.08 }
        ],
        water: T.water,
        deepwater: T.deepwater,
        wall: T.wall_brick,
        decor: [
          { t: T.cactus, w: 6 },
          { t: T.deadtree, w: 3 },
          { t: T.rock, w: 3 }
        ]
      },
      cave: {
        floor: T.cavefloor,
        patches: [
          { t: T.crystalfloor, p: 0.15 }
        ],
        water: T.lava,
        deepwater: T.lava,
        wall: T.cavewall,
        decor: [
          { t: T.mushroom, w: 4 },
          { t: T.rock, w: 4 },
          { t: T.crystals, w: 3 },
          { t: T.lava_rock, w: 1 }
        ]
      },
      snow: {
        floor: T.snow,
        patches: [
          { t: T.ice, p: 0.15 }
        ],
        water: T.water,
        deepwater: T.deepwater,
        wall: T.wall_stone,
        decor: [
          { t: T.snowtree, w: 5 },
          { t: T.pine, w: 4 },
          { t: T.rock, w: 2 },
          { t: T.pillar, w: 1 }
        ]
      },
      swamp: {
        floor: T.dirt,
        patches: [
          { t: T.grass, p: 0.15 }
        ],
        water: T.swamp,
        deepwater: T.swamp,
        wall: T.wall_wood,
        decor: [
          { t: T.deadtree, w: 5 },
          { t: T.waterlily, w: 3 },
          { t: T.rock, w: 2 },
          { t: T.cobweb, w: 1 }
        ]
      }
    };
    
    const th = themes[opts.theme] || themes.grassland;
    let grid = Array.from({ length: h }, () => new Array(w).fill(false));
    
    if (opts.style === "cellular") {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
            grid[y][x] = true;
          } else {
            grid[y][x] = Math.random() < 0.45;
          }
        }
      }
      for (let step = 0; step < 4; step++) {
        const nextGrid: any[] = [];
        for (let y = 0; y < h; y++) {
          nextGrid[y] = [];
          for (let x = 0; x < w; x++) {
            if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
              nextGrid[y][x] = true;
              continue;
            }
            let walls = 0;
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (grid[y + dy][x + dx]) walls++;
              }
            }
            nextGrid[y][x] = walls >= 5;
          }
        }
        grid = nextGrid;
      }
      
      const visited = Array.from({ length: h }, () => new Array(w).fill(false));
      const components = [];
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          if (!grid[y][x] && !visited[y][x]) {
            const comp = [];
            const queue: any[] = [[x, y]];
            visited[y][x] = true;
            while (queue.length > 0) {
              const [cx, cy] = queue.shift();
              comp.push([cx, cy]);
              const neighbors = [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]];
              for (const [nx, ny] of neighbors) {
                if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                  if (!grid[ny][nx] && !visited[ny][nx]) {
                    visited[ny][nx] = true;
                    queue.push([nx, ny]);
                  }
                }
              }
            }
            components.push(comp);
          }
        }
      }
      
      let largest: any[] = [];
      for (const comp of components) {
        if (comp.length > largest.length) {
          largest = comp;
        }
      }
      
      if (largest.length === 0) {
        const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            grid[cy + dy][cx + dx] = false;
            largest.push([cx + dx, cy + dy]);
          }
        }
      }
      
      const finalFloorSet = new Set(largest.map(([x, y]) => `${x},${y}`));
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!grid[y][x] && !finalFloorSet.has(`${x},${y}`)) {
            grid[y][x] = true;
          }
        }
      }
      
    } else if (opts.style === "islands") {
      const cx = w / 2, cy = h / 2;
      const maxD = Math.sqrt(cx * cx + cy * cy);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
            grid[y][x] = true;
          } else {
            const dx = x - cx, dy = y - cy;
            const d = Math.sqrt(dx * dx + dy * dy);
            const landProb = 0.65 * (1 - d / maxD);
            grid[y][x] = Math.random() > Math.max(0.1, landProb);
          }
        }
      }
      for (let step = 0; step < 3; step++) {
        const nextGrid: any[] = [];
        for (let y = 0; y < h; y++) {
          nextGrid[y] = [];
          for (let x = 0; x < w; x++) {
            if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
              nextGrid[y][x] = true;
              continue;
            }
            let landCount = 0;
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (!grid[y + dy][x + dx]) landCount++;
              }
            }
            nextGrid[y][x] = landCount < 5;
          }
        }
        grid = nextGrid;
      }
      
    } else if (opts.style === "maze") {
      grid = Array.from({ length: h }, () => new Array(w).fill(true));
      const stack: any[] = [];
      const startX = 1, startY = 1;
      grid[startY][startX] = false;
      stack.push([startX, startY]);
      
      while (stack.length > 0) {
        const [cx, cy] = stack[stack.length - 1];
        const neighbors = [];
        const dirs = [[0, -2], [0, 2], [-2, 0], [2, 0]];
        for (const [dx, dy] of dirs) {
          const nx = cx + dx, ny = cy + dy;
          if (nx > 0 && nx < w - 1 && ny > 0 && ny < h - 1) {
            if (grid[ny][nx]) {
              neighbors.push([nx, ny, dx, dy]);
            }
          }
        }
        if (neighbors.length > 0) {
          const [nx, ny, dx, dy] = neighbors[Math.floor(Math.random() * neighbors.length)];
          grid[ny][nx] = false;
          grid[cy + dy / 2][cx + dx / 2] = false;
          stack.push([nx, ny]);
        } else {
          stack.pop();
        }
      }
      
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          if (grid[y][x] && Math.random() < 0.08) {
            const horiz = !grid[y][x - 1] && !grid[y][x + 1];
            const vert = !grid[y - 1][x] && !grid[y + 1][x];
            if (horiz || vert) {
              grid[y][x] = false;
            }
          }
        }
      }
      
    } else {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
            grid[y][x] = true;
          }
        }
      }
      const numFormations = Math.floor(Math.random() * 3) + 1;
      for (let f = 0; f < numFormations; f++) {
        const fx = Math.floor(Math.random() * (w - 6)) + 2;
        const fy = Math.floor(Math.random() * (h - 6)) + 2;
        const fw = Math.floor(Math.random() * 3) + 2;
        const fh = Math.floor(Math.random() * 3) + 2;
        for (let y = fy; y < fy + fh; y++) {
          for (let x = fx; x < fx + fw; x++) {
            grid[y][x] = true;
          }
        }
      }
    }
    
    const ground = m.layers.ground;
    const decor = m.layers.decor;
    
    const isPond = new Array(n).fill(false);
    if (opts.style !== "islands") {
      const numPonds = opts.style === "wilderness" ? Math.floor(Math.random() * 3) + 1 : (Math.random() < 0.4 ? 1 : 0);
      for (let p = 0; p < numPonds; p++) {
        const px = Math.floor(Math.random() * (w - 6)) + 3;
        const py = Math.floor(Math.random() * (h - 6)) + 3;
        const pr = Math.floor(Math.random() * 2) + 2;
        for (let y = py - pr; y <= py + pr; y++) {
          for (let x = px - pr; x <= px + pr; x++) {
            if (x > 0 && x < w - 1 && y > 0 && y < h - 1 && !grid[y][x]) {
              const dx = x - px, dy = y - py;
              if (dx * dx + dy * dy <= pr * pr + 1) {
                isPond[y * w + x] = true;
              }
            }
          }
        }
      }
    }
    
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (grid[y][x]) {
          if (opts.style === "islands") {
            ground[i] = Math.random() < 0.45 ? th.deepwater : th.water;
          } else {
            ground[i] = th.floor;
            decor[i] = th.wall;
          }
        } else if (isPond[i]) {
          ground[i] = th.water;
        } else {
          ground[i] = th.floor;
          for (const patch of th.patches) {
            if (Math.random() < patch.p) {
              ground[i] = patch.t;
              break;
            }
          }
        }
      }
    }
    
    const walkable: any[] = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (!grid[y][x] && !isPond[i]) {
          walkable.push({ x, y });
        }
      }
    }
    
    if (walkable.length === 0) {
      const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
      grid[cy][cx] = false;
      isPond[cy * w + cx] = false;
      ground[cy * w + cx] = th.floor;
      walkable.push({ x: cx, y: cy });
    }
    
    const startIdx = Math.floor(Math.random() * walkable.length);
    const startCell = walkable[startIdx];
    m.tempStartX = startCell.x;
    m.tempStartY = startCell.y;
    walkable.splice(startIdx, 1);
    
    let exitCell = null;
    let maxD2 = -1;
    let exitIdx = -1;
    for (let i = 0; i < walkable.length; i++) {
      const dx = walkable[i].x - startCell.x;
      const dy = walkable[i].y - startCell.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > maxD2) {
        maxD2 = d2;
        exitCell = walkable[i];
        exitIdx = i;
      }
    }
    if (exitCell && exitIdx >= 0) {
      walkable.splice(exitIdx, 1);
      const eId = RA.nextId(m.events);
      const e = DataDefaults.newEvent(eId, exitCell.x, exitCell.y, t("Exit Portal"));
      
      const exitTile = (opts.theme === "cave" || opts.theme === "snow") ? T.stairs : T.path;
      m.layers.ground[exitCell.y * w + exitCell.x] = exitTile;
      
      e.pages[0] = {
        cond: { switchId: 0, varId: 0, varVal: 0, selfSw: "", questId: 0, questStatus: "active", objectiveQuestId: 0, objectiveIndex: 0, objectiveStatus: "completed" },
        charset: "", dir: 0,
        moveType: "fixed", trigger: "touch", priority: "below", through: true,
        commands: [
          { t: "se", name: "door" },
          { t: "transfer", mapId: 1, x: 12, y: 12, dir: 0 },
          { ...NEW_TEXT, name: "", text: t("Returned to the village!") }
        ],
      };
      m.events.push(e);
    }
    
    function addRandomChest(cx: any, cy: any) {
      const eId = RA.nextId(m.events);
      const evName = t("Chest{padStart}", { padStart: String(eId).padStart(3, "0") });
      const e = DataDefaults.newEvent(eId, cx, cy, evName);
      
      const roll = Math.random();
      const cmd = [];
      let lootName = "";
      if (roll < 0.3) {
        const amount = Math.floor(Math.random() * 101) + 50;
        cmd.push({ t: "gold", op: "add", val: amount });
        lootName = `\\gold[${amount}]`;
      } else if (roll < 0.7) {
        const quantity = Math.random() < 0.5 ? 1 : 2;
        cmd.push({ t: "item", kind: "item", id: 1, op: "add", val: quantity });
        lootName = "\\item[1]" + (quantity > 1 ? " ×" + quantity : "");
      } else if (roll < 0.85) {
        const itemId = Math.random() < 0.5 ? 2 : 3;
        cmd.push({ t: "item", kind: "item", id: itemId, op: "add", val: 1 });
        lootName = `\\item[${itemId}]`;
      } else {
        const isWeapon = Math.random() < 0.5;
        const itemId = Math.floor(Math.random() * 3) + 1;
        cmd.push({ t: "item", kind: isWeapon ? "weapon" : "armor", id: itemId, op: "add", val: 1 });
        lootName = (isWeapon ? "\\weapon[" + itemId + "]" : "\\armor[" + itemId + "]");
      }
      
      e.pages[0] = {
        cond: { switchId: 0, varId: 0, varVal: 0, selfSw: "", questId: 0, questStatus: "active", objectiveQuestId: 0, objectiveIndex: 0, objectiveStatus: "completed" },
        charset: "chest", dir: 0,
        moveType: "fixed", trigger: "action", priority: "same", through: false,
        commands: [
          { t: "se", name: "chest" },
          ...cmd,
          { ...NEW_TEXT, name: "", text: t("Found {lootName}!", { lootName }) },
          { t: "selfsw", key: "A", val: true },
        ],
      };
      e.pages.push({
        cond: { switchId: 0, varId: 0, varVal: 0, selfSw: "A", questId: 0, questStatus: "active", objectiveQuestId: 0, objectiveIndex: 0, objectiveStatus: "completed" },
        charset: "chest_open", dir: 0,
        moveType: "fixed", trigger: "action", priority: "same", through: false,
        commands: [
          { ...NEW_TEXT, name: "", text: t("The chest is empty.") }
        ],
      });
      m.events.push(e);
    }
    
    const numChests = Math.min(walkable.length, Math.floor(Math.random() * 3) + 1);
    for (let i = 0; i < numChests; i++) {
      const cIdx = Math.floor(Math.random() * walkable.length);
      const cCell = walkable[cIdx];
      walkable.splice(cIdx, 1);
      addRandomChest(cCell.x, cCell.y);
    }
    
    let decorProb = 0.12;
    if (opts.density === "sparse") decorProb = 0.05;
    if (opts.density === "dense") decorProb = 0.22;
    
    const dList = th.decor;
    const totalWeight = dList.reduce((sum: any, item: any) => sum + item.w, 0);
    function pickDecor() {
      let roll = Math.random() * totalWeight;
      for (const d of dList) {
        roll -= d.w;
        if (roll <= 0) return d.t;
      }
      return dList[0].t;
    }
    
    for (const cell of walkable) {
      if (Math.random() < decorProb) {
        decor[cell.y * w + cell.x] = pickDecor();
      }
    }
    
    if (opts.theme === "swamp") {
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x;
          if (ground[i] === th.water && !decor[i] && Math.random() < 0.15) {
            decor[i] = T.waterlily;
          }
        }
      }
    }
    
    return m;
  }

  export function openMapProps() {
    const m = curMap();
    // Unified undo (Stage F): the whole map object is the edit scope — OK
    // applies name/notes/hd2d/resize in one burst ending in touch(), so the
    // dialog's changes commit as a single "Map properties" undo entry.
    beginEdit({
      label: t("Map properties"),
      get: () => m,
      refresh() {
        if (S.curMapId !== m.id) S.curMapId = m.id;
        rebuildMapList(); renderMap();
      },
    });
    const tilesets = (S.proj.tilesets && S.proj.tilesets.length) ? S.proj.tilesets : [{ id: 1, name: "Default" }];
    const work = { name: m.name, width: m.width, height: m.height, music: m.music || "none", rate: m.encounters.rate, tilesetId: m.tilesetId || tilesets[0].id };
    const troopBox = h("div", { class: "minilist" });
    const encTroops = m.encounters.troops.slice();
    function redrawTroops() {
      troopBox.innerHTML = "";
      encTroops.forEach((tid: any, i: any) => {
        const tr = RA.byId(S.proj.troops, tid);
        troopBox.appendChild(h("div", { class: "minirow" },
          h("span", null, tr ? tr.name : t("(missing)")),
          h("button", { class: "mini", onclick() { encTroops.splice(i, 1); redrawTroops(); } }, "✕")));
      });
      const pick = { id: S.proj.troops.length ? S.proj.troops[0].id : 0 };
      const s = sel(pick, "id", dbOpts(S.proj.troops));
      troopBox.appendChild(h("div", { class: "minirow" }, s,
        h("button", { class: "mini", onclick() { if (pick.id) { encTroops.push(pick.id); redrawTroops(); } } }, t("+ add"))));
    }
    redrawTroops();
    // Ambience layers (Phase 6): looping background sounds mixed on the bgs bus.
    const amb: any[] = (m.ambience || []).map((l: any) => ({ key: l.key, vol: l.vol == null ? 1 : l.vol }));
    const ambBox = h("div", { class: "minilist" });
    function redrawAmbience() {
      ambBox.innerHTML = "";
      amb.forEach((l: any) => {
        ambBox.appendChild(h("div", { class: "minirow" },
          sel(l, "key", BGS_OPTS()),
          h("span", { class: "dim" }, t(" vol ")),
          nIn(l, "vol", 0, 1, 0.05),
          h("button", { class: "mini", onclick() { amb.splice(amb.indexOf(l), 1); redrawAmbience(); } }, "✕")));
      });
      ambBox.appendChild(h("div", { class: "minirow" },
        h("button", { class: "mini", onclick() {
          amb.push({ key: "builtin:rain", vol: 0.6 });
          redrawAmbience();
        } }, t("+ add sound"))));
    }
    redrawAmbience();
    // Region encounter pools (Phase 5): region id → troop list that replaces
    // the default pool while the player stands on that region.
    const byRegion: any = {};
    for (const [rid, list] of Object.entries(m.encounters.byRegion || {})) {
      if (Array.isArray(list) && list.length) byRegion[rid] = (list as any[]).slice();
    }
    const regionBox = h("div", { class: "minilist" });
    function redrawRegions() {
      regionBox.innerHTML = "";
      for (const rid of Object.keys(byRegion).sort((a, b) => Number(a) - Number(b))) {
        const names = byRegion[rid]
          .map((tid: any) => { const tr = RA.byId(S.proj.troops, tid); return tr ? tr.name : "(missing)"; })
          .join(", ");
        regionBox.appendChild(h("div", { class: "minirow" },
          h("span", null, t("Region {rid}: {names}", { rid, names })),
          h("button", { class: "mini", onclick() { delete byRegion[rid]; redrawRegions(); } }, "✕")));
      }
      const pick = { region: 1, id: S.proj.troops.length ? S.proj.troops[0].id : 0 };
      regionBox.appendChild(h("div", { class: "minirow" },
        h("span", null, t("Region")), nIn(pick, "region", 1, 63),
        sel(pick, "id", dbOpts(S.proj.troops)),
        h("button", { class: "mini", onclick() {
          if (!pick.id || !pick.region) return;
          (byRegion[pick.region] = byRegion[pick.region] || []).push(pick.id);
          redrawRegions();
        } }, t("+ add"))));
    }
    redrawRegions();
    // Night encounter pool (Phase 5): non-empty = replaces the default list
    // between 21:00 and 5:00 on the in-game clock.
    const nightTroops = ((m.encounters.byTime && m.encounters.byTime.night) || []).slice();
    const nightBox = h("div", { class: "minilist" });
    function redrawNight() {
      nightBox.innerHTML = "";
      nightTroops.forEach((tid: any, i: any) => {
        const tr = RA.byId(S.proj.troops, tid);
        nightBox.appendChild(h("div", { class: "minirow" },
          h("span", null, tr ? tr.name : t("(missing)")),
          h("button", { class: "mini", onclick() { nightTroops.splice(i, 1); redrawNight(); } }, "✕")));
      });
      const pick = { id: S.proj.troops.length ? S.proj.troops[0].id : 0 };
      nightBox.appendChild(h("div", { class: "minirow" }, sel(pick, "id", dbOpts(S.proj.troops)),
        h("button", { class: "mini", onclick() { if (pick.id) { nightTroops.push(pick.id); redrawNight(); } } }, t("+ add"))));
    }
    redrawNight();
    const miniW = { show: m.minimap !== false };
    const weatherW = { kind: (m.weather && m.weather.kind) || "", power: (m.weather && m.weather.power) || 5 };
    const rulesW = { noRunning: !!m.noRunning, noSaving: !!m.noSaving };
    // Map features (Project Compass M4·A): edge looping, parallax background,
    // per-map battle background. All optional — empty = classic behavior.
    const loopW = { h: !!(m.loop && m.loop.h), v: !!(m.loop && m.loop.v) };
    const px = m.parallax || {};
    const pxW = { key: px.key || "", loopX: !!px.loopX, loopY: !!px.loopY,
      sx: px.sx || 0, sy: px.sy || 0, lock: !!px.lock };
    const bb = m.battleback || {};
    const bbW = { back1: bb.back1 || "", back2: bb.back2 || "" };
    const hd = m.hd2d || {};
    const hdW = {
      enabled: !!hd.enabled,
      tilt: Math.min(89, Math.max(25, Number(hd.tilt) || 50)),
      bloom: !!hd.bloom, dof: !!hd.dof, fog: !!hd.fog,
      fogColor: (hd.fog && hd.fog.color) || "#101018",
      lights: !!hd.lights,
      ambient: hd.ambient == null ? 0.45 : Number(hd.ambient),
      shadows: !!hd.shadows,
      pointShadows: !!hd.pointShadows,
      water: !!hd.water,
      materials: !!hd.materials,
      cliffs: !!hd.cliffs,
      weather: typeof hd.weather === "string" ? hd.weather : "",
      dropShadows: !!hd.dropShadows,
      aces: !!hd.aces, fxaa: !!hd.fxaa, ssao: !!hd.ssao, vignette: !!hd.vignette,
      lut: typeof hd.lut === "string" ? hd.lut : "",
      dayNight: !!hd.dayNight,
      timeOfDay: hd.timeOfDay == null ? "" : String(hd.timeOfDay),
      edge: hd.edge || "",
    };
    const fogColorIn = h("input", { type: "color", value: hdW.fogColor,
      oninput(e: any) { hdW.fogColor = e.target.value; } });
    const notesIn = h("textarea", { class: "map-notes", rows: "3",
      placeholder: t("Author notes for this map (shown in the World View)…") });
    notesIn.value = m.notes || "";
    // Tabs (post-1.0 UX): the dialog reuses the Database sub-tab strip so it
    // shows one topic at a time. Inputs bind to the shared work objects and
    // the list boxes / notes / fog inputs are persistent nodes, so switching
    // tabs never loses unsaved edits; builders re-read current values.
    const content = subTabs("mapprops", [
      { label: t("General"), build: () => h("div", null,
        group("Map",
          row(field("Name", tIn(work, "name")),
            field("Width", nIn(work, "width", 5, 200)), field("Height", nIn(work, "height", 5, 200))),
          row(field("Tileset", sel(work, "tilesetId", dbOpts(tilesets))), field("Music", sel(work, "music", MUSIC_OPTS()))),
          row(field("Weather on arrival", sel(weatherW, "kind", [
            { v: "", l: t("Keep the weather there was") }, { v: "none", l: t("None (clear)") }, { v: "rain", l: t("Rain") },
            { v: "storm", l: t("Storm") }, { v: "snow", l: t("Snow") }, { v: "fog", l: t("Fog") },
          ])), field("Power (1-9)", nIn(weatherW, "power", 1, 9))),
          ticks(tick("Show on the minimap", chk(miniW, "show"), "Only when the game's minimap is on (Database ▸ System ▸ Map systems)."))),
        group("Rules on this map", ticks(
          tick("No running here", chk(rulesW, "noRunning"), "Everybody walks, even with the run button held or Dash set to Always."),
          tick("No saving here", chk(rulesW, "noSaving"), "Save is off in the menu. A Save Game event (a save point) still works."))),
        group("Background sounds", hint("Rain, birds, waves… they loop under the music."), ambBox),
        group("Map edges", ticks(
          tick("Loop left ↔ right", chk(loopW, "h"), "Walk off one side and appear on the other."),
          tick("Loop top ↕ bottom", chk(loopW, "v"), "The same for the top and bottom edges."))),
        group("Backdrop picture", hint("Shows through the empty parts of the map."),
          row(field("Picture", pictureSel(pxW, "key", "(none)")),
            field("Drift X", nIn(pxW, "sx", -32, 32)), field("Drift Y", nIn(pxW, "sy", -32, 32))),
          ticks(tick("Loop ↔", chk(pxW, "loopX"), "Repeat it sideways."),
            tick("Loop ↕", chk(pxW, "loopY"), "Repeat it up and down."),
            tick("Locked to map", chk(pxW, "lock"), "It moves with the ground."))),
        group("Battle background",
          row(field("Background", pictureSel(bbW, "back1", t("Automatic (matches the ground)"), { none: t("See-through (the map shows)"), battle: true })),
            field("Second layer on top (optional)", pictureSel(bbW, "back2", "(none)", { battle: true })))),
        group("Notes", notesIn),
      ) },
      { label: t("Encounters"), build: () => h("div", null,
        group("Random battles",
          field("Encounter rate (steps, 0 = off)", nIn(work, "rate", 0, 999)),
          h("div", { class: "fld full" }, h("span", null, t("Encounter troops")), troopBox)),
        group("Region encounter pools", hint("Number parts of the map with Rules ▸ Regions first. These troops replace the ones above while the player stands there."), regionBox),
        group("Night encounter pool", hint("From 21:00 to 5:00 on the game's clock. Leave empty to use the troops above."), nightBox),
      ) },
      { label: t("HD-2D"), build: () => h("div", null,
        group("3D view",
          ticks(tick("Enabled", chk(hdW, "enabled"), "Draw this map in 3D. Off gives the classic top-down look.")),
          row(field("Camera tilt (25–89°)", nIn(hdW, "tilt", 25, 89)), field("Ambient light (0–2)", nIn(hdW, "ambient", 0, 2, 0.05)),
            field("Past the edge of the map", sel(hdW, "edge", [
              { v: "", l: t("Show the sky (fog color)") }, { v: "black", l: t("Plain black") }, { v: "fill", l: t("Never show it") },
            ]))),
          hint("“Never show it” looks from far away and stops at the map's edges, like RPG Maker. Rooms smaller than the screen sit on black.")),
        group("Lights and shadows", ticks(
          tick("Point lights", chk(hdW, "lights"), "Lamps and torches light up what is around them."),
          tick("Point-light shadows", chk(hdW, "pointShadows"), "The 4 nearest lights cast shadows."),
          tick("Sun shadows", chk(hdW, "shadows"), "Cast by the land and the characters."),
          tick("Soft character drop shadows", chk(hdW, "dropShadows"), "A soft round shadow under everyone's feet."))),
        group("Surfaces", ticks(
          tick("Water surface", chk(hdW, "water"), "Waves, reflections and foam."),
          tick("Auto materials", chk(hdW, "materials"), "Raised detail, shine and night glow."),
          tick("Cliff auto-texturing", chk(hdW, "cliffs"), "Sculpted walls on the sides of high ground."))),
        hint("Paint elevation in Height mode (H). Point lights: drag gizmos in the HD-2D Viewport (F2), or place events named “light #rrggbb radius”. See changes live in the HD-2D Viewport."),
      ) },
      { label: t("Effects"), build: () => h("div", null,
        hint("Screen effects and atmosphere. These show in game when HD-2D is enabled (see the HD-2D tab)."),
        group("Camera", ticks(
          tick("Bloom", chk(hdW, "bloom"), "Bright things glow."),
          tick("Depth of field", chk(hdW, "dof"), "Near and far things blur a little."),
          tick("Vignette", chk(hdW, "vignette"), "Darker corners."),
          tick("Ambient occlusion (SSAO)", chk(hdW, "ssao"), "Soft shade in corners and under things."),
          tick("FXAA anti-aliasing", chk(hdW, "fxaa"), "Smooths jagged edges."),
          tick("ACES filmic tone mapping", chk(hdW, "aces"), "Film-like colors in bright scenes."))),
        group("Weather and color",
          ticks(tick("Distance fog", chk(hdW, "fog"), "Far things fade into the fog color.")),
          row(field("Fog color", fogColorIn), field("Weather particles", sel(hdW, "weather", [
          { v: "", l: t("None") }, { v: "rain", l: t("Rain") },
          { v: "snow", l: t("Snow") }, { v: "motes", l: t("Ambient motes") },
        ])),
          field("Color grade", sel(hdW, "lut", [
            { v: "", l: t("None") }, { v: "warm", l: t("Warm") }, { v: "cool", l: t("Cool") },
            { v: "night", l: t("Night") }, { v: "sepia", l: t("Sepia") }, { v: "noir", l: t("Noir") },
          ])))),
        group("Time of day",
          ticks(tick("Day/night cycle", chk(hdW, "dayNight"), "The sun follows the game's clock.")),
          field("Time of day on entry (hours 0–24, blank = keep current)", tIn(hdW, "timeOfDay"))),
      ) },
    ]);
    modal({
      title: "Map Properties",
      class: "roomy map-props",
      content,
      onClose: endEdit,
      buttons: [
        { label: "OK", primary: true, onClick(close: any) {
          m.name = work.name;
          m.tilesetId = work.tilesetId;
          m.music = work.music;
          { const layers = amb.filter((l: any) => l.key); if (layers.length) m.ambience = layers; else delete m.ambience; }
          m.encounters = { rate: work.rate, troops: encTroops };
          if (Object.keys(byRegion).length) m.encounters.byRegion = byRegion;
          if (nightTroops.length) m.encounters.byTime = { night: nightTroops };
          if (miniW.show) delete m.minimap; else m.minimap = false;
          if (weatherW.kind) m.weather = { kind: weatherW.kind, power: Number(weatherW.power) || 5 }; else delete m.weather;
          for (const rule of ["noRunning", "noSaving"] as const) if (rulesW[rule]) m[rule] = true; else delete m[rule];
          // Map features (M4·A) — absent fields keep the classic engine path.
          if (loopW.h || loopW.v) m.loop = { ...(loopW.h ? { h: true } : {}), ...(loopW.v ? { v: true } : {}) };
          else delete m.loop;
          { const pk = String(pxW.key || "").trim();
            if (pk) {
              m.parallax = { key: pk };
              if (pxW.loopX) m.parallax.loopX = true;
              if (pxW.loopY) m.parallax.loopY = true;
              if (Number(pxW.sx)) m.parallax.sx = Number(pxW.sx);
              if (Number(pxW.sy)) m.parallax.sy = Number(pxW.sy);
              if (pxW.lock) m.parallax.lock = true;
            } else delete m.parallax; }
          { const b1 = String(bbW.back1 || "").trim(), b2 = String(bbW.back2 || "").trim();
            if (b1 || b2) m.battleback = { ...(b1 ? { back1: b1 } : {}), ...(b2 ? { back2: b2 } : {}) };
            else delete m.battleback; }
          { const nv = String(notesIn.value || ""); if (nv) m.notes = nv; else delete m.notes; }
          // A tick keeps the strength that was set (by a mood, or in the Light tab).
          const keep = (was: any, on: boolean) => (on ? was || true : false);
          m.hd2d = {
            enabled: hdW.enabled, tilt: hdW.tilt,
            bloom: keep(hd.bloom, hdW.bloom), dof: keep(hd.dof, hdW.dof),
            fog: hdW.fog ? { ...(hd.fog && typeof hd.fog === "object" ? hd.fog : {}), color: hdW.fogColor } : false,
            lights: hdW.lights, ambient: hdW.ambient,
            shadows: keep(hd.shadows, hdW.shadows),
            pointShadows: keep(hd.pointShadows, hdW.pointShadows),
            water: keep(hd.water, hdW.water),
            materials: hdW.materials,
            cliffs: hdW.cliffs,
            weather: hdW.weather || "",
            dropShadows: hdW.dropShadows,
            aces: hdW.aces, fxaa: hdW.fxaa, ssao: keep(hd.ssao, hdW.ssao), vignette: keep(hd.vignette, hdW.vignette),
            ...(hd.sun ? { sun: hd.sun } : {}),
            ...(hdW.edge ? { edge: hdW.edge } : {}),
            lut: hdW.lut || "",
            dayNight: hdW.dayNight,
            timeOfDay: String(hdW.timeOfDay).trim() === ""
              ? null
              : Math.min(24, Math.max(0, Number(hdW.timeOfDay) || 0)),
          };
          if (work.width !== m.width || work.height !== m.height) resizeMap(m, work.width, work.height);
          close(); rebuildMapList(); renderMap(); touch();
          viewportDirty();
        } },
        { label: "Cancel" },
      ],
    });
  }
  export function resizeMap(m: any, w: any, h2: any) {
    w = Math.max(5, Math.min(200, w)); h2 = Math.max(5, Math.min(200, h2));
    const remap = (old: any, fill: any) => {
      const arr = new Array(w * h2).fill(fill);
      for (let y = 0; y < Math.min(m.height, h2); y++) {
        // A short or hand-edited source reads undefined past its end; keep the
        // fill instead, or the hole JSON round-trips to null in the history
        // snapshot and the saved project.
        for (let x = 0; x < Math.min(m.width, w); x++) {
          const cell = old ? old[y * m.width + x] : undefined;
          arr[y * w + x] = cell == null ? fill : cell;
        }
      }
      return arr;
    };
    for (const ln of LAYER_ORDER) m.layers[ln] = remap(m.layers[ln], ln === "ground" ? Assets.T.grass : 0);
    m.shadows = remap(shadowsOf(m), 0);
    m.passOv = remap(passOvOf(m), 0);
    m.heights = remap(heightsOf(m), 0);
    m.regions = remap(regionsOf(m), 0);
    // Advanced Map Editor tile layers own their OWN width×height array, and
    // every draw path indexes it with the map's CURRENT width. Resizing without
    // remapping them left the stride mismatched, so the layer's art rendered
    // sheared and never recovered (nothing normalizes layersAdv on load).
    // "core" entries reference m.layers, already remapped above; groups nest.
    const remapAdvLayers = (layers: any) => {
      for (const l of Array.isArray(layers) ? layers : []) {
        if (!l) continue;
        if (l.type === "group") remapAdvLayers(l.children);
        else if (l.type === "tile") l.data = remap(Array.isArray(l.data) ? l.data : [], 0);
      }
    };
    remapAdvLayers(m.layersAdv); // must run BEFORE m.width/m.height change
    m.width = w; m.height = h2;
    if (m.build) m.build = shiftBuild(m.build, 0, 0, w, h2); // 3D pieces left on the map
    m.events = m.events.filter((e: any) => e.x < w && e.y < h2);
  }
