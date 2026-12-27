/* RPGAtlas — tests-unit/map-edge-view.test.ts
   Maps set to never show what is past their edges (hd2d.edge "fill"): the far
   lens, the zoom that fills the screen, and a camera that stops at the edges.
   GPL-3.0-or-later. */
import { describe, expect, it } from "vitest";
import {
  FAR_LENS, HD_FOV, fillZoom, makeCam, projectToScreen, screenToPlane, stayOnMap,
} from "../src/shared/hd-camera.js";

const T = 48;
/** The ground in the four corners of the picture. */
const corners = (camX: number, camY: number, w: number, h: number, zoom: number, tilt: number) => {
  const cam = makeCam(camX, camY, w, h, zoom, tilt, FAR_LENS);
  return [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => screenToPlane(cam, x, y)!);
};

describe("maps that fill the screen", () => {
  it("never show ground past the edges, wherever the hero stands, and keep the hero in sight", () => {
    for (const [w, h] of [[816, 624], [1280, 720]]) for (const tilt of [35, 50, 75]) for (const asked of [0.5, 1, 1.5]) {
      for (const [mw, mh] of [[20, 15], [40, 30]]) {
        const W = mw * T, H = mh * T, zoom = fillZoom(W, H, w, h, asked, tilt);
        if (Math.max(w / W, h / Math.sin((tilt * Math.PI) / 180) / H) > 1.48) continue; // a little room
        // The furthest any corner of the picture gets off the map, and how near the
        // hero's feet get to the edge of the picture, over every tile of the map.
        let off = -Infinity, room = Infinity;
        for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
          const c = stayOnMap(x * T + 24 - w / zoom / 2, y * T + 24 - h / zoom / 2, w, h, zoom, tilt, W, H);
          for (const at of corners(c.camX, c.camY, w, h, zoom, tilt)) off = Math.max(off, -at.wx, at.wx - W, -at.wz, at.wz - H);
          const feet = projectToScreen(makeCam(c.camX, c.camY, w, h, zoom, tilt, FAR_LENS), [x * T + 24, 0, (y + 1) * T - 8]);
          room = Math.min(room, feet.sx, w - feet.sx, feet.sy, h - feet.sy);
        }
        const what = JSON.stringify({ w, h, tilt, asked, mw });
        expect(off, what).toBeLessThan(0.1);
        expect(room, what).toBeGreaterThan(2);
      }
    }
  });
  it("keep the zoom the game asked for on big maps, and still go closer on small ones", () => {
    expect(fillZoom(60 * T, 60 * T, 816, 624, 1, 50)).toBe(1);
    expect(fillZoom(60 * T, 60 * T, 816, 624, 2, 50)).toBe(2);
    const small = fillZoom(20 * T, 15 * T, 816, 624, 1, 50);
    expect(small).toBeGreaterThan(1.1);
    expect(small).toBeLessThan(1.2);
    expect(fillZoom(20 * T, 15 * T, 816, 624, 1.5, 50)).toBeCloseTo(small * 1.5);
    expect(fillZoom(20 * T, 15 * T, 816, 624, 0.5, 50)).toBeCloseTo(small);
  });
  it("leave a little room its own size, in the middle of the picture", () => {
    const W = 10 * T, H = 8 * T;
    expect(fillZoom(W, H, 816, 624, 1, 50)).toBe(1);
    const c = stayOnMap(0, 0, 816, 624, 1, 50, W, H);
    const cam = makeCam(c.camX, c.camY, 816, 624, 1, 50, FAR_LENS);
    const mid = projectToScreen(cam, [W / 2, 0, H / 2]);
    expect(Math.abs(mid.sx - 408)).toBeLessThan(2);
    expect(Math.abs(mid.sy - 312)).toBeLessThan(2);
  });
  it("draw the ground through the far lens at the same size as through the normal one", () => {
    const size = (lens: number) => {
      const cam = makeCam(0, 0, 816, 624, 1, 50, lens);
      return projectToScreen(cam, [408 + 24, 0, 312]).sx - projectToScreen(cam, [408 - 24, 0, 312]).sx;
    };
    expect(size(HD_FOV)).toBeCloseTo(48);
    expect(size(FAR_LENS)).toBeCloseTo(48);
  });
});
