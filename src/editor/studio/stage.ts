/* RPGAtlas — src/editor/studio/stage.ts
   The Studio's big map: one place to see and edit it, in 3D or flat.

   Lives inside the Map panel over the classic flat canvas. In the 3D view it
   borrows the shared renderer canvas (hd-scene.ts) and turns mouse positions
   into map tiles, so every classic tool — pen, fill, events, walking rules —
   works there unchanged through the hooks in painting.ts. In the Flat view the
   classic canvas shows through and only the piece outlines are added.
   Camera: wheel zooms to the mouse; right-drag, middle-drag or Space+drag moves;
   Shift+right-drag tilts. Copyright (C) 2026 RPGAtlas contributors —
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { TILE, curMap, editorState as S, t } from "../editor-state";
import { $, h } from "../dom";
import { modalOpen } from "../modals";
import { touch } from "../persistence";
import {
  claimCanvas, GLRender, holdFullRebuild, mapHour, rendererReady, sceneActors, scenePaint, scenePieces, sceneStale, setPieceFilter, syncScene,
} from "../map-editor/hd-scene";
import { effectivePass, renderMap, studioDraw } from "../map-editor/map-render";
import { onCanvasDbl, onCanvasDown, onCanvasMove, openCanvasMenu, stageHooks } from "../map-editor/painting";
import { pushUndo } from "../map-editor/history";
import { setStatus } from "../map-editor/status";
import { zoomHooks, zoomStep } from "../workspace";
import { clampTilt, clampZoom, makeCam, screenToPlane, type ViewCam } from "../../shared/hd-camera";
import { characterBillboard } from "../../shared/billboard";
import { cellCorners } from "../../shared/build-edit";
import { cameraProjector, flatProjector, type Projector } from "./projector";
import { onStudio, rememberView, ST, studioChanged, studioOn } from "./studio-state";
import {
  buildDouble, buildDown, buildMove, buildRight, buildUp, cancelDrag, dragging, gripAt, startPaint, touchable, visiblePieces, type Pointer,
} from "./build-tool";
import { drawStage } from "./stage-draw";
import { pruneSelection } from "./pieces";
import { followLayer, nameOf, showInOutline } from "./outline";
import { menuHooks, openGroundMenu, openPieceMenu } from "./piece-menu";
import { advState } from "../advanced/adv-state";
import { placeStampAt } from "../advanced/adv-stamps";
import { cancelZoneDraft, zoneBusy, zoneDouble, zoneDown, zoneMove, zoneUp } from "../advanced/adv-zone-draw";

let box: HTMLElement;          // #stage, covers the Map panel
let view3d: HTMLElement;       // holds the renderer canvas
let over: HTMLCanvasElement;   // outlines and handles
let glOk: boolean | null = null;

/** The 3D picture is what the author sees and clicks right now. */
export function in3d(): boolean { return studioOn() && ST.view === "3d" && glOk !== false && !ST.no3d; }

// ============================ camera ============================
interface Look { cx: number; cy: number; zoom: number; tilt: number }
const looks = new Map<string, Look>(); // one per map, while the editor is open
const look: Look = { cx: 0, cy: 0, zoom: 1, tilt: 50 };
let lookKey = "";
const GAME_FAR = 624 / 2 / Math.tan(Math.PI / 8); // the game camera's distance

