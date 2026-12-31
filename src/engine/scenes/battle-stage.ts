/* RPGAtlas — src/engine/scenes/battle-stage.ts
   Where fighters stand in a battle and how they are put on the page. Every
   fighter gets a spot for its feet on the ground, which is the lower half of
   the screen, above the command strip. Heroes stand in a front and a back
   column that match their row. The maths is free of page access so
   tests-unit/battle-stage.test.ts can check it. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

/** A place to stand: `x` is percent across the screen, `depth` runs from 0 (far
 *  away, near the horizon) to 1 (closest to the player). */
export interface Spot { x: number; depth: number }

const FRONT_X = 68;
const BACK_X = 85;

/** One spot per hero, in party order. The front row stands nearer the enemies.
 *  Each column slants a little, so nobody hides the hero behind them. */
export function partySpots(rows: ("front" | "back")[]): Spot[] {
  const count = { front: 0, back: 0 };
  for (const r of rows) count[r]++;
  const seen = { front: 0, back: 0 };
  return rows.map((r) => {
    const n = count[r], i = seen[r]++;
    // One hero alone stands in the middle; a lone pair stands on the slant.
    const alone = count.front === 1 && count.back === 1 ? (r === "front" ? 0.25 : 0.75) : 0.5;
    const depth = n === 1 ? alone : i / (n - 1);
    const slant = n > 2 ? 12 : 7;
    return { x: (r === "front" ? FRONT_X : BACK_X) + (depth - 0.5) * slant, depth };
  });
}

/** One spot per enemy on the left side, in troop order. */
export function enemySpots(count: number): Spot[] {
  if (count <= 1) return count ? [{ x: 28, depth: 0.5 }] : [];
  if (count === 2) return [{ x: 36, depth: 0.1 }, { x: 19, depth: 0.85 }];
  // Zigzag columns that lean outward toward the player, so nobody is hidden.
  const columns = count > 4 ? [43, 27, 12] : [38, 19];
  const lean = count > 4 ? 6 : 12;
  return Array.from({ length: count }, (_, i) => {
    const depth = i / (count - 1);
    return { x: columns[i % columns.length] - (depth - 0.5) * lean, depth };
  });
}

/** Front view: enemies in one line across the middle, every other one closer. */
export function frontViewSpots(count: number): Spot[] {
  const step = Math.min(22, 84 / Math.max(1, count));
  return Array.from({ length: count }, (_, i) => ({
    x: 50 + (i - (count - 1) / 2) * step,
    depth: count > 1 && i % 2 ? 0.9 : 0.6,
  }));
}

/** The height of a fighter's feet, in stage pixels from the top. The built-in
 *  scenes turn to open ground just above the middle of the screen. */
export function groundLine(depth: number, screenH: number, stripTop: number): number {
  const near = stripTop - 22; // leaves room for the name under the feet
  const far = Math.min(near, Math.max(screenH * 0.52, near - screenH * 0.22));
  return Math.round(far + (near - far) * depth);
}

/** The painted part of a picture, in its own pixels. */
export interface Ink { left: number; top: number; right: number; bottom: number }

/** Finds the painted part of raw RGBA pixels, so blank space under a sprite
 *  doesn't lift it off the ground. Pixels fainter than `solid` (0 to 255) don't
 *  count. An empty picture counts as all painted. */
export function inkOf(data: ArrayLike<number>, w: number, h: number, solid = 40): Ink {
  let left = w, top = h, right = 0, bottom = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < solid) continue;
      if (x < left) left = x;
      if (x >= right) right = x + 1;
      if (y < top) top = y;
      bottom = y + 1;
    }
  }
  return right > left ? { left, top, right, bottom } : { left: 0, top: 0, right: w, bottom: h };
}

/** Where a standing figure's neck and waist are, for the breathing motion. Big
 *  heads take up half of a short figure and much less of a tall one. */
export function bodyLines(ink: Ink): { neck: number; waist: number } {
  const h = ink.bottom - ink.top;
  const tall = h / Math.max(1, ink.right - ink.left) > 2;
  return {
    neck: Math.round(ink.top + h * (tall ? 0.26 : 0.52)),
    waist: Math.round(ink.top + h * (tall ? 0.56 : 0.8)),
  };
}

// ---------- on the page ----------

function make(tag: string, cls: string): any {
  const node = document.createElement(tag);
  node.className = cls;
  return node;
}

