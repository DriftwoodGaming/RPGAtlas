/* RPGAtlas — src/engine/scenes/fight-draw.ts
   What a fight on the map looks like: red marks where an enemy is about to strike, the
   weapon on its way, arrows and balls of magic, flashes, health bars and the numbers
   that float up. Painted on the game's 2D picture; in the HD-2D view everything finds
   its place on the ground through the same camera. Menus and bars at the edge of the
   screen are combat-hud.ts. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets } from "../../shared/deps.js";
import { outline, reachOf, type Shape } from "../../shared/fight-shapes.js";
import { facingOf } from "../../shared/fight-shapes.js";
import { LINE_RISE } from "../../shared/float-lanes.js";
import { turnOfWeapon } from "../../shared/weapon-aim.js";
import { clamp } from "../util.js";
import { ctx } from "../state/engine-context.js";
import { G } from "../state/game-state.js";
import { motionReduced } from "../state/player-options.js";
import type { GroundPlacer, Placer } from "../camera.js";
import { barFill, barMode, barTone } from "./battle-bars.js";
import { absSettings, fight, type Flying } from "./fight-state.js";
import { groundMarks, type MapFoe } from "./map-foes.js";
import { hero, styleOf, weaponOf } from "./map-hero.js";

const TILE = Assets.TILE;
/** How high above the ground weapons and arrows fly, in map pixels. */
const WAIST = 15;
type Pt = { x: number; y: number; k?: number };

function path(g: any, pts: Pt[]): void {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
}
const spot = (ground: GroundPlacer, rx: number, ry: number, lift = 0): Pt => ground((rx + 0.5) * TILE, (ry + 0.5) * TILE, lift);

/** Marks on the ground, under everybody's feet. */
export function drawFightGround(g: any, ground: GroundPlacer): void {
  const marks = groundMarks();
  if (!marks.length) return;
  g.save();
  for (const m of marks) {
    const at = (shape: Shape): Pt[] => outline(shape, m.ux, m.uy).map(([x, y]) => spot(ground, m.x + x, m.y + y));
    const last = m.done > 0.8;
    path(g, at(m.shape));
    g.fillStyle = last ? "rgba(255,70,50,0.34)" : "rgba(255,70,50,0.17)";
    g.fill();
    g.strokeStyle = last ? "rgba(255,190,170,0.95)" : "rgba(255,96,76,0.75)";
    g.lineWidth = 2;
    g.stroke();
    // It fills up: full means now.
    const k = Math.max(0.05, m.done), s = m.shape;
    path(g, at(s.kind === "circle" ? { ...s, r: s.r * k } : { ...s, r: s.r * k }));
    g.fillStyle = "rgba(255,60,40,0.3)";
    g.fill();
  }
  g.restore();
}