const size = () => ({ w: Math.max(1, view3d.clientWidth || box.clientWidth), h: Math.max(1, view3d.clientHeight || box.clientHeight) });
function camNow(): ViewCam {
  const { w, h: hh } = size();
  return makeCam(look.cx - w / look.zoom / 2, look.cy - hh / look.zoom / 2, w, hh, look.zoom, look.tilt);
}
function clampLook() {
  const m = curMap();
  look.zoom = clampZoom(look.zoom);
  look.tilt = clampTilt(look.tilt);
  look.cx = Math.max(0, Math.min(m.width * TILE, look.cx));
  look.cy = Math.max(0, Math.min(m.height * TILE, look.cy));
}
export function fitView(): boolean {
  if (!in3d()) return false;
  const m = curMap(), { w, h: hh } = size();
  const squash = Math.sin((look.tilt * Math.PI) / 180);
  look.zoom = Math.min(1.25, w / (m.width * TILE * 1.18), hh / (m.height * TILE * squash * 1.22));
  look.cx = (m.width * TILE) / 2;
  look.cy = (m.height * TILE) / 2;
  clampLook(); camMoved();
  return true;
}
let lookProj: any = null;
/** First look at a map: near enough to work, centred on what matters. */
function openLook(m: any) {
  if (lookProj !== S.proj) { looks.clear(); lookKey = ""; lookProj = S.proj; } // another game: its map 1 is a different map
  if (lookKey) looks.set(lookKey, { ...look });
  lookKey = String(m.id);
  const known = looks.get(lookKey);
  if (known) { Object.assign(look, known); clampLook(); return; }
  look.tilt = clampTilt(Number(m.hd2d && m.hd2d.tilt) || 50);
  fitView();
  if (look.zoom < 0.4) { // a big map: start close to the hero instead
    look.zoom = 0.55;
    const sys = S.proj.system;
    if (sys.startMapId === m.id) { look.cx = (sys.startX + 0.5) * TILE; look.cy = (sys.startY + 0.5) * TILE; }
    clampLook();
  }
}
function zoomAt(z: number, sx: number, sy: number) {
  const before = screenToPlane(camNow(), sx, sy);
  look.zoom = clampZoom(z);
  const after = screenToPlane(camNow(), sx, sy);
  if (before && after) { look.cx += before.wx - after.wx; look.cy += before.wz - after.wz; }
  clampLook(); camMoved();
}
export function panBy(dx: number, dy: number) {
  look.cx += dx / look.zoom; look.cy += dy / look.zoom;
  clampLook(); camMoved();
}
export function setTilt(deg: number) { look.tilt = clampTilt(deg); camMoved(); }
export function tiltNow(): number { return look.tilt; }
/** Centre the view on a tile (from the Outline). */
export function lookAtTile(x: number, y: number) {
  if (in3d()) { look.cx = (x + 0.5) * TILE; look.cy = (y + 0.5) * TILE; clampLook(); camMoved(); return; }
  const sc = $("mapscroll");
  sc.scrollLeft = (x + 0.5) * TILE * S.zoom - sc.clientWidth / 2;
  sc.scrollTop = (y + 0.5) * TILE * S.zoom - sc.clientHeight / 2;
}
function camMoved() { wake(); setStatus(); if (tiltIn) tiltIn.value = String(Math.round(look.tilt)); }

// ============================ pointer ============================
let mouse: { x: number; y: number } | null = null; // client position over the stage
function local(e: { clientX: number; clientY: number }): [number, number] {
  const r = box.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
}
function projector(): Projector {
  if (in3d()) return cameraProjector(camNow(), TILE, S.proj.system);
  const b = box.getBoundingClientRect(), c = S.mapCanvas.getBoundingClientRect();
  return flatProjector(TILE * S.zoom, c.left - b.left, c.top - b.top);
}
function pointer(e: any): Pointer {
  const [sx, sy] = local(e);
  return { sx, sy, shift: !!e.shiftKey, alt: !!e.altKey, P: projector() };
}
const onMap = (c: { x: number; y: number }) => {
  const m = curMap();
  return c.x >= 0 && c.y >= 0 && c.x < m.width && c.y < m.height ? c : null;
};
/** The event whose picture is under the mouse: it stands up from its tile. */
function eventUnder(p: Pointer): any {
  const m = curMap();
  const list = m.events.filter((ev: any) => ev.pages[0] && ev.pages[0].charset && !ST.hidden.has("e" + ev.id)).sort((a: any, b: any) => b.y - a.y);
  for (const ev of list) {
    if (!onMap(ev)) continue;
    const z = cellCorners(m, ev.x, ev.y)[2];
    const at = (dx: number, up: number) => p.P.picture(characterBillboard(S.proj.system, ev.pages[0]), ev.x + 0.5, ev.y + 0.9, z, dx, up);
    const foot = at(0, 0), head = at(0, 1.05), side = at(0.45, 0);
    if (!foot || !head || !side) continue;
    if (p.sy <= foot[1] && p.sy >= head[1] && Math.abs(p.sx - foot[0]) <= side[0] - foot[0]) return ev;
  }
  return null;
}
function cellAt(e: any): { x: number; y: number } | null | undefined {
  if (!in3d()) return undefined;
  const p = pointer(e), m = curMap();
  if (S.mode === "event" && !S.dragEvent && !S.pasteMode) {
    const ev = eventUnder(p);
    if (ev) return { x: ev.x, y: ev.y };
  }
  // Tiles and heights belong to the ground; events and rules to what you see.
  const ground = S.mode === "map" || S.mode === "height";
  const hit = ground ? p.P.ground(p.sx, p.sy, m) : p.P.pick(p.sx, p.sy, m, touchable());
  if (hit) return onMap({ x: hit.x, y: hit.y });
  // A drag that leaves the map keeps to its edge.
  if (!S.painting && !S.selecting) return null;
  const at = p.P.at(p.sx, p.sy, 0);
  return at && { x: Math.max(0, Math.min(m.width - 1, Math.floor(at.x))), y: Math.max(0, Math.min(m.height - 1, Math.floor(at.y))) };
}
/** The tile a click means, in either view. */
function cellFromPoint(p: Pointer): { x: number; y: number } | null {
  const hit = in3d() ? p.P.pick(p.sx, p.sy, curMap(), touchable()) : p.P.at(p.sx, p.sy, 0);
  return hit && onMap({ x: Math.floor(hit.x), y: Math.floor(hit.y) });
}
/** Zones lie on the ground; their corners sit between tiles. */
function zonePoint(p: Pointer): { x: number; y: number } | null {
  const hit = in3d() ? p.P.ground(p.sx, p.sy, curMap()) : null;
  if (hit) return { x: hit.point[0], y: hit.point[2] };
  const at = p.P.at(p.sx, p.sy, 0);
  if (!at) return null;
  // A drag past the edge stops at the edge.
  const m = curMap(), keep = zoneBusy();
  return { x: keep ? Math.max(0, Math.min(m.width, at.x)) : at.x, y: keep ? Math.max(0, Math.min(m.height, at.y)) : at.y };
}
const pieceMode = () => S.mode === "build" || S.mode === "light";

