/* RPGAtlas — src/shared/build-flat.ts
   3D map pieces drawn flat, from straight above.

   Used by the Studio's Flat view and by the game's plain 2D picture (the
   fallback when a device has no 3D graphics). Roofs and floors show their top,
   anything upright stands on its tile like ordinary tile art. Works on any 2D
   canvas; the tile painter is passed in.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { EAST, NORTH, SOUTH, WEST, isRampKind, isSolidKind, pieceBox } from "./blocks.js";
import { faceTile } from "./build-mesh.js";
import type { MapPiece } from "./schema";

type DrawTile = (g: any, id: number, dx: number, dy: number) => void;

/** Bottom-up drawing order: what is higher covers what is lower. */
export function flatOrder(pieces: MapPiece[]): MapPiece[] {
  const key = (p: MapPiece) => { const b = pieceBox(p); return b.z + (isSolidKind(p.kind) ? b.h : 0.01); };
  return pieces.slice().sort((a, b) => key(a) - key(b) || a.y + a.d - (b.y + b.d));
}
/** Upright pictures: drawn over the hero in the 2D game when they are tall. */
export function isUpright(p: MapPiece): boolean {
  return p.kind === "prop" || p.kind === "fence" || p.kind === "ladder";
}

export function drawPieceFlat(g: any, p: MapPiece, TILE: number, drawTile: DrawTile): void {
  const b = pieceBox(p);
  const X = b.x * TILE, Y = b.y * TILE, W = b.w * TILE, D = b.d * TILE;
  if (p.kind === "light") return;
  if (p.kind === "prop") {
    const id = faceTile(p, "s");
    const rows = Math.max(1, Math.round(b.h));
    g.save();
    if (p.stretch) {
      g.translate(X, Y + TILE - rows * TILE);
      g.scale(b.w, rows);
      drawTile(g, id, 0, 0);
    } else {
      for (let v = 0; v < rows; v++) for (let u = 0; u < b.w; u++) drawTile(g, id, X + u * TILE, Y - v * TILE);
    }
    g.restore();
    return;
  }
  if (p.kind === "fence" || p.kind === "ladder") {
    const id = faceTile(p, "s");
    const dir = p.dir ?? (p.kind === "fence" ? SOUTH : NORTH);
    for (let y = b.y; y < b.y + b.d; y++) {
      for (let x = b.x; x < b.x + b.w; x++) {
        if (p.kind === "ladder" || dir === SOUTH || dir === NORTH) {
          drawTile(g, id, x * TILE, y * TILE + (dir === NORTH ? -TILE / 2 : p.kind === "fence" ? TILE / 4 : 0));
          continue;
        }
        // A side-on fence is a thin strip along its edge.
        const w = TILE / 4;
        g.save();
        g.translate(x * TILE + (dir === EAST ? TILE - w : 0), y * TILE);
        g.scale(w / TILE, 1);
        drawTile(g, id, 0, 0);
        g.restore();
      }
    }
    return;
  }
  const id = faceTile(p, "t");
  for (let v = 0; v < b.d; v++) {
    for (let u = 0; u < b.w; u++) {
      drawTile(g, id, X + u * TILE, Y + v * TILE);
      const over = p.paint && Number(p.paint["t:" + u + "," + v]);
      if (over) drawTile(g, over, X + u * TILE, Y + v * TILE);
    }
  }
  g.save();
  g.beginPath(); g.rect(X, Y, W, D); g.clip();
  if (isRampKind(p.kind)) {
    // Light at the top end, dark at the bottom, with step lines for stairs.
    const dir = p.dir ?? NORTH;
    const up = dir === NORTH ? [0, Y, 0, Y + D] : dir === SOUTH ? [0, Y + D, 0, Y] : dir === WEST ? [X, 0, X + W, 0] : [X + W, 0, X, 0];
    const f = g.createLinearGradient(up[0], up[1], up[2], up[3]);
    f.addColorStop(0, "rgba(255,255,255,0.22)");
    f.addColorStop(1, "rgba(0,0,0,0.34)");
    g.fillStyle = f; g.fillRect(X, Y, W, D);
    if (p.kind === "stairs") {
      const alongY = dir === NORTH || dir === SOUTH, run = alongY ? D : W;
      g.fillStyle = "rgba(0,0,0,0.3)";
      for (let s = TILE / 4; s < run; s += TILE / 4) {
        if (alongY) g.fillRect(X, Y + s - 1, W, 2); else g.fillRect(X + s - 1, Y, 2, D);
      }
    }
  } else if (p.kind === "roof") {
    const alongY = p.dir === EAST || p.dir === WEST;
    g.fillStyle = "rgba(0,0,0,0.26)";
    if (alongY) g.fillRect(X + W / 2, Y, W / 2, D); else g.fillRect(X, Y, W, D / 2);
    g.fillStyle = "rgba(255,255,255,0.3)";
    if (alongY) g.fillRect(X + W / 2 - 2, Y, 3, D); else g.fillRect(X, Y + D / 2 - 2, W, 3);
  }
  g.restore();
  // A lit rim and a shaded lower lip lift it off the ground.
  g.fillStyle = "rgba(255,255,255,0.16)";
  g.fillRect(X, Y, W, 2); g.fillRect(X, Y, 2, D);
  g.fillStyle = "rgba(0,0,0,0.42)";
  g.fillRect(X + W - 2, Y, 2, D);
  const lip = Math.min(TILE / 3, 4 + b.h * 3);
  g.fillRect(X, Y + D - lip / 2, W, lip / 2);
}

export function drawPiecesFlat(g: any, pieces: MapPiece[], TILE: number, drawTile: DrawTile): void {
  for (const p of flatOrder(pieces)) drawPieceFlat(g, p, TILE, drawTile);
}

/** The topmost piece covering a map point, in tiles (flat view picking). */
export function pieceAtFlat(pieces: MapPiece[], px: number, py: number): MapPiece | null {
  const list = flatOrder(pieces);
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i], b = pieceBox(p);
    const tall = p.kind === "prop" ? Math.max(1, Math.round(b.h)) - 1 : 0;
    if (px >= b.x && px < b.x + b.w && py >= b.y - tall && py < b.y + b.d) return p;
  }
  return null;
}
