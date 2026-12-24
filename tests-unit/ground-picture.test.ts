/* RPGAtlas — tests-unit/ground-picture.test.ts
   The live 3D view redraws only the tiles a brush stroke changed. Whatever the
   edits, the pictures must end up exactly as drawing the whole map would leave
   them. Here a "pixel" is the list of things drawn on it, so any difference in
   what was drawn, where, in which order or how see-through shows up. Real pixels
   are compared in tests-e2e/stroke-release.spec.mjs. GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGroundPicture } from "../src/editor/map-editor/ground-picture";
import { clearAutotiles, registerAutotile, tileIdOf } from "../src/shared/autotile-registry";
import { withFlags } from "../src/shared/tile-flags";

const TILE = 4, W = 17, H = 13, N = W * H;

// ---- a canvas that remembers what was drawn on every pixel ----
let serial = 0;
const names = new WeakMap<object, string>();
function fakeCanvas(): any {
  let w = 0, h = 0, px: string[] = [];
  const wipe = () => { px = new Array(w * h).fill(""); };
  let st: any = { globalAlpha: 1, globalCompositeOperation: "source-over", fillStyle: "", clip: null, m: [1, 0, 0, 1, 0, 0] };
  const stack: any[] = [];
  let path: number[] = [];
  const each = (x: number, y: number, rw: number, rh: number, put: (was: string, at: string) => string) => {
    const [a, b, c, d, e, f] = st.m;
    const xs = [x, x + rw].flatMap((X) => [y, y + rh].map((Y) => a * X + c * Y + e));
    const ys = [x, x + rw].flatMap((X) => [y, y + rh].map((Y) => b * X + d * Y + f));
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    for (let Y = Math.max(0, y0); Y < Math.min(h, Math.max(...ys)); Y++) {
      for (let X = Math.max(0, x0); X < Math.min(w, Math.max(...xs)); X++) {
        if (st.clip && !(X >= st.clip[0] && X < st.clip[0] + st.clip[2] && Y >= st.clip[1] && Y < st.clip[1] + st.clip[3])) continue;
        px[Y * w + X] = put(px[Y * w + X], (X - x0) + "," + (Y - y0));
      }
    }
  };
  const how = () => "@" + st.globalAlpha + st.globalCompositeOperation + st.m.slice(0, 4).join();
  const g: any = {
    save() { stack.push({ ...st, m: st.m.slice() }); }, restore() { st = stack.pop(); },
    beginPath() { path = []; }, rect(...r: number[]) { path = r; }, clip() { st.clip = path; },
    transform(a: number, b: number, c: number, d: number, e: number, f: number) { st.m = [a, b, c, d, e, f]; },
    clearRect(x: number, y: number, rw: number, rh: number) { each(x, y, rw, rh, () => ""); },
    fillRect(x: number, y: number, rw: number, rh: number) {
      each(x, y, rw, rh, (was) => (String(st.fillStyle)[0] === "#" ? st.fillStyle : was + "|" + st.fillStyle));
    },
    drawImage(img: any, ...a: number[]) {
      const [x, y, rw, rh] = a.length > 4 ? a.slice(4) : [a[0], a[1], img.width, img.height];
      if (!names.has(img)) names.set(img, img.name || "art" + ++serial);
      each(x, y, rw, rh, (was, at) => was + "|" + names.get(img) + ":" + at + how());
    },
  };
  for (const k of ["globalAlpha", "globalCompositeOperation", "fillStyle"]) {
    Object.defineProperty(g, k, { get: () => st[k], set: (v) => { st[k] = v; } });
  }
  return {
    get width() { return w; }, set width(v) { w = v; wipe(); },
    get height() { return h; }, set height(v) { h = v; wipe(); },
    getContext: () => g, pixels: () => px,
  };
}

// The built-in art looks at all eight neighbours; so does this stand-in.
const art = new Map<string, any>();
const tile = (name: string) => {
  if (!art.has(name)) art.set(name, { width: TILE, height: TILE, name });
  return art.get(name);
};
const drawTile: any = (g: any, id: number, dx: number, dy: number) => g.drawImage(tile("t" + id), dx, dy);
drawTile.cell = (g: any, id: number, _cx: number, _cy: number, dx: number, dy: number, at: any) => {
  const around = [];
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) around.push(at(x, y));
  g.drawImage(tile("t" + id + "(" + around.join() + ")"), dx, dy);
};

const real = (globalThis as any).document;
beforeAll(() => {
  (globalThis as any).document = { createElement: () => fakeCanvas() };
  const sheet = () => Object.assign(fakeCanvas(), { width: 8, height: 12 });
  registerAutotile(tileIdOf(1), sheet());
  registerAutotile(tileIdOf(2), sheet(), { variants: [sheet()], variantWeights: [2] });
  registerAutotile(tileIdOf(3), sheet(), { kind: "a1", anim: { frames: 3, fps: 4 } });
});
afterAll(() => { clearAutotiles(); (globalThis as any).document = real; });

// ---- maps and edits ----
function dice(seed: number) {
  return (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
}
const PAINTS = [0, 0, 1, 2, 3, tileIdOf(1), tileIdOf(2), tileIdOf(3), withFlags(2, { h: true }), withFlags(3, { r: true, v: true })];
type Dice = ReturnType<typeof dice>;
const tiles = (d: Dice) => Array.from({ length: N }, () => PAINTS[d(PAINTS.length)]);
function classic(d: Dice): any {
  return {
    width: W, height: H, shadows: Array.from({ length: N }, () => (d(4) ? 0 : d(16))),
    layers: { ground: tiles(d), decor: tiles(d), decor2: tiles(d), over: tiles(d) },
  };
}
function layered(d: Dice): any {
  const m = classic(d), core = (id: number, role: string, more = {}) => ({ id, name: role, type: "core", role, ...more });
  m.layersAdv = [
    core(1, "ground"), core(2, "decor", { opacity: 0.5 }),
    { id: 9, name: "group", type: "group", opacity: 0.5, children: [
      { id: 5, name: "mist", type: "tile", slot: "below", blend: "add", opacity: 0.5, data: tiles(d) },
      { id: 6, name: "sky", type: "tile", slot: "above", blend: "multiply", data: tiles(d) },
    ] },
    core(3, "decor2", { visible: false }), core(4, "over"),
    { id: 7, name: "off", type: "tile", slot: "above", visible: false, data: tiles(d) },
  ];
  return m;
}
const lists = (m: any): number[][] => [
  ...Object.values(m.layers) as number[][],
  ...(m.layersAdv ? [m.layersAdv[2].children[0].data, m.layersAdv[2].children[1].data, m.layersAdv[5].data] : []),
];
/** A short wobbly line of tiles on one layer, now and then some shadow. */
function stroke(m: any, d: Dice) {
  const all = lists(m), arr = all[d(all.length)], id = PAINTS[d(PAINTS.length)];
  let x = d(W), y = d(H);
  for (let i = 1 + d(5); i > 0; i--) {
    arr[y * W + x] = id;
    if (!d(4)) m.shadows[y * W + x] = d(16);
    x = Math.max(0, Math.min(W - 1, x + d(3) - 1)); y = Math.max(0, Math.min(H - 1, y + d(3) - 1));
  }
}
const picture = () => createGroundPicture(TILE, drawTile);
function expectLikeNew(pic: any, m: any, frame: number) {
  const fresh = picture();
  expect(fresh.update(m, frame, "art")).toBe(null);
  expect(pic.lower.pixels()).toEqual((fresh.lower as any).pixels());
  expect(pic.upper.pixels()).toEqual((fresh.upper as any).pixels());
}