function installHooks() {
  stageHooks.cell = cellAt;
  stageHooks.quad = (e) => {
    const p = pointer(e), hit = p.P.ground(p.sx, p.sy, curMap());
    if (!hit) return 1;
    return 1 << ((hit.point[2] % 1 >= 0.5 ? 2 : 0) + (hit.point[0] % 1 >= 0.5 ? 1 : 0));
  };
  stageHooks.down = (e) => {
    if (!studioOn()) return false;
    wake();
    const p = pointer(e);
    if (pieceMode()) {
      if (e.button === 2) {
        const hit = buildRight(p);
        if (hit && hit.piece) openPieceMenu(e.clientX, e.clientY, hit.piece, { hit });
        else if (hit) openGroundMenu(e.clientX, e.clientY, hit);
      } else if (e.button === 0) buildDown(p);
      return true;
    }
    if (S.mode === "zone") { if (e.button === 0) { const at = zonePoint(p); if (at) zoneDown(at); } return true; }
    if (S.mode === "map" && advState.placingStamp && !S.pasteMode && !e.shiftKey) {
      const cell = e.button === 0 && cellFromPoint(p);
      if (e.button === 2) { advState.placingStamp = null; S.suppressNextCtxMenu = true; }
      else if (cell) { placeStampAt(curMap(), cell); renderMap(); }
      studioChanged();
      return true;
    }
    // A tree or a wall in the way of the tile picker: its own menu, with the
    // picker as the first line.
    if (S.mode === "map" && e.button === 2 && !e.shiftKey && !S.pasteMode && S.tool !== "shadow") {
      const hit = p.P.pick(p.sx, p.sy, curMap(), touchable());
      if (hit && hit.piece) { openPieceMenu(e.clientX, e.clientY, hit.piece, { hit }); return true; }
    }
    if (S.mode === "event" && ST.quick && e.button === 0) {
      const q = ST.quick, cell = cellFromPoint(p);
      ST.quick = null;
      studioChanged();
      if (cell) q.run(cell);
      return true;
    }
    // The pen paints whatever it touches first: a wall, or the ground.
    if (S.mode === "map" && in3d() && e.button === 0 && !e.shiftKey && !S.pasteMode && (S.tool === "pen" || S.tool === "erase")) {
      const hit = p.P.pick(p.sx, p.sy, curMap(), touchable());
      if (hit && hit.piece) { startPaint(hit, S.tool === "erase"); return true; }
    }
    return false;
  };
  stageHooks.move = (e) => {
    if (!studioOn()) return false;
    wake();
    const p = pointer(e);
    if (pieceMode() || dragging()) { buildMove(p); cursor(p); return true; }
    if (S.mode === "zone") {
      const at = zonePoint(p);
      if (at) zoneMove(at);
      const el = in3d() ? view3d : S.mapCanvas;
      el.style.cursor = advState.zoneTool === "select" ? "" : "crosshair";
      return true;
    }
    ST.hover = S.mode === "map" && in3d() && !S.painting && (S.tool === "pen" || S.tool === "erase") ? p.P.pick(p.sx, p.sy, curMap(), touchable()) : null;
    return false;
  };
  stageHooks.menu = (e) => {
    const p = studioOn() ? pointer(e) : null, hit = p && p.P.pick(p.sx, p.sy, curMap(), touchable());
    return hit && hit.piece ? { name: nameOf(hit.piece), open: () => openPieceMenu(e.clientX, e.clientY, hit.piece!, { hit }) } : null;
  };
  stageHooks.up = () => {
    if (studioOn() && zoneBusy()) { zoneUp(); wake(); return true; }
    if (!studioOn() || !dragging()) return false;
    buildUp();
    wake();
    return true;
  };
  stageHooks.dbl = (e) => {
    if (studioOn() && S.mode === "zone") { zoneDouble(); return true; }
    if (!studioOn() || !pieceMode()) return false;
    buildDouble(pointer(e));
    return true;
  };
  zoomHooks.now = () => (in3d() ? look.zoom : 0);
  zoomHooks.fit = fitView;
  zoomHooks.set = (z) => {
    if (!in3d()) return false;
    const { w, h: hh } = size();
    zoomAt(z, w / 2, hh / 2);
    return true;
  };
  zoomHooks.step = (d) => {
    if (!in3d()) return false;
    const { w, h: hh } = size();
    zoomAt(look.zoom * (d > 0 ? 1.25 : 0.8), w / 2, hh / 2);
    return true;
  };
  studioDraw.covered = () => { if (studioOn()) wake(); return in3d(); };
  studioDraw.painted = (m, rects) => { if (in3d()) { wake(); scenePaint(m, rects); } };
  studioDraw.zones = () => (studioOn() && S.mode === "zone"
    ? { zones: curMap().zones || [], selectedId: advState.selectedZoneId, draft: advState.zoneDraft } : undefined);
  studioDraw.preview = () => (studioOn() && advState.automapPreview) || undefined;
  studioDraw.hides = (key) => studioOn() && ST.hidden.has(key);
}
function cursor(p: Pointer) {
  const d = dragging();
  const g = !d && S.mode === "build" ? gripAt(p) : null;
  const want = d && d.kind === "move" ? "move" : g ? "pointer"
    : ST.tool === "place" || ST.tool === "paint" || ST.tool === "erase" ? "crosshair" : ST.hover && ST.hover.piece ? "pointer" : "";
  const el = in3d() ? view3d : S.mapCanvas;
  if (el.style.cursor !== want) el.style.cursor = want;
}

