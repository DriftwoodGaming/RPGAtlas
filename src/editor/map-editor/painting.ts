/* RPGAtlas — src/editor/map-editor/painting.ts
   Painting tools, layer resolution, event-mode canvas actions & handlers.
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 1):
   logic unchanged, closure vars routed through editor-state.ts; setMode and
   refreshToolbar are imported directly from workspace.ts (one-way edge —
   workspace does not import painting.ts).
   Copyright (C) 2026 RPGAtlas contributors - GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { Assets, DataDefaults, RA, TILE, editorState as S, curMap } from "../editor-state";
import { showPopupMenu } from "../modals";
import { touch } from "../persistence";
import { renderMap, renderMapCells, normRect } from "./map-render";
import { renderPalette } from "./palette";
import { pushUndo } from "./history";
import { stampPaste, cancelPaste, copySelection } from "./clipboard";
import { setStatus, flashStatus } from "./status";
import {
  quickTransfer, quickSign, quickChest,
  quickVillager, quickShopkeeper, quickInnkeeper, quickLockedDoor,
  quickDoor, quickSavePoint, quickHealingCrystal, quickMonster, quickBoss, quickMapEnemy, quickGift, quickQuestGiver,
} from "../event-editor/quick-events";
import { quickGate, quickSwitch } from "../event-editor/quick-switch";
import { openEventEditor } from "../event-editor/event-editor";
import { setMode, refreshToolbar } from "../workspace";
import { isAutotileId } from "../../shared/autotile-registry";
import { tileId, withFlags } from "../../shared/tile-flags";
import { entryArray, layerView } from "../../shared/layer-view";
import { advState } from "../advanced/adv-state";
import { studioOn } from "../studio/studio-state";
import { strokeCells, strokeQuads, cellBounds } from "../../shared/stroke";

  /** Atlas Studio's way in: in its 3D view a mouse position means whatever the
   *  camera sees there, and its Build and Light tabs take the mouse over. All
   *  unset in the classic editor. Handlers return true when they used the event. */
  export const stageHooks: {
    cell?: (e: any) => { x: number; y: number } | null | undefined;
    quad?: (e: any) => number;
    down?: (e: any) => boolean;
    move?: (e: any) => boolean;
    up?: () => boolean;
    dbl?: (e: any) => boolean;
    /** The 3D piece under the mouse, for the event menu to lead on to. */
    menu?: (e: any) => { name: string; open: () => void } | null;
  } = {};

  // ============================ painting ============================
  export function cellFromMouse(e: any) {
    const seen = stageHooks.cell && stageHooks.cell(e);
    if (seen !== undefined) return seen;
    const r = S.mapCanvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / (TILE * S.zoom));
    const y = Math.floor((e.clientY - r.top) / (TILE * S.zoom));
    const m = curMap();
    if (x < 0 || y < 0 || x >= m.width || y >= m.height) return null;
    return { x, y };
  }
  export function quadFromMouse(e: any) {
    if (stageHooks.cell && stageHooks.quad && stageHooks.cell(e) !== undefined) return stageHooks.quad(e);
    const r = S.mapCanvas.getBoundingClientRect();
    const fx = (e.clientX - r.left) / (TILE * S.zoom), fy = (e.clientY - r.top) / (TILE * S.zoom);
    const qx = (fx - Math.floor(fx)) >= 0.5 ? 1 : 0;
    const qy = (fy - Math.floor(fy)) >= 0.5 ? 1 : 0;
    return 1 << (qy * 2 + qx);
  }
  // ---- layer resolution ----
  /** The tiles of a layer: one of the four classic ones, or an added layer
   *  ("adv:7"). Null when it is gone, or locked in Atlas Studio. */
  function layerCells(m: any, ln: string, reading = false): number[] | null {
    if (!m.layersAdv) return m.layers[ln] || null;
    const e = layerView(m).find((x) => (x.role || "adv:" + x.id) === ln);
    if (e && e.locked && !reading && studioOn()) return null;
    return m.layers[ln] || (e ? entryArray(m, e) : null);
  }
  export function setCell(x: any, y: any, t: any, ln: any) {
    const m = curMap(), arr = layerCells(m, ln);
    if (arr) arr[y * m.width + x] = t;
  }
  export function getCell(x: any, y: any, ln: any) {
    const m = curMap(), arr = layerCells(m, ln, true);
    return arr ? arr[y * m.width + x] : 0;
  }
  /** What the pen writes: the chosen tile, turned the way the Studio brush is. */
  function brushTile(): number {
    const f = advState.brushFlags;
    if (!studioOn() || !S.selectedTile || isAutotileId(S.selectedTile) || !(f.h || f.v || f.r)) return S.selectedTile;
    return withFlags(S.selectedTile, f);
  }
  export function topLayerAt(x: any, y: any) {
    const m = curMap(), i = y * m.width + x;
    for (const ln of ["over", "decor2", "decor"]) if (m.layers[ln][i]) return ln;
    return "ground";
  }
  // Auto layer: terrain tiles go to ground; decorations stack onto decor, then decor 2.
  export function resolvePaintLayer(t: any, x: any, y: any) {
    if (S.layer !== "auto") return S.layer;
    // Autotile groups are whole-cell terrain → ground layer under Auto.
    if (isAutotileId(t)) return "ground";
    const def = Assets.tiles[t];
    if (!def || def.terrain) return "ground";
    const m = curMap(), i = y * m.width + x;
    if (!m.layers.decor[i] || m.layers.decor[i] === t) return "decor";
    return "decor2";
  }
  export function floodFill(x: any, y: any, t: any, ln: any) {
    const m = curMap();
    const arr = layerCells(m, ln);
    if (!arr) return;
    const target = arr[y * m.width + x];
    if (target === t) return;
    const stack: any[] = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop();
      if (cx < 0 || cy < 0 || cx >= m.width || cy >= m.height) continue;
      const i = cy * m.width + cx;
      if (arr[i] !== target) continue;
      arr[i] = t;
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  }
  // Iterate the current brush footprint (odd square centered on the cell),
  // clipped to the map. Brush size only affects the freehand pen/eraser.
  function forBrush(cell: any, fn: (x: number, y: number) => void) {
    const m = curMap(), r = Math.floor(Math.max(1, S.brushSize) / 2);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = cell.x + dx, y = cell.y + dy;
        if (x < 0 || y < 0 || x >= m.width || y >= m.height) continue;
        fn(x, y);
      }
    }
  }
  // Cells the current eraser stroke already cleared. With Layer on Auto the
  // eraser takes the TOP tile off a cell; without this, dragging back over a cell
  // (or just wobbling inside it) peeled off the next layer down each time, right
  // through to the ground.
  let erasedThisStroke = new Set<number>();
  function eraseCell(x: number, y: number) {
    const i = y * curMap().width + x;
    if (erasedThisStroke.has(i)) return;
    erasedThisStroke.add(i);
    setCell(x, y, 0, S.layer === "auto" ? topLayerAt(x, y) : S.layer);
  }
  /** How far around a painted cell the picture can change: the brush, plus one
   *  cell for terrain edges. */
  function brushReach(): number {
    return Math.floor(Math.max(1, S.brushSize) / 2) + 1;
  }
  export function paintAt(cell: any) {
    applyPaint(cell);
    touch(); renderMap();
  }
  function applyPaint(cell: any) {
    if (S.tool === "pen") {
      forBrush(cell, (x, y) => setCell(x, y, brushTile(), resolvePaintLayer(S.selectedTile, x, y)));
    } else if (S.tool === "erase") {
      forBrush(cell, eraseCell);
    } else if (S.tool === "fill") {
      const def = Assets.tiles[S.selectedTile];
      const ln = S.layer === "auto" ? (def && def.terrain ? "ground" : "decor") : S.layer;
      floodFill(cell.x, cell.y, brushTile(), ln);
    }
  }
  export function paintShadow(cell: any, bit: any, add: any) {
    applyShadow(cell, bit, add);
    touch(); renderMap();
  }
  function applyShadow(cell: any, bit: any, add: any) {
    const m = curMap(), i = cell.y * m.width + cell.x, sh = shadowsOf(m);
    sh[i] = add ? (sh[i] | bit) : (sh[i] & ~bit);
  }
  export function paintPass(cell: any, val: any) {
    const m = curMap();
    passOvOf(m)[cell.y * m.width + cell.x] = val;
    touch(); renderMap();
  }
  // HD-2D elevation layer (projects from before the heights layer existed may
  // lack the array until their next load runs the migration)
  export function heightsOf(m: any) {
    const n = m.width * m.height;
    if (!m.heights || m.heights.length !== n) m.heights = new Array(n).fill(0);
    return m.heights;
  }
  // Shadow-quadrant + passability planes: self-heal a missing/mis-sized array
  // exactly like heightsOf/regionsOf, so a plane write can never index undefined
  // even on a map some path left partial. Belt-and-suspenders to the load-time
  // RA.normalizeMapPlanes; keeps all four planes symmetric.
  export function shadowsOf(m: any) {
    const n = m.width * m.height;
    if (!m.shadows || m.shadows.length !== n) m.shadows = new Array(n).fill(0);
    return m.shadows;
  }
  export function passOvOf(m: any) {
    const n = m.width * m.height;
    if (!m.passOv || m.passOv.length !== n) m.passOv = new Array(n).fill(0);
    return m.passOv;
  }
  export function paintHeight(cell: any, val: any) {
    const m = curMap();
    heightsOf(m)[cell.y * m.width + cell.x] = val;
    touch(); renderMap();
  }
  export function floodFillHeight(x: any, y: any, val: any) {
    const m = curMap(), arr = heightsOf(m);
    const target = arr[y * m.width + x] || 0;
    if (target === val) return;
    const stack: any[] = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop();
      if (cx < 0 || cy < 0 || cx >= m.width || cy >= m.height) continue;
      const i = cy * m.width + cx;
      if ((arr[i] || 0) !== target) continue;
      arr[i] = val;
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  }
  // Region tag layer (Phase 5): 0 = none, 1–63; painted like heights.
  export function regionsOf(m: any) {
    const n = m.width * m.height;
    if (!m.regions || m.regions.length !== n) m.regions = new Array(n).fill(0);
    return m.regions;
  }
  export function paintRegion(cell: any, val: any) {
    const m = curMap();
    regionsOf(m)[cell.y * m.width + cell.x] = val;
    touch(); renderMap();
  }
  export function floodFillRegion(x: any, y: any, val: any) {
    const m = curMap(), arr = regionsOf(m);
    const target = arr[y * m.width + x] || 0;
    if (target === val) return;
    const stack: any[] = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop();
      if (cx < 0 || cy < 0 || cx >= m.width || cy >= m.height) continue;
      const i = cy * m.width + cx;
      if ((arr[i] || 0) !== target) continue;
      arr[i] = val;
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  }
  export function eventAt(x: any, y: any) { return curMap().events.find((e: any) => e.x === x && e.y === y) || null; }
  // Shared event-mode actions, reused by the canvas (double-click / right-click menu), keyboard, and
  // start-mode paths so they stay in lockstep. Undo is handled inside each as appropriate — callers
  // (e.g. the context menu) must not add their own pushUndo().
  export function newEventAt(cell: any) {
    const existing = eventAt(cell.x, cell.y);
    if (existing) {
      // Existing event → edit in place; commits on OK, unchanged behavior.
      S.selectedEvent = existing;
      renderMap(); refreshToolbar();
      openEventEditor(existing);
      return existing;
    }
    // Brand-new event: build it detached and only insert into the map when the editor is confirmed
    // (via the onCommitNew hook). Cancelling the first edit leaves nothing behind — same as the
    // quick-event builders. The editor edits a clone, so the detached object is untouched until OK.
    const ev = DataDefaults.newEvent(RA.nextId(curMap().events), cell.x, cell.y);
    openEventEditor(ev, () => {
      curMap().events.push(ev);
      S.selectedEvent = ev;
      refreshToolbar();
    });
    return ev;
  }
  export function setStartHere(cell: any) {
    S.proj.system.startMapId = S.curMapId;
    S.proj.system.startX = cell.x; S.proj.system.startY = cell.y;
    touch(); renderMap();
    flashStatus(tr("Start position set"));
  }
  export function deleteSelectedEvent() {
    if (!S.selectedEvent) return;
    pushUndo("Delete event");
    const m = curMap();
    m.events = m.events.filter((x: any) => x !== S.selectedEvent);
    S.selectedEvent = null;
    touch(); renderMap(); refreshToolbar();
  }

  // Right-click in Event mode: select what's under the cursor, then show a context-sensitive menu.
  export function openCanvasMenu(e: any) {
    const cell = cellFromMouse(e);
    if (!cell) return;
    S.selectedEvent = eventAt(cell.x, cell.y);
    renderMap(); refreshToolbar();
    const ev = S.selectedEvent;
    const piece = stageHooks.menu && stageHooks.menu(e);
    const more = piece ? ["separator", { label: piece.name + "…", onClick: piece.open }] : [];
    if (ev) {
      showPopupMenu(e.clientX, e.clientY, [
        { label: tr("Edit Event"), onClick: () => openEventEditor(ev) },
        { label: tr("Cut"), key: "Ctrl+X", onClick: () => copySelection(true) },
        { label: tr("Copy"), key: "Ctrl+C", onClick: () => copySelection(false) },
        { label: tr("Delete"), onClick: () => deleteSelectedEvent() },
        "separator",
        { label: tr("Set Start Position Here"), onClick: () => setStartHere(cell) },
        ...more,
      ]);
    } else {
      showPopupMenu(e.clientX, e.clientY, [
        { label: tr("New Event"), onClick: () => newEventAt(cell) },
        { label: tr("New Quick Event"), submenu: [
          { label: tr("Transfer"), onClick: () => quickTransfer(cell) },
          { label: tr("Sign"), onClick: () => quickSign(cell) },
          { label: tr("Chest"), onClick: () => quickChest(cell) },
          { label: tr("Villager"), onClick: () => quickVillager(cell) },
          { label: tr("Shopkeeper"), onClick: () => quickShopkeeper(cell) },
          { label: tr("Innkeeper"), onClick: () => quickInnkeeper(cell) },
          { label: tr("Locked Door"), onClick: () => quickLockedDoor(cell) },
          { label: tr("Door"), onClick: () => quickDoor(cell) },
          { label: tr("Gate"), onClick: () => quickGate(cell) },
          { label: tr("Switch"), onClick: () => quickSwitch(cell) },
          { label: tr("Save Point"), onClick: () => quickSavePoint(cell) },
          { label: tr("Healing Crystal"), onClick: () => quickHealingCrystal(cell) },
          { label: tr("Monster"), onClick: () => quickMonster(cell) },
          { label: tr("Boss"), onClick: () => quickBoss(cell) },
          { label: tr("Map Enemy (Action Combat)"), onClick: () => quickMapEnemy(cell) },
          { label: tr("Gift NPC"), onClick: () => quickGift(cell) },
          { label: tr("Quest Giver"), onClick: () => quickQuestGiver(cell) },
        ] },
        { label: tr("Paste Event"), key: "Ctrl+V", enabled: !!S.clipEvent,
          onClick: () => { S.pasteMode = "event"; stampPaste(cell); } },
        "separator",
        { label: tr("Set Start Position Here"), onClick: () => setStartHere(cell) },
        ...more,
      ]);
    }
  }
  export function onCanvasDown(e: any) {
    if (stageHooks.down && stageHooks.down(e)) return;
    const cell = cellFromMouse(e);
    if (!cell) return;
    // A stroke starts here: the next mouse move is joined up from this cell.
    S.hoverCell = cell;
    S.hoverQuad = S.tool === "shadow" && S.mode === "map" ? quadFromMouse(e) : 0;
    erasedThisStroke = new Set();
    if (S.pasteMode) {
      if (e.button === 0) stampPaste(cell);
      else if (e.button === 2) { S.suppressNextCtxMenu = true; cancelPaste(); }
      return;
    }
    if (e.button === 2) {
      if (S.mode === "map" && S.tool === "shadow") { // right button erases shadows
        S.painting = true; S.shadowSet = false;
        pushUndo("Shadow edit");
        paintShadow(cell, quadFromMouse(e), false);
        return;
      }
      if (S.mode === "height") { // eyedropper: pick up the elevation under the cursor
        S.heightVal = heightsOf(curMap())[cell.y * curMap().width + cell.x] || 0;
        setStatus();
        return;
      }
      if (S.mode === "region") { // eyedropper: pick up the region id
        S.regionVal = regionsOf(curMap())[cell.y * curMap().width + cell.x] || 0;
        setStatus();
        return;
      }
      if (S.mode === "map") { // eyedropper from the topmost visible tile
        const ln = S.layer === "auto" ? topLayerAt(cell.x, cell.y) : S.layer;
        // Mask Stage-E flags: the palette selection is always a clean id (the
        // Advanced brush carries transform flags separately).
        const t = tileId(getCell(cell.x, cell.y, ln) || getCell(cell.x, cell.y, "ground"));
        if (t > 0) { S.selectedTile = t; renderPalette(); setStatus(); }
      }
      return;
    }
    if (e.button !== 0) return;
    if (S.mode === "start") {
      setStartHere(cell);
      setMode("event");
      return;
    }
    if (S.mode === "pass") {
      pushUndo("Passability edit");
      const m = curMap();
      const cur = m.passOv[cell.y * m.width + cell.x] || 0;
      // auto → force block → force pass → ledge (jump over) → auto
      S.passVal = cur === 0 ? 2 : cur === 2 ? 1 : cur === 1 ? 3 : 0;
      S.painting = true;
      paintPass(cell, S.passVal);
      return;
    }
    if (S.mode === "height") {
      pushUndo("Height edit");
      S.painting = true;
      if (S.tool === "rect" || S.tool === "circle") { S.rectStart = cell; renderMap(); }
      else if (S.tool === "fill") { floodFillHeight(cell.x, cell.y, S.heightVal); touch(); renderMap(); }
      else paintHeight(cell, S.tool === "erase" ? 0 : S.heightVal);
      return;
    }
    if (S.mode === "region") {
      pushUndo("Region edit");
      S.painting = true;
      if (S.tool === "rect" || S.tool === "circle") { S.rectStart = cell; renderMap(); }
      else if (S.tool === "fill") { floodFillRegion(cell.x, cell.y, S.regionVal); touch(); renderMap(); }
      else paintRegion(cell, S.tool === "erase" ? 0 : S.regionVal);
      return;
    }
    if (S.mode === "event") {
      S.selectedEvent = eventAt(cell.x, cell.y);
      S.dragEvent = S.selectedEvent;
      S.dragPushed = false;
      renderMap(); refreshToolbar();
      return;
    }
    // map mode
    if (e.shiftKey) { // marquee selection
      S.selecting = true;
      S.selAnchor = cell;
      S.selection = normRect(cell, cell);
      renderMap(); refreshToolbar();
      return;
    }
    S.painting = true;
    pushUndo("Paint");
    if (S.tool === "rect" || S.tool === "circle") { S.rectStart = cell; renderMap(); }
    else if (S.tool === "shadow") { S.shadowSet = true; paintShadow(cell, quadFromMouse(e), true); }
    else paintAt(cell);
  }
  export function onCanvasMove(e: any) {
    if (stageHooks.move && stageHooks.move(e)) return;
    const cell = cellFromMouse(e);
    const q = cell && S.tool === "shadow" && S.mode === "map" ? quadFromMouse(e) : 0;
    const last = S.hoverCell, lastQuad = S.hoverQuad;
    const changed = !cell ? !!last : !last || cell.x !== last.x || cell.y !== last.y || q !== lastQuad;
    // Still on the same cell: nothing to paint or redraw.
    if (!changed) return;
    S.hoverCell = cell; S.hoverQuad = q;
    if (!cell) { renderMapCells(); return; }
    // Write every cell the mouse crossed since the last report, then repaint them.
    const stroke = (write: (c: any) => void, reach = 0) => {
      const cells = strokeCells(last, cell);
      cells.forEach(write);
      touch();
      renderMapCells(cellBounds(cells, reach));
    };
    const m = curMap();
    if (S.selecting) {
      S.selection = normRect(S.selAnchor, cell);
      renderMap();
    } else if (S.mode === "map" && S.painting && (S.tool === "pen" || S.tool === "erase")) {
      stroke(applyPaint, brushReach());
    } else if (S.mode === "map" && S.painting && S.tool === "shadow") {
      const quads = strokeQuads(last, lastQuad, cell, q);
      for (const c of quads) applyShadow(c, c.quad, S.shadowSet);
      touch();
      renderMapCells(cellBounds(quads));
    } else if (S.mode === "pass" && S.painting) {
      stroke((c) => { passOvOf(m)[c.y * m.width + c.x] = S.passVal; });
    } else if (S.mode === "height" && S.painting && S.tool !== "rect" && S.tool !== "circle" && S.tool !== "fill") {
      stroke((c) => { heightsOf(m)[c.y * m.width + c.x] = S.tool === "erase" ? 0 : S.heightVal; });
    } else if (S.mode === "region" && S.painting && S.tool !== "rect" && S.tool !== "circle" && S.tool !== "fill") {
      stroke((c) => { regionsOf(m)[c.y * m.width + c.x] = S.tool === "erase" ? 0 : S.regionVal; });
    } else if (S.mode === "event" && S.dragEvent && (S.dragEvent.x !== cell.x || S.dragEvent.y !== cell.y)) {
      if (!eventAt(cell.x, cell.y)) {
        if (!S.dragPushed) { S.dragPushed = true; pushUndo("Move event"); S.dragEvent = curMap().events.find((ev: any) => ev.id === S.dragEvent.id); S.selectedEvent = S.dragEvent; }
        S.dragEvent.x = cell.x; S.dragEvent.y = cell.y;
        touch();
      }
      renderMap();
    } else {
      renderMapCells();
    }
    setStatus();
  }
  export function onCanvasUp() {
    if (stageHooks.up && stageHooks.up()) return;
    // Bound to the window, so it hears every click in the whole editor; without a
    // map gesture in progress there is nothing to finish or redraw.
    if (!S.selecting && !S.painting && !S.dragEvent && !S.rectStart) return;
    if (S.selecting) {
      S.selecting = false; S.selAnchor = null;
      refreshToolbar(); renderMap();
    }
    if ((S.mode === "map" || S.mode === "height" || S.mode === "region") && S.painting && (S.tool === "rect" || S.tool === "circle") && S.rectStart && S.hoverCell) {
      const m = curMap();
      const r = normRect(S.rectStart, S.hoverCell);
      const cx = (r.x1 + r.x2 + 1) / 2, cy = (r.y1 + r.y2 + 1) / 2;
      const rx = (r.x2 - r.x1 + 1) / 2, ry = (r.y2 - r.y1 + 1) / 2;
      for (let y = r.y1; y <= r.y2; y++) {
        for (let x = r.x1; x <= r.x2; x++) {
          if (S.tool === "circle") {
            const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
            if (nx * nx + ny * ny > 1) continue;
          }
          if (S.mode === "height") heightsOf(m)[y * m.width + x] = S.heightVal;
          else if (S.mode === "region") regionsOf(m)[y * m.width + x] = S.regionVal;
          else setCell(x, y, brushTile(), resolvePaintLayer(S.selectedTile, x, y));
        }
      }
      touch();
    }
    S.painting = false; S.rectStart = null; S.dragEvent = null; S.dragPushed = false;
    renderMap();
  }
  export function onCanvasDbl(e: any) {
    if (stageHooks.dbl && stageHooks.dbl(e)) return;
    if (S.mode !== "event") return;
    const cell = cellFromMouse(e);
    if (!cell) return;
    newEventAt(cell);
  }
