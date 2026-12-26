/* RPGAtlas — src/editor/export-exe.ts
   The one-click Windows game export, editor half. The desktop app copies itself
   and stores the game inside the copy (src-tauri/src/game_export.rs); this file
   gathers what goes in: the single-file game page, the game's icon in every size
   Windows asks for, and the window size.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { renderGameIcon } from "./export-web";

/** The sizes Explorer, the taskbar and the title bar pick from. */
export const ICON_SIZES = [16, 24, 32, 48, 64, 256];
const WINDOW_ICON_SIZE = 64;

export interface GamePackage {
  /** Where the finished .exe goes. */
  path: string;
  title: string;
  width: number;
  height: number;
  icons: { size: number; png: Uint8Array }[];
  /** Square RGBA pixels for the title bar and taskbar. */
  windowIcon: Uint8Array;
  html: string;
}

/** One message for the desktop side: a 4-byte length, that much JSON, then the
 *  icons, the window icon and the page. Raw bytes, because a game with music is
 *  often far too big to send as JSON. `parse_package` in Rust reads it back. */
export function packGame(game: GamePackage): Uint8Array {
  const encoder = new TextEncoder();
  const header = encoder.encode(JSON.stringify({
    path: game.path, title: game.title, width: game.width, height: game.height,
    icons: game.icons.map((i) => ({ size: i.size, bytes: i.png.length })),
    windowIconBytes: game.windowIcon.length,
  }));
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, header.length, true);
  const parts = [length, header, ...game.icons.map((i) => i.png), game.windowIcon, encoder.encode(game.html)];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

async function iconPixels(title: string, size: number): Promise<Uint8Array> {
  const picture = await createImageBitmap(await renderGameIcon(title, size));
  const canvas = new OffscreenCanvas(size, size);
  const g = canvas.getContext("2d")!;
  g.drawImage(picture, 0, 0);
  return new Uint8Array(g.getImageData(0, 0, size, size).data.buffer);
}

/** Everything `packGame` needs for this project. */
export async function gamePackageFor(project: any, html: string, path: string): Promise<GamePackage> {
  const title = project.system.title || "RPGAtlas Game";
  const icons = await Promise.all(ICON_SIZES.map(async (size) => ({
    size, png: new Uint8Array(await (await renderGameIcon(title, size)).arrayBuffer()),
  })));
  return {
    path, title, html, icons,
    // The same defaults the player uses (src/engine/boot.ts applyScreenSettings).
    width: Math.floor(Number(project.system.screenWidth) || 816),
    height: Math.floor(Number(project.system.screenHeight) || 624),
    windowIcon: await iconPixels(title, WINDOW_ICON_SIZE),
  };
}