function bindPointer() {
  let space = false;
  let grab: { cam: ViewCam; at: { wx: number; wz: number }; cx: number; cy: number } | null = null;
  let tilt: { y: number; from: number } | null = null;
  let right: { x: number; y: number; e: MouseEvent } | null = null; // a right press that may still be a click
  let flat: { x: number; y: number; l: number; t: number } | null = null;

  window.addEventListener("keydown", (e) => {
    // Typing in a box or a dialog is not about the map: leave the 3D view alone.
    if (modalOpen() || typingIn(e.target)) return;
    if (e.code === "Space") space = true;
    wake();
  });
  window.addEventListener("keyup", (e) => { if (e.code === "Space") space = false; });
  window.addEventListener("blur", () => { space = false; });

  const startPan = (e: MouseEvent) => {
    const cam = camNow(), [sx, sy] = local(e), at = screenToPlane(cam, sx, sy);
    if (at) grab = { cam, at, cx: look.cx, cy: look.cy };
    view3d.style.cursor = "grabbing";
  };
  view3d.addEventListener("mousedown", (e: MouseEvent) => {
    letGo(); e.preventDefault(); wake();
    if (e.button === 1 || (e.button === 0 && space)) { startPan(e); return; }
    if (e.button === 2) {
      if (S.mode === "map" && S.tool === "shadow" && !e.shiftKey) { onCanvasDown(e); return; }
      right = { x: e.clientX, y: e.clientY, e };
      if (e.shiftKey) tilt = { y: e.clientY, from: look.tilt }; else startPan(e);
      return;
    }
    const cell = cellAt(e);
    onCanvasDown(e);
    // The first tile of a stroke; the rest arrive through studioDraw.painted.
    if (cell && S.painting && S.mode === "map") {
      const r = Math.floor(S.brushSize / 2) + 1;
      if (S.tool !== "fill") scenePaint(curMap(), [{ x1: cell.x - r, y1: cell.y - r, x2: cell.x + r, y2: cell.y + r }]);
    }
  });
  window.addEventListener("mousemove", (e: MouseEvent) => {
    if (!studioOn()) return;
    const inside = (e.target as HTMLElement).closest && (box.contains(e.target as Node) || $("mapscroll").contains(e.target as Node));
    mouse = inside ? { x: e.clientX, y: e.clientY } : null;
    if (tilt) { setTilt(tilt.from - (e.clientY - tilt.y) * 0.35); return; }
    if (grab) {
      const [sx, sy] = local(e), here = screenToPlane(grab.cam, sx, sy);
      if (here) { look.cx = grab.cx + grab.at.wx - here.wx; look.cy = grab.cy + grab.at.wz - here.wz; clampLook(); camMoved(); }
      return;
    }
    if (flat) {
      const sc = $("mapscroll");
      sc.scrollLeft = flat.l - (e.clientX - flat.x); sc.scrollTop = flat.t - (e.clientY - flat.y);
      return;
    }
    if (in3d() && (view3d.contains(e.target as Node) || dragging() || S.painting || S.dragEvent || S.selecting || zoneBusy())) onCanvasMove(e);
    else if (!in3d() && dragging() && e.target !== S.mapCanvas) onCanvasMove(e);
  });
  window.addEventListener("mouseup", (e: MouseEvent) => {
    const click = right && Math.hypot(e.clientX - right.x, e.clientY - right.y) < 5 ? right.e : null;
    const moved = grab || tilt || flat;
    grab = null; tilt = null; flat = null; right = null;
    if (moved) view3d.style.cursor = "";
    if (!click) return;
    if (S.mode === "event" && !S.pasteMode) openCanvasMenu(click);
    else onCanvasDown(click);
    S.suppressNextCtxMenu = false; // the 3D view never opens the browser's menu
  });
  view3d.addEventListener("dblclick", (e) => { if (!space) onCanvasDbl(e); });
  view3d.addEventListener("contextmenu", (e) => e.preventDefault());
  view3d.addEventListener("mouseleave", () => { if (!dragging() && !S.painting) leave(); });
  S.mapCanvas.addEventListener("mouseleave", () => { if (studioOn() && !dragging()) leave(); });
  view3d.addEventListener("wheel", (e: WheelEvent) => {
    e.preventDefault();
    const [sx, sy] = local(e);
    zoomAt(look.zoom * Math.pow(1.0015, -Math.max(-240, Math.min(240, e.deltaY))), sx, sy);
  }, { passive: false });

  const sc = $("mapscroll");
  sc.addEventListener("mousedown", (e: MouseEvent) => {
    if (!studioOn()) return;
    letGo();
    if (e.button !== 1 && !(e.button === 0 && space)) return;
    e.preventDefault(); e.stopPropagation();
    flat = { x: e.clientX, y: e.clientY, l: sc.scrollLeft, t: sc.scrollTop };
  }, true);
  sc.addEventListener("wheel", (e: WheelEvent) => {
    if (!studioOn() || e.ctrlKey) return; // Ctrl+wheel already zooms (boot.ts)
    e.preventDefault();
    const r = sc.getBoundingClientRect();
    zoomStep(e.deltaY < 0 ? 1 : -1, { x: e.clientX - r.left, y: e.clientY - r.top });
  }, { passive: false });
}
function typingIn(el: EventTarget | null): boolean {
  const a = el as HTMLElement | null;
  return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable);
}
/** Clicking the map finishes typing in a panel, so keys go to the map again. */
function letGo() {
  const a = document.activeElement as HTMLElement | null;
  if (a && a !== document.body && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(a.tagName)) a.blur();
}
function leave() {
  mouse = null; ST.hover = null; ST.ghost = null;
  if (S.hoverCell && in3d()) { S.hoverCell = null; setStatus(); }
  wake();
}