// ---- the hero's weapon ----
function drawStroke(g: any, ground: GroundPlacer, px: number, py: number): void {
  const act = hero.act;
  if (!act) return;
  const { stroke, t, ux, uy } = act, s = stroke.shape;
  const k = (t - stroke.wind) / Math.max(1, stroke.live + 3);
  const base = Math.atan2(uy, ux), weapon = act.skill && !s ? null : weaponOf(G.party[0]);
  const color = act.skill ? act.skill.color || "#fff0c0" : act.charged ? "#ffe07a" : "#eaf6ff";
  g.save();
  let tip = base, out = 0.55;
  if (s && s.kind === "arc" && !(act.skill && s.deg >= 360)) {
    const half = (Math.min(360, s.deg) * Math.PI) / 360, way = stroke.back ? -1 : 1;
    const ease = 1 - Math.pow(1 - clamp(k, 0, 1), 2);
    const head = base + way * (-half + 2 * half * ease);
    tip = k < 0 ? base - way * half : head;
    if (k >= 0 && k <= 1.25) {
      // A crescent that follows the blade and fades behind it.
      const long = Math.min(2 * half * ease, half * 1.25), n = 14, fade = clamp(1.25 - k, 0, 1);
      for (let i = 0; i < n; i++) {
        const a0 = head - way * long * (i / n), a1 = head - way * long * ((i + 1) / n), wide = (1 - i / n) * 0.34;
        const at = (a: number, r: number): Pt => spot(ground, px + Math.cos(a) * r, py + Math.sin(a) * r, WAIST);
        path(g, [at(a0, s.r), at(a1, s.r), at(a1, s.r * (1 - wide * 0.9)), at(a0, s.r * (1 - wide))]);
        g.globalAlpha = fade * (1 - i / n) * 0.85;
        g.fillStyle = color;
        g.fill();
      }
    }
  } else if (s && s.kind === "lane") {
    out = k < 0 ? 0.35 : 0.45 + (s.r - 0.75) * Math.sin(clamp(k, 0, 1) * Math.PI * 0.75);
    if (k >= 0 && k <= 1.2) {
      const far = Math.max(out + 0.35, 0.6), w = s.w * 0.9, at = (a: number, b: number): Pt => spot(ground, px + ux * a - uy * b, py + uy * a + ux * b, WAIST);
      path(g, [at(0.3, -w * 0.25), at(far * 0.75, -w), at(far + 0.15, 0), at(far * 0.75, w), at(0.3, w * 0.25)]);
      g.globalAlpha = clamp(1.2 - k, 0, 1) * 0.6;
      g.fillStyle = color;
      g.fill();
    }
  } else if (s && k >= 0 && k <= 1.3) {
    const at = s.kind === "circle" ? s.at : 0, grown = { kind: "circle" as const, at, r: reachOf(s) - at };
    const ring = outline({ ...grown, r: grown.r * (0.35 + 0.65 * clamp(k * 1.5, 0, 1)) }, ux, uy).map(([x, y]) => spot(ground, px + x, py + y));
    path(g, ring);
    g.globalAlpha = clamp(1.3 - k, 0, 1) * 0.35;
    g.fillStyle = color;
    g.fill();
    g.globalAlpha = clamp(1.3 - k, 0, 1);
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.stroke();
    tip = base + (k < 0 ? -1.4 : 0);
  } else if (s) tip = base - 1.4;
  // The weapon itself, in the hero's hand, turned the way it strikes.
  if (weapon && weapon.icon != null) {
    const shoots = !s, r = shoots ? 0.5 : Math.min(1, out + 0.12);
    const at = spot(ground, px + Math.cos(tip) * r, py + Math.sin(tip) * r, WAIST), more = spot(ground, px + Math.cos(tip) * (r + 0.4), py + Math.sin(tip) * (r + 0.4), WAIST);
    const size = TILE * 0.62 * at.k!;
    g.globalAlpha = 1;
    g.translate(at.x, at.y);
    const { turn, flip } = turnOfWeapon(weapon, Math.atan2(more.y - at.y, more.x - at.x));
    g.rotate(turn);
    if (flip) g.scale(1, -1);
    g.drawImage(Assets.iconCanvas(weapon.icon), -size / 2, -size / 2, size, size);
  }
  g.restore();
}
/** The guard, and the strength that gathers while the button is held. */
function drawStance(g: any, ground: GroundPlacer, px: number, py: number): void {
  const p = G.player;
  if (hero.guard >= 0) {
    const [ux, uy] = facingOf(p.dir), base = Math.atan2(uy, ux), fresh = hero.guard <= 12;
    const pts: Pt[] = [];
    for (let i = 0; i <= 10; i++) { const a = base - 0.95 + (1.9 * i) / 10; pts.push(spot(ground, px + Math.cos(a) * 0.72, py + Math.sin(a) * 0.72, WAIST)); }
    g.save();
    g.lineCap = "round";
    for (const [w, c] of [[11, fresh ? "rgba(255,240,150,0.35)" : "rgba(130,190,255,0.28)"], [4, fresh ? "#fff6c0" : "#a8d4ff"]] as [number, string][]) {
      g.beginPath();
      pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
      g.lineWidth = w;
      g.strokeStyle = c;
      g.stroke();
    }
    g.restore();
  }
  const style = hero.held > 8 && G.party[0] ? styleOf(G.party[0]) : null;
  if (style) {
    const k = clamp((hero.held - 8) / (style.charge - 8), 0, 1), full = k >= 1, n = 24;
    g.save();
    g.lineCap = "round";
    g.lineWidth = full ? 5 : 4;
    g.strokeStyle = full ? (motionReduced() || ctx.globalT % 10 < 6 ? "#ffe27a" : "#fffbe0") : "rgba(255,226,122,0.75)";
    g.beginPath();
    for (let i = 0; i <= n * k; i++) {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2, q = spot(ground, px + Math.cos(a) * 0.55, py + 0.3 + Math.sin(a) * 0.55);
      if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y);
    }
    g.stroke();
    g.restore();
  }
}

