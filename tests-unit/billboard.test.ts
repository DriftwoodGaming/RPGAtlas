/* RPGAtlas — tests-unit/billboard.test.ts
   How flat pictures are shown on 3D maps: which way applies to whom, and what
   each way does to the picture on the screen. GPL-3.0-or-later (see LICENSE). */

import { describe, expect, it } from "vitest";
import { BILLBOARDS, billboardMode, characterBillboard, playerBillboard, propBillboard, propFoot, seenFrom, seenPoint, seenQuads } from "../src/shared/billboard";
import { buildQuads } from "../src/shared/build-mesh";
import { pickQuads, screenRay } from "../src/shared/build-pick";
import { makeCam, projectToScreen, type Vec3 } from "../src/shared/hd-camera";
import type { Billboard, MapPiece } from "../src/shared/schema";

const cam = makeCam(0, 0, 816, 624, 1, 50);
const v = seenFrom(cam);
/** The corners of a 48 by 96 picture on the screen: feet left/right, head left/right. */
function box(way: Billboard, x: number, z: number) {
  const foot: Vec3 = [x, 0, z];
  const at = (dx: number, dy: number) => { const s = projectToScreen(cam, seenPoint(v, billboardMode(way), foot, dx, dy)); return [s.sx, s.sy]; };
  const [fl, fr, hl, hr, f, h] = [at(-24, 0), at(24, 0), at(-24, 96), at(24, 96), at(0, 0), at(0, 96)];
  return { fl, fr, hl, hr, f, h, wide: Math.hypot(fr[0] - fl[0], fr[1] - fl[1]), tall: Math.hypot(h[0] - f[0], h[1] - f[1]) };
}
const BACK: [number, number] = [408, 60], FRONT: [number, number] = [408, 600], CORNER: [number, number] = [60, 600];

describe("which way applies", () => {
  it("is standing in the world when nothing was ever chosen, or something unknown", () => {
    expect([characterBillboard({}), playerBillboard({}), propBillboard({})]).toEqual(["stand", "stand", "stand"]);
    expect(propBillboard({ billboard: { props: "wobble" as Billboard } })).toBe("stand");
  });
  it("lets a page, a prop and the player differ from the game", () => {
    const sys = { billboard: { characters: "screen", props: "same" } as const };
    expect(characterBillboard(sys)).toBe("screen");
    expect(characterBillboard(sys, { billboard: "stand" })).toBe("stand");
    expect(playerBillboard(sys)).toBe("screen");
    expect(playerBillboard({ billboard: { ...sys.billboard, player: "turn" } })).toBe("turn");
    expect(propBillboard(sys, { billboard: "turn" })).toBe("turn");
    expect(propBillboard(sys, {})).toBe("same");
  });
});

describe("what it looks like", () => {
  it("keeps the feet on the same spot in every way", () => {
    for (const at of [BACK, FRONT, CORNER]) {
      const here = projectToScreen(cam, [at[0], 0, at[1]]);
      for (const way of BILLBOARDS) {
        const b = box(way, ...at);
        expect(Math.hypot(b.f[0] - here.sx, b.f[1] - here.sy), way).toBeLessThan(0.01);
      }
    }
  });
  it("standing pictures are squashed near the camera, and turning does not cure it", () => {
    for (const way of ["stand", "turn"] as const) {
      const back = box(way, ...BACK), front = box(way, ...FRONT);
      expect(front.tall / front.wide).toBeLessThan((back.tall / back.wide) * 0.6);
    }
  });
  it("facing the screen keeps the shape, and nearer is bigger", () => {
    const back = box("screen", ...BACK), front = box("screen", ...FRONT), corner = box("screen", ...CORNER);
    for (const b of [back, front, corner]) {
      expect(b.tall / b.wide).toBeCloseTo(2, 3);
      expect(b.h[0]).toBeCloseTo(b.f[0], 3); // upright
    }
    expect(front.wide).toBeGreaterThan(back.wide * 1.2);
  });
  it("always looking the same keeps shape and size", () => {
    const [a, b, c] = [BACK, FRONT, CORNER].map((at) => box("same", ...at));
    for (const o of [b, c]) { expect(o.wide).toBeCloseTo(a.wide, 2); expect(o.tall).toBeCloseTo(a.tall, 2); }
    expect(a.tall / a.wide).toBeCloseTo(2, 3);
  });
  it("turning brings the picture square to the camera from above", () => {
    const foot: Vec3 = [60, 0, 600];
    const l = seenPoint(v, billboardMode("turn"), foot, -24, 0), r = seenPoint(v, billboardMode("turn"), foot, 24, 0);
    const across = [r[0] - l[0], r[2] - l[2]];
    expect(Math.hypot(...across)).toBeCloseTo(48, 3);
    expect(l[1]).toBeCloseTo(0, 6);
    // Square to the way to the camera, seen from above.
    const toCam = [cam.eye[0] - foot[0], cam.eye[2] - foot[2]];
    expect((across[0] * toCam[0] + across[1] * toCam[1]) / Math.hypot(...toCam)).toBeCloseTo(0, 3);
  });
});

describe("props", () => {
  const tree: MapPiece = { id: 1, kind: "prop", x: 3, y: 4, z: 0, w: 2, d: 1, h: 3, front: 5 } as MapPiece;
  it("moves all squares of one prop together and leaves blocks alone", () => {
    const block = { id: 2, kind: "block", x: 8, y: 4, z: 0, w: 1, d: 1, h: 1, top: 1, front: 2 } as MapPiece;
    const quads = buildQuads([tree, block]);
    const seen = seenQuads(quads, seenFrom(makeCam(0, 0, 816, 624, 1, 50), 48), (p) => billboardMode(p.id === 1 ? "screen" : "stand"));
    expect(seen.length).toBe(quads.length);
    quads.forEach((q, i) => {
      if (q.piece.id === 2) expect(seen[i].p).toEqual(q.p);
      else { expect(seen[i].p).not.toEqual(q.p); expect(seen[i].home).toEqual(q.p); expect(propFoot(q)).toEqual(propFoot(quads[0])); }
    });
  });
  it("is picked where it is seen, on the square that is seen there", () => {
    const lens = makeCam(0, 0, 816, 624, 1, 50), from = seenFrom(lens, 48), quads = buildQuads([tree]);
    for (const way of BILLBOARDS) {
      const seen = way === "stand" ? quads : seenQuads(quads, from, () => billboardMode(way));
      for (const [dx, dy, u, row] of [[-0.6, 2.5, 0, 2], [0.7, 1.4, 1, 1], [0.2, 0.3, 1, 0]]) {
        const s = projectToScreen(lens, seenPoint(seenFrom(lens), billboardMode(way), [4 * 48, 0, 5 * 48], dx * 48, dy * 48));
        const hit = pickQuads(seen, screenRay(lens, s.sx, s.sy, 48))!;
        expect([way, hit && hit.piece!.id, hit && hit.u, hit && hit.v]).toEqual([way, 1, u, row]);
      }
    }
  });
});