// ============================ drawing ============================
let lively = 0;
/** Something changed or the mouse is busy: draw at full speed for a moment. */
export function wake() { lively = performance.now() + 900; }
let shown = ""; // the map, view and size on screen now
let lastDraw = 0, lastGhost: any = null, lastHidden = "", lastFlat = "";

function frame() {
  requestAnimationFrame(frame);
  if (!studioOn() || !box.offsetParent || !box.clientWidth) return;
  const m = curMap();
  if (!m) return;
  const now = performance.now();
  // Behind a dialog the last picture stays up as it is; edits made there show
  // the moment it closes. This is what keeps typing smooth on big maps.
  const view = [m.id, ST.view, box.clientWidth, box.clientHeight].join();
  if (view === shown && modalOpen()) return;
  // Water, rain and lamps keep moving, but an untouched view needs no 60 fps,
  // and none at all while another window (the playtest, say) is in use.
  if (now > lively && (now - lastDraw < 80 || (view === shown && !document.hasFocus() && !sceneStale()))) return;
  lastDraw = now;
  if (String(m.id) !== lookKey || lookProj !== S.proj) { cancelDrag(); ST.sel.clear(); ST.lamp = -1; ST.hover = null; S.hoverCell = null; openLook(m); studioChanged(); }
  const hidden = [...ST.hidden].join();
  if (ST.ghost !== lastGhost || hidden !== lastHidden) {
    lastGhost = ST.ghost; lastHidden = hidden;
    scenePieces();
  }
  if (in3d()) { if (!draw3d(m, now)) return; }
  shown = view;
  const P = projector(), { w, h: hh } = { w: box.clientWidth, h: box.clientHeight };
  if (P.flat && !pieceMode()) { // the classic canvas shows its own marks
    if (lastFlat !== "off") { sizeOver(w, hh); lastFlat = "off"; }
    return;
  }
  lastFlat = "";
  const g = sizeOver(w, hh);
  if (mouse) { const [sx, sy] = local({ clientX: mouse.x, clientY: mouse.y }); drawStage(g, P, w, hh, { sx, sy }); }
  else drawStage(g, P, w, hh, null);
}
function sizeOver(w: number, hh: number): any {
  const r = window.devicePixelRatio || 1, W = Math.round(w * r), H = Math.round(hh * r);
  if (over.width !== W || over.height !== H) { over.width = W; over.height = H; }
  const g = over.getContext("2d")!;
  g.setTransform(r, 0, 0, r, 0, 0);
  g.clearRect(0, 0, w, hh);
  return g;
}
function draw3d(m: any, now: number): boolean {
  if (glOk !== true) return false;
  claimCanvas(view3d);
  const { w, h: hh } = size();
  holdFullRebuild(S.painting && S.mode === "map" && (S.tool === "pen" || S.tool === "erase" || S.tool === "shadow"));
  setFilter();
  syncScene(m);
  const hour = ST.hour ?? mapHour(m);
  const { sprites, lights } = sceneActors(m, hour);
  const hd = m.hd2d || {};
  const plain = ST.work && S.mode !== "light";
  // A map that plays flat has no light of its own yet: show it in full light.
  const ambient = !hd.enabled ? 1 : hd.ambient != null ? Number(hd.ambient) : 0.45;
  GLRender.renderFrame(w, hh, look.cx - w / look.zoom / 2, look.cy - hh / look.zoom / 2,
    sprites.filter((s: any) => !ST.hidden.has("e" + String(s.id).slice(10))), {
      lights, ambient: plain ? Math.max(1, ambient) : ambient, tilt: look.tilt, zoom: look.zoom,
      focus: { rx: look.cx / TILE, ry: look.cy / TILE },
      tilePassable: effectivePass,
      t: Math.floor(now / 16.7),
      timeOfDay: hour,
      look: plain ? "plain" : S.mode === "light" ? "" : "sharp",
      fogShift: hh / 2 / Math.tan(Math.PI / 8) / look.zoom - GAME_FAR,
    });
  return true;
}
let filterOn = false;
function setFilter() {
  if (filterOn) return;
  filterOn = true;
  setPieceFilter(() => (ST.ghost && ST.tool === "place" ? visiblePieces().concat(ST.ghost) : visiblePieces()));
}

