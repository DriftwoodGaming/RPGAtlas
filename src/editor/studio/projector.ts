/* RPGAtlas — src/editor/studio/projector.ts
   Map space to screen and back, for both of the Studio's views.

   Tools and outlines are written once against this: in the 3D view a point
   goes through the camera, in the Flat view height simply disappears. All map
   measures are in tiles, X east, Y south, Z up.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { projectToScreen, screenToPlane, type ViewCam } from "../../shared/hd-camera";
import { pickGround, pickQuads, screenRay, type PickHit } from "../../shared/build-pick";
import { pieceAtFlat } from "../../shared/build-flat";
import { buildQuads, type MeshQuad } from "../../shared/build-mesh";
import { pieceBox } from "../../shared/blocks";
import type { GameMap, MapPiece } from "../../shared/schema";

export interface Projector {
  flat: boolean;
  /** Screen pixel of a map point, or null when it is behind the camera. */
  to(x: number, y: number, z: number): [number, number] | null;
  /** The map point under a pixel at height z. */
  at(sx: number, sy: number, z: number): { x: number; y: number } | null;
  /** What is under a pixel: a piece or the ground. */
  pick(sx: number, sy: number, map: GameMap, pieces: MapPiece[]): PickHit | null;
  /** The ground alone, looking straight through pieces. */
  ground(sx: number, sy: number, map: GameMap): PickHit | null;
}

let quadsFor: MapPiece[] | null = null, quadsKey = "", quads: MeshQuad[] = [];
function quadsOf(pieces: MapPiece[], stamp: string): MeshQuad[] {
  if (quadsFor === pieces && quadsKey === stamp) return quads;
  quadsFor = pieces; quadsKey = stamp;
  quads = buildQuads(pieces);
  return quads;
}
let stamp = 0;
/** The pieces changed in place: forget the cached shapes. */
export function dropShapes() { stamp++; }

export function cameraProjector(cam: ViewCam, TILE: number): Projector {
  return {
    flat: false,
    to(x, y, z) {
      const p = projectToScreen(cam, [x * TILE, z * TILE, y * TILE]);
      return p.visible ? [p.sx, p.sy] : null;
    },
    at(sx, sy, z) {
      const g = screenToPlane(cam, sx, sy, z * TILE);
      return g && { x: g.wx / TILE, y: g.wz / TILE };
    },
    pick(sx, sy, map, pieces) {
      const ray = screenRay(cam, sx, sy, TILE);
      const g = pickGround(map, ray);
      const hit = pieces.length ? pickQuads(quadsOf(pieces, String(stamp)), ray) : null;
      return hit && (!g || hit.t < g.t) ? hit : g;
    },
    ground(sx, sy, map) { return pickGround(map, screenRay(cam, sx, sy, TILE)); },
  };
}

/** `ox`, `oy`: where the map's corner is on screen (it scrolls). */
export function flatProjector(scale: number, ox: number, oy: number): Projector {
  const groundAt = (sx: number, sy: number, map: GameMap): PickHit => {
    const px = (sx - ox) / scale, py = (sy - oy) / scale, x = Math.floor(px), y = Math.floor(py);
    const h = Number(map.heights && map.heights[y * map.width + x]) || 0;
    return { t: 0, x, y, point: [px, h, py], face: "t", u: 0, v: 0 };
  };
  return {
    flat: true,
    to: (x, y) => [x * scale + ox, y * scale + oy],
    at: (sx, sy) => ({ x: (sx - ox) / scale, y: (sy - oy) / scale }),
    pick(sx, sy, map, pieces) {
      const px = (sx - ox) / scale, py = (sy - oy) / scale;
      const p = pieceAtFlat(pieces, px, py);
      if (!p) return groundAt(sx, sy, map);
      const b = pieceBox(p);
      const u = Math.max(0, Math.min(b.w - 1, Math.floor(px - b.x))), v = Math.max(0, Math.min(b.d - 1, Math.floor(py - b.y)));
      return { t: 0, x: Math.floor(px), y: Math.floor(py), point: [px, b.z + b.h, py], piece: p, face: "t", u, v };
    },
    ground: groundAt,
  };
}