function readInk(canvas: any, solid: number): Ink {
  try {
    const px = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    return inkOf(px, canvas.width, canvas.height, solid);
  } catch {
    return { left: 0, top: 0, right: canvas.width, bottom: canvas.height };
  }
}

function copyOf(source: any): any {
  const c = document.createElement("canvas");
  c.width = source.width;
  c.height = source.height;
  c.getContext("2d")!.drawImage(source, 0, 0);
  return c;
}

/** Puts a fighter's picture on its stand: a shadow on the ground and a body
 *  whose painted feet touch the bottom edge of `wrap`. Safe to call again with
 *  a new picture. A "person" is split up so only the chest breathes. A
 *  built-in "monster" has a faint shadow in its art, which is left off because
 *  it would leave the ground together with a hovering body. */
export function dressFighter(wrap: any, source: any, scale: number, kind: "person" | "monster" | "picture"): void {
  wrap.querySelector(":scope > .battler-shadow")?.remove();
  wrap.querySelector(":scope > .battler-body")?.remove();
  const ink = readInk(source, kind === "monster" ? 200 : 40);
  const w = source.width * scale;
  wrap.style.width = w + "px";
  wrap.style.height = ink.bottom * scale + "px";
  const shadow = make("div", "battler-shadow");
  const shadowW = (ink.right - ink.left) * scale * 0.9;
  shadow.style.width = shadowW + "px";
  shadow.style.left = ((ink.left + ink.right) / 2) * scale - shadowW / 2 + "px";
  const body = make("div", "battler-body");
  // The size of the painted figure, for whatever is placed around it (play.css).
  wrap.style.setProperty("--feet-x", ((ink.left + ink.right) / 2) * scale + "px");
  wrap.style.setProperty("--thick", (ink.right - ink.left) * scale + "px");
  wrap.style.setProperty("--tall", (ink.bottom - ink.top) * scale + "px");
  const part = (cls: string, from: number, to: number) => {
    const c = copyOf(source);
    c.className = cls;
    c.style.width = w + "px";
    c.style.height = source.height * scale + "px";
    if (from > 0 || to < source.height)
      c.style.clipPath = `inset(${from * scale}px 0 ${(source.height - to) * scale}px 0)`;
    body.appendChild(c);
    return c;
  };
  if (kind === "person") {
    const { neck, waist } = bodyLines(ink);
    // The parts overlap by a pixel so no gap opens between them.
    part("part-legs", waist - 1, source.height);
    const chest = part("part-chest", neck - 1, waist);
    chest.style.transformOrigin = `${((ink.left + ink.right) / 2) * scale}px ${waist * scale}px`;
    part("part-head", 0, neck);
    // The head rides on the chest: it rises exactly as far as the chest grows.
    body.style.setProperty("--rise", -(waist - neck) * scale * 0.05 + "px");
  } else {
    const c = part("part-whole", 0, kind === "monster" ? ink.bottom : source.height);
    c.style.transformOrigin = `50% ${ink.bottom * scale}px`;
  }
  wrap.prepend(shadow, body);
}

/** Shows a dressed fighter in another picture of the same size, for example a
 *  battle pose. The size, the shadow and the breathing stay as they are. A pose
 *  that knows where its hand is says so, for the weapon (play.css). */
export function repaintFighter(wrap: any, source: any): void {
  const parts = [...wrap.querySelectorAll(":scope > .battler-body > canvas")];
  for (const c of parts) {
    const g = c.getContext("2d");
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(source, 0, 0, c.width, c.height);
  }
  if (!source.hand || !parts.length) return;
  const scale = parseFloat(wrap.style.width) / source.width;
  wrap.style.setProperty("--grip-x", source.hand.x * scale + "px");
  wrap.style.setProperty("--grip-y", source.hand.y * scale + "px");
}

/** Stands a dressed fighter on its spot. */
export function standAt(wrap: any, spot: Spot, screenW: number, screenH: number, stripTop: number): void {
  const w = parseFloat(wrap.style.width) || 0, h = parseFloat(wrap.style.height) || 0;
  const feet = groundLine(spot.depth, screenH, stripTop);
  const x = Math.max(4, Math.min(screenW - w - 4, (spot.x / 100) * screenW - w / 2));
  wrap.style.left = Math.round(x) + "px";
  wrap.style.top = feet - h + "px";
  wrap.style.zIndex = String(10 + Math.round(spot.depth * 20));
}