// ============================ the switches on the map ============================
let tiltIn: HTMLInputElement | null = null;
let corner: HTMLElement, banner: HTMLElement;

export function setView(v: "3d" | "flat") {
  if (v === "3d" && ST.no3d) return;
  cancelDrag();
  rememberView(v);
  applyView();
  studioChanged();
}
function applyView() {
  const on = in3d();
  box.classList.toggle("flat", !on);
  $("mapscroll").classList.toggle("under-stage", on);
  if (!on) renderMap();
  wake(); setStatus();
}
function drawCorner() {
  corner.innerHTML = "";
  const seg = (v: "3d" | "flat", label: string, tip: string) => h("button", {
    class: "seg" + ((v === "3d") === in3d() ? " sel" : ""), title: t(tip), "aria-pressed": String((v === "3d") === in3d()),
    onclick: () => setView(v), ...(v === "3d" && ST.no3d ? { disabled: "" } : {}),
  }, t(label));
  corner.appendChild(h("div", { class: "stage-seg", role: "group", "aria-label": t("View") },
    seg("flat", t("Flat"), t("See the map from straight above")), seg("3d", "3D", ST.no3d ? t("This device cannot show 3D") : t("See the map in 3D"))));
  tiltIn = null;
  if (!in3d()) return;
  tiltIn = h("input", { type: "range", min: "25", max: "89", value: String(Math.round(look.tilt)), title: t("Tilt the view"), "aria-label": t("Tilt the view"),
    oninput(e: any) { look.tilt = clampTilt(Number(e.target.value)); wake(); } }) as HTMLInputElement;
  corner.appendChild(tiltIn);
  if (S.mode !== "light") corner.appendChild(h("button", { class: "stage-chip" + (ST.work ? " sel" : ""), title: t("Show dark or foggy maps bright and clear while you work"),
    onclick() { ST.work = !ST.work; wake(); studioChanged(); } }, "💡 " + t("Work light")));
}
function drawBanner() {
  const m = curMap();
  const flatGame = in3d() && m && !(m.hd2d && m.hd2d.enabled);
  banner.hidden = !flatGame;
  if (!flatGame) return;
  banner.innerHTML = "";
  banner.append(
    h("span", null, t("In the game, this map is still flat.")),
    h("button", { class: "primary", onclick() {
      pushUndo("Turn on 3D", true);
      if (m.hd2d) m.hd2d.enabled = true;
      else m.hd2d = { enabled: true, tilt: 50, ambient: 1, shadows: 0.4, lights: true };
      if (m.hd2d.ambient == null || m.hd2d.ambient === 0.45) m.hd2d.ambient = 1;
      touch(); studioChanged();
    } }, t("Play it in 3D")));
}

