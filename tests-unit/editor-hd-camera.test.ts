/* RPGAtlas — tests-unit/editor-hd-camera.test.ts
   The live-viewport camera math (src/shared/hd-camera.ts, Phase 3
   Stage C). The gizmo placement is only correct if forward projection and
   ground unprojection are exact inverses on the y=0 plane — that round-trip is
   what these tests pin, across tilt/zoom/pan. GPL-3.0-or-later. */

import { describe, expect, it } from "vitest";
import {
  makeCam, projectToScreen, pickTile, screenToPlane, clampTilt, clampZoom, keepInView,
} from "../src/shared/hd-camera";

const CASES = [
  { camX: 0, camY: 0, w: 480, h: 360, zoom: 1, tilt: 50 },
  { camX: 120, camY: -40, w: 640, h: 400, zoom: 1.8, tilt: 25 },
  { camX: -60, camY: 200, w: 512, h: 512, zoom: 0.5, tilt: 89 },
  { camX: 300, camY: 300, w: 300, h: 700, zoom: 2.5, tilt: 65 },
];

describe("makeCam basis", () => {
  it("is orthonormal (right/up/fwd unit length, mutually perpendicular)", () => {
    for (const c of CASES) {
      const cam = makeCam(c.camX, c.camY, c.w, c.h, c.zoom, c.tilt);
      const len = (v: number[]) => Math.hypot(v[0], v[1], v[2]);
      const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      expect(len(cam.right)).toBeCloseTo(1, 6);
      expect(len(cam.up)).toBeCloseTo(1, 6);
      expect(len(cam.fwd)).toBeCloseTo(1, 6);
      expect(dot(cam.right, cam.up)).toBeCloseTo(0, 6);
      expect(dot(cam.right, cam.fwd)).toBeCloseTo(0, 6);
      expect(dot(cam.up, cam.fwd)).toBeCloseTo(0, 6);
    }
  });
});

describe("project / unproject round-trip on the ground plane", () => {
  it("a ground point projects to a pixel that unprojects back to itself", () => {
    for (const c of CASES) {
      const cam = makeCam(c.camX, c.camY, c.w, c.h, c.zoom, c.tilt);
      // Sample world points around the look-at center (all on y=0).
      for (const dx of [-200, 0, 150]) {
        for (const dz of [-160, 0, 220]) {
          const world: [number, number, number] = [cam.tX + dx, 0, cam.tZ + dz];
          const p = projectToScreen(cam, world);
          expect(p.visible).toBe(true);
          const g = screenToPlane(cam, p.sx, p.sy, 0);
          expect(g).not.toBeNull();
          expect(g!.wx).toBeCloseTo(world[0], 3);
          expect(g!.wz).toBeCloseTo(world[2], 3);
        }
      }
    }
  });

  it("the viewport center pixel maps to the camera look-at center", () => {
    const cam = makeCam(100, 50, 480, 360, 1, 50);
    const g = screenToPlane(cam, 240, 180, 0);
    expect(g).not.toBeNull();
    expect(g!.wx).toBeCloseTo(cam.tX, 3);
    expect(g!.wz).toBeCloseTo(cam.tZ, 3);
  });
});

describe("clamps match the renderer's limits", () => {
  it("tilt clamps to 25..89 and zoom to 0.25..4", () => {
    expect(clampTilt(10)).toBe(25);
    expect(clampTilt(120)).toBe(89);
    expect(clampTilt(50)).toBe(50);
    expect(clampZoom(0.1)).toBe(0.25);
    expect(clampZoom(9)).toBe(4);
    expect(clampZoom(1.5)).toBe(1.5);
  });
});

describe("points behind the camera are not visible", () => {
  it("a point far above/behind the eye reports visible=false", () => {
    const cam = makeCam(0, 0, 480, 360, 1, 50);
    // A point well behind the camera along +fwd's opposite is not projectable.
    const behind: [number, number, number] = [
      cam.eye[0] - cam.fwd[0] * 500,
      cam.eye[1] - cam.fwd[1] * 500,
      cam.eye[2] - cam.fwd[2] * 500,
    ];
    expect(projectToScreen(cam, behind).visible).toBe(false);
  });
});

describe("pickTile (tap-to-move on tilted maps)", () => {
  const T = 48;
  it("finds the tile that is drawn under the finger, at any tilt and zoom", () => {
    for (const tilt of [25, 50, 80]) for (const zoom of [0.5, 1, 2]) {
      const cam = makeCam(300, 200, 816, 624, zoom, tilt);
      for (const [x, y] of [[8, 6], [14, 10], [18, 13]]) {
        const p = projectToScreen(cam, [(x + 0.5) * T, 0, (y + 0.5) * T]);
        expect(pickTile(cam, p.sx, p.sy, T, () => 0)).toEqual({ x, y });
      }
    }
  });
  it("picks a raised tile by its top and by its front face, not what is behind it", () => {
    const cam = makeCam(300, 200, 816, 624, 1, 50);
    const heightAt = (x: number, y: number) => (x === 14 && y === 10 ? 2 : 0);
    const top = projectToScreen(cam, [14.5 * T, 2 * T, 10.5 * T]);
    const face = projectToScreen(cam, [14.5 * T, 1.5 * T, 11 * T - 0.01]);
    expect(pickTile(cam, top.sx, top.sy, T, heightAt, 2)).toEqual({ x: 14, y: 10 });
    expect(pickTile(cam, face.sx, face.sy, T, heightAt, 2)).toEqual({ x: 14, y: 10 });
  });
});

describe("keepInView: the player never walks out of the picture", () => {
  const T = 48, W = 20 * T, H = 15 * T, w = 816, h = 624;
  const camFor = (x: number, y: number) => ({
    camX: Math.max(0, Math.min(x * T + 24 - w / 2, W - w)),
    camY: Math.max(0, Math.min(y * T + 24 - h / 2, H - h)),
  });
  const who = (x: number, y: number, ground = 0) => ({ x: x * T + 24, z: (y + 1) * T - 8, ground, tall: T, half: 24 });

  it("leaves the camera alone while the player is in sight", () => {
    for (const [x, y] of [[10, 7], [5, 4], [14, 9]]) {
      const c = camFor(x, y);
      expect(keepInView(c.camX, c.camY, w, h, 1, 50, who(x, y))).toEqual(c);
    }
  });
  it("shows the player whole on every tile of the map, at any tilt and zoom", () => {
    for (const tilt of [25, 50, 80]) for (const zoom of [1, 1.6]) for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) {
      const c = camFor(x, y), p = who(x, y, y === 3 ? 96 : 0);
      const k = keepInView(c.camX, c.camY, w, h, zoom, tilt, p);
      const cam = makeCam(k.camX, k.camY, w, h, zoom, tilt);
      for (const dx of [-24, 24]) for (const dy of [0, T]) {
        const at = projectToScreen(cam, [p.x + dx, p.ground + dy, p.z]);
        expect(at.sx).toBeGreaterThanOrEqual(0);
        expect(at.sx).toBeLessThanOrEqual(w);
        expect(at.sy).toBeGreaterThanOrEqual(-1);
        expect(at.sy).toBeLessThanOrEqual(h);
      }
    }
  });
});
