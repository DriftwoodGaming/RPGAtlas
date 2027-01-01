/* RPGAtlas — src/shared/tone.ts
   What a screen tone [red, green, blue, gray] does to a picture, as a list of
   plain fills. The 2D canvas (scenes/presentation-runtime.ts) and the 3D
   renderer both paint this list, so a tint looks the same on a flat map and on
   a 3D one. Pure: no DOM. GPL-3.0-or-later. */

export type Tone = [number, number, number, number]; // red, green, blue −255…255, gray 0…255

/** One fill over the whole picture: multiply darkens, lighter brightens, and a
 *  see-through gray laid over it takes the color out. Colors are 0…255. */
export interface ToneFill {
  how: "multiply" | "lighter" | "source-over";
  color: [number, number, number];
  alpha: number;
}

export const isPlainTone = (tone: Tone): boolean => tone.every((v) => v === 0);

/** The fills of a tone, in the order they are painted. */
export function toneFills([r, g, b, gray]: Tone): ToneFill[] {
  const darken = (v: number): number => 255 + Math.min(0, v);
  const bright = (v: number): number => Math.max(0, v);
  const fills: ToneFill[] = [{ how: "multiply", color: [darken(r), darken(g), darken(b)], alpha: 1 }];
  if (r > 0 || g > 0 || b > 0) fills.push({ how: "lighter", color: [bright(r), bright(g), bright(b)], alpha: 1 });
  if (gray > 0) fills.push({ how: "source-over", color: [128, 128, 128], alpha: Math.min(1, gray / 255) * 0.5 });
  return fills;
}