// ---- things that fly ----
function drawFlying(g: any, ground: GroundPlacer, f: Flying): void {
  const at = spot(ground, f.x, f.y, WAIST), to = spot(ground, f.x + f.ux * 0.5, f.y + f.uy * 0.5, WAIST), k = at.k!;
  const r = f.shot.size * 0.5 * TILE * k;
  g.save();
  g.translate(at.x, at.y);
  g.rotate(Math.atan2(to.y - at.y, to.x - at.x));
  if (f.shot.look === "arrow") {
    const l = TILE * 0.62 * k;
    g.lineWidth = f.shot.through ? 5 : 3;
    g.lineCap = "round";
    g.strokeStyle = f.shot.through ? "#ffe27a" : "rgba(60,40,24,0.9)";
    g.beginPath(); g.moveTo(-l * 0.6, 0); g.lineTo(l * 0.4, 0); g.stroke();
    g.fillStyle = "#f2f6ff";
    g.beginPath(); g.moveTo(l * 0.62, 0); g.lineTo(l * 0.32, -5 * k); g.lineTo(l * 0.32, 5 * k); g.fill();
    g.fillStyle = "#e86a5a";
    g.beginPath(); g.moveTo(-l * 0.72, -4 * k); g.lineTo(-l * 0.46, 0); g.lineTo(-l * 0.72, 4 * k); g.fill();
  } else {
    const pulse = 1 + 0.12 * Math.sin(f.age * 0.5);
    for (let i = 3; i > 0; i--) {
      g.globalAlpha = 0.16 * (4 - i);
      g.fillStyle = f.color;
      g.beginPath(); g.arc(-r * i * 0.75, 0, r * (1 - i * 0.18), 0, 7); g.fill();
    }
    g.globalAlpha = 0.4;
    g.beginPath(); g.arc(0, 0, r * 1.7 * pulse, 0, 7); g.fill();
    g.globalAlpha = 1;
    g.beginPath(); g.arc(0, 0, r * pulse, 0, 7); g.fill();
    // Enemy shots have a dark rim, so that they stand out from the player's own.
    g.strokeStyle = f.hero ? "rgba(255,255,255,0.8)" : "rgba(70,10,20,0.85)";
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(r * 0.15, -r * 0.15, r * 0.45, 0, 7); g.fill();
  }
  g.restore();
}