describe("ground picture", () => {
  for (const [name, make] of [["plain layers", classic], ["added layers", layered]] as const) {
    it("patching strokes gives exactly the full picture: " + name, () => {
      const d = dice(7), m = make(d), pic = picture();
      expect(pic.update(m, 1, "art")).toBe(null);
      let patched = 0;
      for (let i = 0; i < 60; i++) {
        stroke(m, d);
        // Terrain moved on since the pictures were drawn: patches must still match them.
        const c = pic.update(m, 2, "art");
        if (c && c.lower.length + c.upper.length) patched++;
        if (!c) { pic.update(m, 1, "other"); pic.update(m, 1, "art"); } // started over: go back to frame 1
        expectLikeNew(pic, m, 1);
      }
      expect(patched).toBeGreaterThan(40);
    });
  }

  it("redraws the changed tile and its ring, on the picture it belongs to", () => {
    const m = classic(dice(3)), pic = picture();
    m.layers.ground.fill(1); m.layers.over.fill(1);
    pic.update(m, 0, "art");
    const { lower, upper } = pic;
    m.layers.ground[5 * W + 5] = 2; m.layers.over[0] = 2;
    const c = pic.update(m, 0, "art")!;
    expect(c.lower).toHaveLength(9);
    expect(c.upper).toEqual([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }]);
    m.shadows[7 * W + 7] ^= 1;
    expect(pic.update(m, 0, "art")).toEqual({ lower: [{ x: 7, y: 7 }], upper: [] });
    expect(pic.update(JSON.parse(JSON.stringify(m)), 0, "art")).toEqual({ lower: [], upper: [] }); // an undo swaps the map object
    expect([pic.lower, pic.upper]).toEqual([lower, upper]);
  });

  it("starts over when more than tiles changed", () => {
    const again = (change: (m: any) => void, art = "art") => {
      const m = layered(dice(5)), pic = picture();
      pic.update(m, 0, "art");
      change(m);
      return pic.update(m, 0, art) === null;
    };
    expect(again(() => {})).toBe(false);
    expect(again((m) => { m.layersAdv[0].name = "Floor"; m.layersAdv[0].locked = true; })).toBe(false);
    expect(again(() => {}, "newer art")).toBe(true);
    expect(again((m) => { m.width--; })).toBe(true);
    expect(again((m) => { m.layersAdv[1].opacity = 0.4; })).toBe(true);
    expect(again((m) => { m.layersAdv[2].visible = false; })).toBe(true);
    expect(again((m) => { m.layersAdv[5].visible = true; })).toBe(true);
    expect(again((m) => { m.layersAdv.splice(5, 1); m.layersAdv[2].children.reverse(); })).toBe(true);
    expect(again((m) => { delete m.layersAdv; })).toBe(true);
    expect(again((m) => { m.layersAdv[2].children[0].tint = "#ff0000"; })).toBe(true);
    expect(again((m) => { m.layers.ground = m.layers.ground.map((v: number) => (v === 1 ? 2 : 1)); })).toBe(true);
  });
});