/** Build the stage once; it stays hidden while the classic editor is on. */
export function initStage(tools: HTMLElement) {
  view3d = h("div", { class: "stage-3d" });
  over = h("canvas", { class: "stage-over" }) as HTMLCanvasElement;
  corner = h("div", { class: "stage-corner" });
  banner = h("div", { class: "stage-banner", hidden: "" });
  box = h("div", { id: "stage", class: "flat" }, view3d, over, tools, corner, banner);
  $("panel-map").appendChild(box);
  claimCanvas(view3d);
  installHooks();
  Object.assign(menuHooks, { lookAt: lookAtTile, showInOutline, wake });
  bindPointer();
  let mode = S.mode;
  onStudio(() => {
    if (S.mode !== mode) {
      cancelDrag();
      if (S.mode !== "event") ST.quick = null;
      if (S.mode === "light" || !pieceMode()) { ST.armed = null; ST.tool = "select"; }
      if (S.mode === "light") { ST.sel.clear(); ST.lamp = -1; } // moods first
      if (S.mode !== "map") advState.placingStamp = null;
      cancelZoneDraft();
      advState.selectedZoneId = null;
      S.mapCanvas.style.cursor = view3d.style.cursor = "";
      mode = S.mode;
    }
    pruneSelection();
    followLayer();
  }, true);
  onStudio(() => {
    drawCorner(); drawBanner(); wake();
  });
  void rendererReady().then((ok) => {
    glOk = ok;
    ST.no3d = !ok;
    applyView();
    studioChanged();
  });
  frame();
}
/** The editor layout was switched. */
export function stageUiChanged() {
  cancelDrag();
  filterOn = false;
  setPieceFilter(null);
  holdFullRebuild(false);
  if (studioOn()) applyView();
  else { $("mapscroll").classList.remove("under-stage"); S.mapCanvas.style.cursor = ""; renderMap(); }
}
