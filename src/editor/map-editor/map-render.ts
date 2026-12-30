/* RPGAtlas — src/editor/map-editor/map-render.ts
   Map canvas rendering, palette rendering, overlays, normRect.
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 1);
   Phase 8 Stage A split the body into renderMapView(g, map, view) — the
   shared render core both the classic Map panel and the Advanced Map Editor
   drive — with renderMap() left as the thin wrapper binding the shared
   editor state S. Behavior-frozen: same draw calls in the same order.
   Copyright (C) 2026 RPGAtlas contributors - GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, TILE, LAYER_ORDER, editorState as S, curMap } from "../editor-state";
import { drawLayerCell } from "../../shared/autotile-draw";
import { isAutotileId, anyAutotileAnimated, autotilePassable } from "../../shared/autotile-registry";
import { frameAt, mapHasAnimatedTerrain } from "../../shared/autotile-anim";
import { tileId } from "../../shared/tile-flags";
import { layerView, shadowIndex, entryArray, BLEND_COMPOSITE } from "../../shared/layer-view";
import { drawEntryTiles, type CellRect } from "../../shared/layer-composite";
import { buildGridOf, coverAt, hasBuild } from "../../shared/blocks";
import { drawPiecesFlat } from "../../shared/build-flat";
import { drawRanges, foeOfEvent } from "../foe-picture";
import { shownPose } from "../../shared/event-page";

  // ============================ map rendering ============================
  /** Everything renderMapView reads besides the map itself: the classic
   *  editor binds these to S (viewFromS); the Advanced panel binds its own
   *  advState. Fields mirror the S fields the monolith body read. */
  export interface MapView {
    zoom: number;
    mode: string;              // map | event | pass | start | height | region
    layer: string;             // auto | ground | decor | decor2 | over
    tool: string;
    selection: any;            // {x1,y1,x2,y2} | null
    hoverCell: any;
    hoverQuad: number;
    rectStart: any;
    painting: boolean;
    pasteMode: null | "tiles" | "event";
    clipTiles: any;
    selectedEvent: any;
    /** start-marker source (S.proj.system in the classic editor). */
    system: { startMapId: number; startX: number; startY: number };
    /** Advanced editor: id of the layer being edited (dims layers above it).
     *  Absent in the classic editor, which dims by the `layer` role instead. */
    activeLayerId?: number;
    /** Animated-terrain frame (Phase 8 Stage C). Absent/0 ⇒ the unanimated,
     *  byte-identical draw; the anim loop advances it when a map has animated
     *  terrain painted on it. */
    frame?: number;
    /** Advanced editor Objects mode (Phase 8 Stage D): when set, gameplay
     *  zones are drawn as a translucent overlay on top of the tile render,
     *  with the selected zone highlighted and the in-progress draft shown.
     *  Absent in every other view ⇒ no zone overlay drawn. */
    zoneOverlay?: {
      zones: import("../../shared/schema").MapZone[];
      selectedId: number | null;
      /** an in-progress shape being drawn (rect drag / poly points / point). */
      draft?: import("../../shared/schema").ZoneShape | null;
    };
    /** Advanced editor Automap drawer (Phase 8 Stage F): the evaluated diff a
     *  Preview would apply, drawn as a translucent overlay so the author sees
     *  the change before committing. Tile edits blit the resulting tile at
     *  reduced alpha with a green marker; region edits show a magenta badge.
     *  Absent in every other view ⇒ nothing drawn. */
    automapPreview?: {
      x: number; y: number;
      role?: string; layerId?: number; tile?: number; region?: number;
    }[];
    /** Atlas Studio's "eye" switches: "p12" / "e4" left out of the picture. */
    hides?: (key: string) => boolean;
  }
  function viewFromS(): MapView {
    return {
      zoom: S.zoom, mode: S.mode, layer: S.layer, tool: S.tool,
      selection: S.selection, hoverCell: S.hoverCell, hoverQuad: S.hoverQuad,
      rectStart: S.rectStart, painting: S.painting, pasteMode: S.pasteMode,
      clipTiles: S.clipTiles, selectedEvent: S.selectedEvent,
      system: S.proj.system, frame: mapAnimFrame(curMap()),
      zoneOverlay: studioDraw.zones && studioDraw.zones(),
      automapPreview: studioDraw.preview && studioDraw.preview(),
      hides: studioDraw.hides,
    };
  }
  function layerAlpha(v: MapView, li: any) {
    if (v.mode !== "map") return li === 3 ? 0.8 : 1;
    if (v.layer === "auto") return li === 3 ? 0.85 : 1;
    const a = LAYER_ORDER.indexOf(v.layer);
    return li > a ? 0.45 : 1;
  }
  // Composite a generalized (map.layersAdv) stack onto the 2D editor canvas,
  // honoring per-layer visibility / opacity / blend / tint and interleaving
  // shadows at their classic position (just under the first overhead layer).
  // The active layer is dimmed-above like the classic editor: the Advanced
  // editor passes v.activeLayerId; the Standard editor falls back to its
  // role-based v.layer selection so a layersAdv map still dims sensibly there.
  function drawAdvLayers(g: any, m: any, v: MapView, cells: CellRect | null) {
    const entries = layerView(m);
    const shIdx = shadowIndex(entries);
    let activeIdx = -1;
    if (v.activeLayerId != null) activeIdx = entries.findIndex((e) => e.id === v.activeLayerId);
    else if (v.layer && v.layer !== "auto") activeIdx = entries.findIndex((e) => e.role === v.layer);
    for (let li = 0; li < entries.length; li++) {
      if (li === shIdx) { g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; drawShadows(g, m, cells); }
      const e = entries[li];
      if (!e.visible) continue;
      const arr = entryArray(m, e);
      if (!arr) continue;
      let alpha = e.opacity;
      if (v.mode === "map") {
        if (activeIdx >= 0 && li > activeIdx) alpha *= 0.45;
        else if (activeIdx < 0 && e.slot === "above") alpha *= 0.85; // auto: overhead dimmed
      } else if (e.slot === "above") {
        alpha *= 0.8; // non-map overlays keep the overhead readable
      }
      g.globalAlpha = alpha;
      g.globalCompositeOperation = BLEND_COMPOSITE[e.blend];
      drawEntryTiles(g, arr, m, Assets.drawTile, TILE, e.tint, v.frame || 0, cells || undefined);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
    if (shIdx >= entries.length) drawShadows(g, m, cells);
  }
  /** `cells` clamped to the map; null means the whole map. */
  function visibleCells(m: any, cells: CellRect | null): CellRect {
    if (!cells) return { x1: 0, y1: 0, x2: m.width - 1, y2: m.height - 1 };
    return {
      x1: Math.max(0, cells.x1), y1: Math.max(0, cells.y1),
      x2: Math.min(m.width - 1, cells.x2), y2: Math.min(m.height - 1, cells.y2),
    };
  }
  function effectivePassOn(m: any, x: any, y: any) {
    const i = y * m.width + x;
    const ov = m.passOv[i];
    if (ov === 1) return true;
    if (ov === 2) return false;
    const grid = buildGridOf(m);
    const cover = grid ? coverAt(grid, x, y) : 0;
    if (cover) return cover === 1; // a 3D piece decides for the tile under it
    // Mask Stage-E transform-flag bits before the tile-def lookup so a flipped/
    // rotated floor keeps its base tile's passability (matches engine tilePassable).
    // Autotile terrain ids resolve from the project's group `pass` flag — they
    // sit above the Assets.tiles array so a plain lookup would always miss.
    const passOf = (id: number) => isAutotileId(id)
      ? autotilePassable(S.proj.autotiles as any, id)
      : (Assets.tiles[id] ? Assets.tiles[id].pass : false);
    for (const ln of ["decor2", "decor"]) {
      const t = tileId(m.layers[ln][i]);
      if (t) return passOf(t);
    }
    const t = tileId(m.layers.ground[i]);
    return !!t && passOf(t);
  }
  export function effectivePass(x: any, y: any) {
    return effectivePassOn(curMap(), x, y);
  }
  function drawShadows(g: any, m: any, cells: CellRect | null) {
    const H = TILE / 2;
    g.fillStyle = "rgba(10,10,26,0.35)";
    const { x1, y1, x2, y2 } = visibleCells(m, cells);
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        const mask = m.shadows[y * m.width + x];
        if (!mask) continue;
        if (mask & 1) g.fillRect(x * TILE, y * TILE, H, H);
        if (mask & 2) g.fillRect(x * TILE + H, y * TILE, H, H);
        if (mask & 4) g.fillRect(x * TILE, y * TILE + H, H, H);
        if (mask & 8) g.fillRect(x * TILE + H, y * TILE + H, H, H);
      }
    }
  }
  function drawPassOverlay(g: any, m: any, v: MapView, cells: CellRect | null) {
    g.lineWidth = 3.5 / Math.max(v.zoom, 0.4);
    const { x1, y1, x2, y2 } = visibleCells(m, cells);
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        const ov = m.passOv[y * m.width + x];
        const cx = x * TILE + TILE / 2, cy = y * TILE + TILE / 2, r = TILE * 0.24;
        if (ov) { // yellow corner badge marks an override
          g.fillStyle = "#ffd86a";
          g.beginPath(); g.moveTo(x * TILE, y * TILE); g.lineTo(x * TILE + 13, y * TILE); g.lineTo(x * TILE, y * TILE + 13); g.fill();
        }
        if (ov === 3) { // ledge: jumped over, never stood on
          g.strokeStyle = "#7ac8ff";
          g.beginPath();
          g.arc(cx, cy + r * 0.5, r, Math.PI, 0);
          g.stroke();
          g.beginPath();
          g.moveTo(cx + r, cy + r * 0.5); g.lineTo(cx + r * 0.55, cy + r * 0.15);
          g.moveTo(cx + r, cy + r * 0.5); g.lineTo(cx + r * 1.35, cy + r * 0.1);
          g.stroke();
        } else if (effectivePassOn(m, x, y)) {
          g.strokeStyle = ov ? "#ffd86a" : "rgba(140,235,160,0.9)";
          g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
        } else {
          g.strokeStyle = ov ? "#ffd86a" : "rgba(255,110,110,0.9)";
          g.beginPath();
          g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r);
          g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r);
          g.stroke();
        }
      }
    }
  }
  function drawHeightOverlay(g: any, m: any, cells: CellRect | null) {
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "bold 18px monospace";
    const { x1, y1, x2, y2 } = visibleCells(m, cells);
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        const hv = (m.heights && m.heights[y * m.width + x]) || 0;
        if (!hv) continue;
        g.fillStyle = "rgba(110,160,255," + Math.min(0.16 + hv * 0.09, 0.55) + ")";
        g.fillRect(x * TILE, y * TILE, TILE, TILE);
        g.fillStyle = "#eaf2ff";
        g.fillText(String(hv), x * TILE + TILE / 2, y * TILE + TILE / 2 + 1);
      }
    }
  }
  // Region overlay (Phase 5): each id gets a stable hue; a ledge-style badge
  // shows the passOv=3 ledges too since region planning often pairs with them.
  export function regionColor(id: any, alpha: any) {
    return "hsla(" + ((id * 47) % 360) + ", 75%, 55%, " + alpha + ")";
  }
  function drawRegionOverlay(g: any, m: any, cells: CellRect | null) {
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "bold 16px monospace";
    const { x1, y1, x2, y2 } = visibleCells(m, cells);
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        const rv = (m.regions && m.regions[y * m.width + x]) || 0;
        if (!rv) continue;
        g.fillStyle = regionColor(rv, 0.34);
        g.fillRect(x * TILE, y * TILE, TILE, TILE);
        g.fillStyle = "#f4f7ff";
        g.fillText(String(rv), x * TILE + TILE / 2, y * TILE + TILE / 2 + 1);
      }
    }
  }
  // Gameplay-zone overlay (Phase 8 Stage D). Each kind gets a stable hue so
  // authors can eyeball what a zone does; the selected zone is drawn brighter
  // with a handle at each vertex; the in-progress draft is dashed.
  const ZONE_COLORS: Record<string, string> = {
    encounter: "#ff6a8a", transfer: "#7ac8ff", sound: "#8affc8", weather: "#c9a2ff",
    spawn: "#ffd86a", collision: "#ff5555", nav: "#55dd88", custom: "#c0c0c0",
  };
  export function zoneColor(kind: string) { return ZONE_COLORS[kind] || "#c0c0c0"; }
  function shapePath(g: any, shape: any) {
    g.beginPath();
    if (shape.type === "rect") {
      g.rect(shape.x * TILE, shape.y * TILE, shape.w * TILE, shape.h * TILE);
    } else if (shape.type === "ellipse") {
      g.ellipse(shape.cx * TILE, shape.cy * TILE, shape.rx * TILE, shape.ry * TILE, 0, 0, 7);
    } else if (shape.type === "point") {
      g.rect(shape.x * TILE, shape.y * TILE, TILE, TILE);
    } else if (shape.type === "poly") {
      const pts = shape.pts || [];
      if (!pts.length) return;
      g.moveTo(pts[0].x * TILE, pts[0].y * TILE);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x * TILE, pts[i].y * TILE);
      g.closePath();
    }
  }
  function shapeVertices(shape: any): { x: number; y: number }[] {
    if (shape.type === "rect") return [{ x: shape.x, y: shape.y }, { x: shape.x + shape.w, y: shape.y }, { x: shape.x + shape.w, y: shape.y + shape.h }, { x: shape.x, y: shape.y + shape.h }];
    if (shape.type === "ellipse") return [{ x: shape.cx, y: shape.cy }];
    if (shape.type === "point") return [{ x: shape.x, y: shape.y }];
    if (shape.type === "poly") return shape.pts || [];
    return [];
  }
  function drawOneZone(g: any, z: any, v: MapView, selected: boolean) {
    const col = zoneColor(z.kind);
    g.fillStyle = col;
    g.globalAlpha = selected ? 0.30 : 0.16;
    shapePath(g, z.shape); g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = col;
    g.lineWidth = (selected ? 2.5 : 1.5) / v.zoom;
    if (!selected) g.setLineDash([6 / v.zoom, 4 / v.zoom]);
    shapePath(g, z.shape); g.stroke();
    g.setLineDash([]);
    // label (kind + name) at the shape's top-left-ish anchor
    const anchor = shapeVertices(z.shape)[0] || { x: 0, y: 0 };
    g.fillStyle = col;
    g.font = "600 12px monospace";
    g.textAlign = "left"; g.textBaseline = "top";
    const label = z.name ? z.kind + ": " + z.name : z.kind;
    g.fillText(label, anchor.x * TILE + 3, anchor.y * TILE + 2);
    if (selected) {
      // vertex handles for editing
      g.fillStyle = "#ffffff";
      g.strokeStyle = col; g.lineWidth = 1.5 / v.zoom;
      for (const pt of shapeVertices(z.shape)) {
        const hx = pt.x * TILE, hy = pt.y * TILE, r = 4 / v.zoom;
        g.beginPath(); g.rect(hx - r, hy - r, r * 2, r * 2); g.fill(); g.stroke();
      }
    }
  }
  function drawZonesOverlay(g: any, v: MapView) {
    const ov = v.zoneOverlay;
    if (!ov) return;
    for (const z of ov.zones) {
      if (!z.shape) continue;
      drawOneZone(g, z, v, z.id === ov.selectedId);
    }
    if (ov.draft) {
      g.strokeStyle = "#ffffff"; g.lineWidth = 2 / v.zoom;
      g.setLineDash([8 / v.zoom, 5 / v.zoom]);
      shapePath(g, ov.draft); g.stroke();
      g.setLineDash([]);
      if (ov.draft.type === "poly") {
        g.fillStyle = "#ffffff";
        for (const pt of (ov.draft.pts || [])) {
          g.beginPath(); g.arc(pt.x * TILE, pt.y * TILE, 3 / v.zoom, 0, 7); g.fill();
        }
      }
    }
  }
  function drawAutomapPreview(g: any, v: MapView) {
    const edits = v.automapPreview;
    if (!edits || !edits.length) return;
    for (const e of edits) {
      const px = e.x * TILE, py = e.y * TILE;
      if (e.region != null) {
        g.fillStyle = "rgba(210, 70, 220, 0.42)";
        g.fillRect(px, py, TILE, TILE);
        g.fillStyle = "#ffffff";
        g.textAlign = "center"; g.textBaseline = "middle";
        g.font = "bold 15px monospace";
        g.fillText(String(e.region), px + TILE / 2, py + TILE / 2 + 1);
        continue;
      }
      // Tile edit: blit the resulting tile at reduced alpha (plain tiles draw
      // exactly; an autotile id falls back to its base sheet cell — fine for a
      // preview), then a green wash + border to flag "will be added here".
      if (e.tile) {
        g.save();
        g.globalAlpha = 0.85;
        Assets.drawTile(g, tileId(e.tile), px, py);
        g.restore();
      }
      g.fillStyle = "rgba(90, 220, 120, 0.28)";
      g.fillRect(px, py, TILE, TILE);
      g.strokeStyle = "rgba(120, 255, 150, 0.95)";
      g.lineWidth = 1.5 / v.zoom;
      g.strokeRect(px + 0.75, py + 0.75, TILE - 1.5, TILE - 1.5);
    }
  }
  /** The shared render core (Phase 8 Stage A): draw `m` onto `g`'s canvas
   *  under view-state `v`. The canvas is resized to fit the map at v.zoom. */
  export function renderMapView(g: any, m: any, v: MapView) {
    if (!m) return;
    g.canvas.width = Math.max(1, Math.round(m.width * TILE * v.zoom));
    g.canvas.height = Math.max(1, Math.round(m.height * TILE * v.zoom));
    drawMapContents(g, m, v, null);
    LAST_DRAW.set(g.canvas, drawSignature(g, m, v));
  }

  // ---- partial redraw ----
  // Moving the mouse or dragging a brush changes a few tiles, not the map; on a
  // big map repainting all of it for every mouse move is what made the editor
  // lag. renderMapViewCells repaints only the given blocks (plus where the hover
  // box was and is). It clips to whole canvas pixels and draws the same things in
  // the same order as a full render, so the picture comes out the same (zoomed
  // out, give or take the browser's rounding of a stray pixel). If
  // anything else about the view differs from the last draw, it does a full one.
  interface DrawSignature { key: string; map: any; selectedEvent: any; hoverCell: any }
  const LAST_DRAW = new WeakMap<any, DrawSignature>();
  function drawSignature(g: any, m: any, v: MapView): DrawSignature {
    const s = v.selection;
    const sys = v.system;
    return {
      map: m, selectedEvent: v.selectedEvent, hoverCell: v.hoverCell,
      key: [
        g.canvas.width, g.canvas.height, m.width, m.height, v.zoom, v.mode, v.layer, v.tool,
        v.activeLayerId, v.frame || 0, v.pasteMode, !!v.rectStart, !!v.zoneOverlay, !!v.automapPreview,
        s ? [s.x1, s.y1, s.x2, s.y2].join() : "", sys.startMapId, sys.startX, sys.startY,
      ].join("|"),
    };
  }
  export function renderMapViewCells(g: any, m: any, v: MapView, dirty: CellRect[]) {
    if (!m) return;
    const last = LAST_DRAW.get(g.canvas);
    const now = drawSignature(g, m, v);
    if (
      !last || last.key !== now.key || last.map !== m || last.selectedEvent !== v.selectedEvent ||
      v.pasteMode || v.rectStart || v.zoneOverlay || v.automapPreview
    ) {
      renderMapView(g, m, v);
      return;
    }
    LAST_DRAW.set(g.canvas, now);
    // One cell wider: tiles draw their edges to match the cells beside them.
    const rects = dirty.map((r) => ({ x1: r.x1 - 1, y1: r.y1 - 1, x2: r.x2 + 1, y2: r.y2 + 1 }));
    for (const c of [last.hoverCell, v.hoverCell]) {
      if (c) rects.push({ x1: c.x, y1: c.y, x2: c.x, y2: c.y });
    }
    const per = TILE * v.zoom;
    for (const r of rects) {
      // A few pixels of margin: outlines are drawn centered on the cell edge.
      const px1 = Math.floor(r.x1 * per) - 4, py1 = Math.floor(r.y1 * per) - 4;
      const px2 = Math.ceil((r.x2 + 1) * per) + 4, py2 = Math.ceil((r.y2 + 1) * per) + 4;
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.beginPath();
      g.rect(px1, py1, px2 - px1, py2 - py1);
      g.clip();
      drawMapContents(g, m, v, { x1: r.x1 - 1, y1: r.y1 - 1, x2: r.x2 + 1, y2: r.y2 + 1 });
      g.restore();
    }
  }

  function drawMapContents(g: any, m: any, v: MapView, cells: CellRect | null) {
    g.setTransform(v.zoom, 0, 0, v.zoom, 0, 0);
    g.imageSmoothingEnabled = v.zoom >= 1;
    g.fillStyle = "#15151d";
    g.fillRect(0, 0, m.width * TILE, m.height * TILE);
    // tile layers (layers above the active one are dimmed while drawing).
    // Classic maps (no layersAdv) run the verbatim four-array loop — this is
    // the byte-identical path every existing golden protects. A map with a
    // generalized stack composites the flattened layer-view instead.
    if (!m.layersAdv) {
      for (let li = 0; li < LAYER_ORDER.length; li++) {
        const arr = m.layers[LAYER_ORDER[li]];
        g.globalAlpha = layerAlpha(v, li);
        const { x1, y1, x2, y2 } = visibleCells(m, cells);
        for (let y = y1; y <= y2; y++) {
          for (let x = x1; x <= x2; x++) {
            drawLayerCell(g, arr, m.width, m.height, x, y, x * TILE, y * TILE, TILE, Assets.drawTile, v.frame || 0);
          }
        }
        if (li === 2) { // shadows sit under the overhead layer, as in-game
          g.globalAlpha = 1;
          drawShadows(g, m, cells);
        }
      }
    } else {
      drawAdvLayers(g, m, v, cells);
    }
    scheduleAnimTick();
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    // 3D pieces, seen from straight above (Atlas Studio)
    if (hasBuild(m)) {
      const seen = v.hides ? m.build.pieces.filter((p: any) => !v.hides!("p" + p.id)) : m.build.pieces;
      // Faded while painting the ground, so what is underneath can be seen.
      g.globalAlpha = v.mode === "map" ? 0.72 : v.mode === "pass" || v.mode === "height" || v.mode === "region" ? 0.5 : 1;
      drawPiecesFlat(g, seen, TILE, Assets.drawTile);
      g.globalAlpha = 1;
    }
    // grid
    g.strokeStyle = "rgba(255,255,255,0.09)";
    g.lineWidth = 1 / v.zoom;
    g.beginPath();
    for (let x = 0; x <= m.width; x++) { g.moveTo(x * TILE, 0); g.lineTo(x * TILE, m.height * TILE); }
    for (let y = 0; y <= m.height; y++) { g.moveTo(0, y * TILE); g.lineTo(m.width * TILE, y * TILE); }
    g.stroke();
    if (v.mode === "pass") drawPassOverlay(g, m, v, cells);
    if (v.mode === "height") drawHeightOverlay(g, m, cells);
    if (v.mode === "region") drawRegionOverlay(g, m, cells);
    // Event pins stay visible while painting so placed events do not appear to
    // vanish when leaving Event mode. Passability/Height keep their overlays clean.
    if (v.mode !== "pass" && v.mode !== "height" && v.mode !== "region") {
      const interactiveEvents = v.mode === "event" || v.mode === "start";
      for (const ev of m.events) {
        if (v.hides && v.hides("e" + ev.id)) continue;
        g.fillStyle = interactiveEvents
          ? (ev === v.selectedEvent ? "rgba(120,200,255,0.35)" : "rgba(255,255,255,0.14)")
          : "rgba(120,200,255,0.10)";
        g.fillRect(ev.x * TILE + 2, ev.y * TILE + 2, TILE - 4, TILE - 4);
        g.strokeStyle = interactiveEvents
          ? (ev === v.selectedEvent ? "#7ac8ff" : "rgba(255,255,255,0.6)")
          : "rgba(122,200,255,0.45)";
        g.lineWidth = 2 / v.zoom;
        g.strokeRect(ev.x * TILE + 2, ev.y * TILE + 2, TILE - 4, TILE - 4);
        const pg = ev.pages[0];
        if (pg && pg.charset) {
          const ci = Assets.charsetIndex(pg.charset);
          if (ci >= 0) {
            if (!interactiveEvents) g.globalAlpha = 0.55;
            Assets.drawChar(g, ci, pg.dir || 0, shownPose(pg, Assets.charsets[ci]), ev.x * TILE, ev.y * TILE - 6);
            g.globalAlpha = 1;
          }
        }
        const enemy = interactiveEvents ? foeOfEvent(S.proj, ev) : null;
        if (enemy) {
          g.fillStyle = "#ff7a66";
          g.beginPath(); g.arc((ev.x + 0.86) * TILE, (ev.y + 0.14) * TILE, 5, 0, 7); g.fill();
        }
      }
      const chosen = interactiveEvents && m.events.includes(v.selectedEvent) ? foeOfEvent(S.proj, v.selectedEvent) : null;
      if (chosen) drawRanges(g, chosen.foe, v.selectedEvent.x + 0.5, v.selectedEvent.y + 0.5, (x, y) => [x * TILE, y * TILE], 1 / v.zoom);
    }
    // start marker
    if (v.system.startMapId === m.id) {
      g.fillStyle = "rgba(110,230,140,0.8)";
      g.fillRect(v.system.startX * TILE + 8, v.system.startY * TILE + 8, TILE - 16, TILE - 16);
      g.fillStyle = "#0c2c14";
      g.font = "bold 22px monospace";
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("S", v.system.startX * TILE + TILE / 2, v.system.startY * TILE + TILE / 2 + 1);
    }
    // selection marquee
    if (v.mode === "map" && v.selection) {
      const w = (v.selection.x2 - v.selection.x1 + 1) * TILE, h2 = (v.selection.y2 - v.selection.y1 + 1) * TILE;
      g.fillStyle = "rgba(255,216,106,0.12)";
      g.fillRect(v.selection.x1 * TILE, v.selection.y1 * TILE, w, h2);
      g.strokeStyle = "#ffd86a"; g.lineWidth = 2 / v.zoom;
      g.setLineDash([10, 6]);
      g.strokeRect(v.selection.x1 * TILE, v.selection.y1 * TILE, w, h2);
      g.setLineDash([]);
    }
    // paste preview
    if (v.pasteMode === "tiles" && v.clipTiles && v.hoverCell && v.mode === "map") {
      g.globalAlpha = 0.6;
      for (let dy = 0; dy < v.clipTiles.h; dy++) {
        for (let dx = 0; dx < v.clipTiles.w; dx++) {
          for (const ln of LAYER_ORDER) {
            drawLayerCell(g, v.clipTiles.layers[ln], v.clipTiles.w, v.clipTiles.h, dx, dy,
              (v.hoverCell.x + dx) * TILE, (v.hoverCell.y + dy) * TILE, TILE, Assets.drawTile);
          }
        }
      }
      g.globalAlpha = 1;
      g.strokeStyle = "#ffd86a"; g.lineWidth = 2 / v.zoom;
      g.strokeRect(v.hoverCell.x * TILE, v.hoverCell.y * TILE, v.clipTiles.w * TILE, v.clipTiles.h * TILE);
    }
    if (v.pasteMode === "event" && v.hoverCell && v.mode === "event") {
      g.strokeStyle = "#ffd86a"; g.lineWidth = 2 / v.zoom;
      g.strokeRect(v.hoverCell.x * TILE + 2, v.hoverCell.y * TILE + 2, TILE - 4, TILE - 4);
    }
    // hover / drag previews
    if (v.hoverCell && !v.pasteMode) {
      if ((v.tool === "rect" || v.tool === "circle") && v.rectStart && v.painting && (v.mode === "map" || v.mode === "height" || v.mode === "region")) {
        const r2 = normRect(v.rectStart, v.hoverCell);
        g.strokeStyle = "#ffd86a";
        g.lineWidth = 2 / v.zoom;
        if (v.tool === "rect") {
          g.strokeRect(r2.x1 * TILE, r2.y1 * TILE, (r2.x2 - r2.x1 + 1) * TILE, (r2.y2 - r2.y1 + 1) * TILE);
        } else {
          g.beginPath();
          g.ellipse((r2.x1 + r2.x2 + 1) / 2 * TILE, (r2.y1 + r2.y2 + 1) / 2 * TILE,
            (r2.x2 - r2.x1 + 1) / 2 * TILE, (r2.y2 - r2.y1 + 1) / 2 * TILE, 0, 0, 7);
          g.stroke();
        }
      } else if (v.tool === "shadow" && v.mode === "map" && v.hoverQuad) {
        const H = TILE / 2;
        const qx = (v.hoverQuad === 2 || v.hoverQuad === 8) ? 1 : 0;
        const qy = v.hoverQuad >= 4 ? 1 : 0;
        g.fillStyle = "rgba(255,216,106,0.35)";
        g.fillRect(v.hoverCell.x * TILE + qx * H, v.hoverCell.y * TILE + qy * H, H, H);
        g.strokeStyle = "#ffffff"; g.lineWidth = 2 / v.zoom;
        g.strokeRect(v.hoverCell.x * TILE + 1, v.hoverCell.y * TILE + 1, TILE - 2, TILE - 2);
      } else {
        g.strokeStyle = "#ffffff";
        g.lineWidth = 2 / v.zoom;
        g.strokeRect(v.hoverCell.x * TILE + 1, v.hoverCell.y * TILE + 1, TILE - 2, TILE - 2);
      }
    }
    // Objects mode (Phase 8 Stage D): gameplay zones over everything else.
    drawZonesOverlay(g, v);
    // Automap drawer (Phase 8 Stage F): the pending Preview diff, on top.
    drawAutomapPreview(g, v);
  }
  /** Atlas Studio's additions to the shared map picture. Unset in the classic
   *  editor. */
  export const studioDraw: {
    /** A brush stroke touched these tiles (the 3D view repaints just them). */
    painted?: (m: any, dirty: CellRect[]) => void;
    /** The 3D view covers the flat map: skip drawing what nobody sees. */
    covered?: () => boolean;
    zones?: () => MapView["zoneOverlay"];
    preview?: () => MapView["automapPreview"];
    hides?: (key: string) => boolean;
  } = {};
  export function renderMap() {
    const m = curMap();
    if (!m || (studioDraw.covered && studioDraw.covered())) return;
    renderMapView(S.mapCtx, m, viewFromS());
  }
  /** Repaint after an edit that touched only the tiles in `dirty` (none = the
   *  mouse just moved). Include the ring of neighbours around a painted tile:
   *  terrain edges reshape to match what is next to them. */
  export function renderMapCells(...dirty: CellRect[]) {
    const m = curMap();
    if (!m) return;
    if (studioDraw.painted) studioDraw.painted(m, dirty);
    if (studioDraw.covered && studioDraw.covered()) return;
    renderMapViewCells(S.mapCtx, m, viewFromS(), dirty);
  }

  // ---- animated terrain loop (Phase 8 Stage C) ----
  // The 2D editor renders on demand, so animated water needs its own gentle
  // clock: whenever a render draws a map AND any registered terrain animates, a
  // single rAF loop re-renders the map (and any hooked advanced canvas) as the
  // 4fps preview frame advances — but only while the OPEN map has some of that
  // terrain painted on it. No animated group ⇒ the loop never starts, so
  // classic maps do zero extra work and no golden is affected.
  const ADV_ANIM_HOOKS: Array<() => void> = [];
  export function registerAnimRedraw(fn: () => void) { ADV_ANIM_HOOKS.push(fn); }
  export function mapAnimFrame(m: any): number {
    return mapHasAnimatedTerrain(m) ? frameAt(performance.now(), 4, 60) : 0;
  }
  let animRaf = 0;
  let animLastFrame = -1;
  function scheduleAnimTick() {
    if (animRaf || !anyAutotileAnimated()) return;
    const spin = () => {
      if (!anyAutotileAnimated()) { animRaf = 0; return; }
      const f = frameAt(performance.now(), 4, 60);
      if (f !== animLastFrame) {
        animLastFrame = f;
        const m = curMap();
        if (mapHasAnimatedTerrain(m)) {
          if (S.mapCtx) renderMap();
          for (const hook of ADV_ANIM_HOOKS) hook();
        }
      }
      animRaf = requestAnimationFrame(spin);
    };
    animRaf = requestAnimationFrame(spin);
  }

  // ============================ palette ============================
  export function normRect(a: any, b: any) {
    return { x1: Math.min(a.x, b.x), y1: Math.min(a.y, b.y), x2: Math.max(a.x, b.x), y2: Math.max(a.y, b.y) };
  }