// ---- over people's heads ----
function drawBars(g: any, place: Placer, ip: (a: any, b: any) => number): void {
  const mode = barMode(absSettings().bars || "hurt"), zoom = ctx.cameraZoom || 1;
  if (mode === "never") return;
  for (const rt of ctx.evRTs) {
    const c: MapFoe | null = rt.combat;
    if (!c || rt.erased || c.dead || c.hidden || c.boss || rt.charsetIdx < 0) continue;
    const full = Math.max(1, Number(c.en.d.stats.mhp) || 1), fill = barFill(c.en.hp, full);
    if (mode === "hurt" && fill >= 100) continue;
    const who = { ...rt, rx: ip(rt.prx, rt.rx), ry: ip(rt.pry, rt.ry) };
    const at = place((who.rx + 0.5) * TILE, who.ry * TILE - 11 - Assets.charRise(rt.charsetIdx), who);
    const w = 34 * zoom, h = 5 * zoom, tone = barTone(fill);
    g.fillStyle = "rgba(12,12,20,0.8)";
    g.fillRect(at.x - w / 2 - 1.5, at.y - 1.5, w + 3, h + 3);
    g.fillStyle = tone === "low" ? "#e2523f" : tone === "mid" ? "#e6b93c" : "#6cc95a";
    g.fillRect(at.x - w / 2, at.y, (w * fill) / 100, h);
    g.fillStyle = "rgba(255,255,255,0.3)";
    g.fillRect(at.x - w / 2, at.y, (w * fill) / 100, h * 0.4);
  }
}
function drawSparks(g: any, place: Placer): void {
  g.save();
  g.lineCap = "round";
  for (const s of fight.sparks) {
    const at = place((s.rx + 0.5) * TILE, (s.ry + 0.45) * TILE, s.who.rx == null ? s : { ...s.who, rx: s.rx, ry: s.ry }), k = s.t / 14;
    const r = (s.big ? 34 : 22) * at.k;
    g.globalAlpha = 1 - k;
    g.strokeStyle = s.color;
    g.lineWidth = (s.big ? 5 : 3.5) * (1 - k) + 0.5;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = s.turn + (i * Math.PI) / 3, c = Math.cos(a), d = Math.sin(a);
      g.moveTo(at.x + c * r * (0.2 + 0.7 * k), at.y + d * r * (0.2 + 0.7 * k));
      g.lineTo(at.x + c * r * (0.5 + 0.6 * k), at.y + d * r * (0.5 + 0.6 * k));
    }
    g.stroke();
    if (s.t < 4) {
      g.fillStyle = "#ffffff";
      g.beginPath(); g.arc(at.x, at.y, r * 0.32, 0, 7); g.fill();
    }
  }
  g.restore();
}
function drawFloats(g: any, place: Placer): void {
  if (!fight.floats.length) return;
  const zoom = ctx.cameraZoom || 1, face = ctx.proj.system.fontMenu || "sans-serif";
  g.save();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  // Words last: a number must not cover what somebody says.
  for (const f of [...fight.floats.filter((x) => x.number), ...fight.floats.filter((x) => !x.number)]) {
    if (f.wait > 0) continue;
    const t = f.life / f.total, age = f.total - f.life;
    const at = place((f.rx + 0.5) * TILE, (f.ry - f.up - (1 - t) * LINE_RISE) * TILE, f);
    g.save();
    g.translate(clamp(at.x, 60, ctx.SCREEN_W - 60), Math.max(14, at.y));
    // Big for a moment, then its own size: the eye catches it.
    const pop = motionReduced() ? 1 : age < 8 ? 1 + 0.35 * (1 - age / 8) : 1;
    g.scale(zoom * pop, zoom * pop);
    g.globalAlpha = clamp(t * 2.4, 0, 1);
    g.font = "700 " + f.size + "px " + face;
    g.lineWidth = 4;
    g.strokeStyle = "rgba(16,12,24,0.85)";
    g.strokeText(f.text, 0, 0);
    g.fillStyle = f.color;
    g.fillText(f.text, 0, 0);
    if (f.icon != null) g.drawImage(Assets.iconCanvas(f.icon), -g.measureText(f.text).width / 2 - 25, -11, 21, 21);
    g.restore();
  }
  g.restore();
}

/** Everything of a fight that lies over the characters. (px, py) is the hero's place. */
export function drawFightOver(g: any, place: Placer, ground: GroundPlacer, px: number, py: number, ip: (a: any, b: any) => number): void {
  for (const f of fight.flying) drawFlying(g, ground, f);
  if (G.player && ctx.scene === "map") {
    drawStance(g, ground, px, py);
    drawStroke(g, ground, px, py);
  }
  drawSparks(g, place);
  drawBars(g, place, ip);
  drawFloats(g, place);
}

/** How a character in a fight is seen: gone, fading, blinking, or lit up by a blow. */
export function fightLook(who: any): { hidden: boolean; alpha: number; lit: boolean } {
  const c: MapFoe | null = who.combat;
  if (who === G.player) {
    const blink = hero.safe > 0 && hero.roll <= 0 && !hero.act;
    return { hidden: false, alpha: hero.fallen ? 0.35 : !blink ? 1 : motionReduced() ? 0.6 : hero.safe % 8 < 4 ? 0.4 : 1, lit: hero.stagger > 6 };
  }
  if (!c) return { hidden: false, alpha: 1, lit: false };
  return { hidden: c.hidden, alpha: c.dead ? clamp(1 - c.deadT / 22, 0, 1) : 1, lit: c.flash > 5 || (c.dead && c.deadT < 5) };
}
