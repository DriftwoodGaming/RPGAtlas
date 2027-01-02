/* RPGAtlas — src/engine/atlas-library.ts
   window.Atlas: helpers for plugins and Script commands, the transfer effects and
   the weather. These were the built-in plugins Atlas_Core, Atlas_Transitions and
   Atlas_Weather, and everything they offered still works the same:
     Atlas.transition = 'iris'     fade, iris, curtain or slide
     Atlas.weather('rain', 6)      none, rain, storm, snow or fog; power 1 to 9
     Atlas.util, Atlas.state, Atlas.config, Atlas.register / has / get
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { TEXT_PALETTE } from "../shared/builtin-features.js";

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const rand = (a: number, b: number): number => a + Math.random() * (b - a);

/** requestAnimationFrame tween over `ms`; calls step(k) for k in 0..1. */
function tween(ms: number, step: (k: number) => void, done?: () => void): Promise<void> {
  return new Promise((resolve) => {
    const t0 = performance.now();
    (function frame(now: number) {
      const k = ms <= 0 ? 1 : clamp((now - t0) / ms, 0, 1);
      try { step(k); } catch (e) { console.error(e); }
      if (k < 1) requestAnimationFrame(frame);
      else { if (done) done(); resolve(); }
    })(t0);
  });
}

/** Creates window.Atlas. A game with its own changed Atlas_Core makes its own instead. */
export function installLibrary(atlas: any, game: any): void {
  const config = { palette: TEXT_PALETTE.slice(), defaultTransition: "fade" };
  const Atlas: any = {
    version: "1.0",
    atlas, game, config,
    plugins: {},
    state: { transition: config.defaultTransition, weather: "none", weatherPower: 5, map: null },
    register(name: string, api: any) { this.plugins[name] = api || {}; return this.plugins[name]; },
    has(name: string) { return !!this.plugins[name]; },
    get(name: string) { return this.plugins[name]; },
    util: {
      clamp,
      lerp(a: number, b: number, t: number) { return a + (b - a) * t; },
      rand,
      randInt(a: number, b: number) { return Math.floor(a + Math.random() * (b - a + 1)); },
      easeInOut(t: number) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
      hexToRgb(h: any) {
        h = String(h).replace("#", "");
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        const n = parseInt(h, 16) || 0;
        return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
      },
      rgba(c: any, a: any) { const o = this.hexToRgb(c); return "rgba(" + o.r + "," + o.g + "," + o.b + "," + a + ")"; },
      color(i: any) { const p = config.palette; if (typeof i === "string" && i[0] === "#") return i; return p[+i | 0] || p[0]; },
      tween,
    },
  };
  // Lets a Script event command do:  Atlas.transition = 'iris'
  Object.defineProperty(Atlas, "transition", {
    get() { return Atlas.state.transition; },
    set(v) { Atlas.state.transition = v; },
  });
  atlas.onMapLoad((m: any) => { Atlas.state.map = m; });
  (window as any).Atlas = Atlas;
  (window as any).Drift = Atlas; // Script commands from before the engine was called RPGAtlas
}

/** Transfer effects: fade, iris, curtain and slide. */
export function installTransitions(atlas: any): void {
  const Atlas = (window as any).Atlas, fader = atlas.fader, duration = 300;
  Atlas.state.transition = "fade";

  const plain = (transition: string) => () => { fader.style.transition = transition; fader.style.clipPath = "none"; fader.style.transform = "none"; };
  const reset = plain("none"), done = plain("");
  const hide = () => { fader.style.opacity = "0"; done(); };

  const effects: Record<string, { out(ms: number): Promise<void>; in(ms: number): Promise<void> }> = {
    fade: {
      out(ms) { reset(); fader.style.opacity = "0"; return tween(ms, (k) => { fader.style.opacity = String(k); }); },
      in(ms) { reset(); fader.style.opacity = "1"; return tween(ms, (k) => { fader.style.opacity = String(1 - k); }, done); },
    },
    iris: {
      out(ms) { reset(); fader.style.opacity = "1"; return tween(ms, (k) => { fader.style.clipPath = "circle(" + 150 * k + "% at 50% 50%)"; }); },
      in(ms) { reset(); fader.style.opacity = "1"; fader.style.clipPath = "circle(150% at 50% 50%)"; return tween(ms, (k) => { fader.style.clipPath = "circle(" + 150 * (1 - k) + "% at 50% 50%)"; }, hide); },
    },
    curtain: {
      out(ms) { reset(); fader.style.opacity = "1"; fader.style.transformOrigin = "top"; return tween(ms, (k) => { fader.style.transform = "scaleY(" + k + ")"; }); },
      in(ms) { reset(); fader.style.opacity = "1"; fader.style.transformOrigin = "bottom"; return tween(ms, (k) => { fader.style.transform = "scaleY(" + (1 - k) + ")"; }, hide); },
    },
    slide: {
      out(ms) { reset(); fader.style.opacity = "1"; return tween(ms, (k) => { fader.style.transform = "translateX(" + (-100 + 100 * k) + "%)"; }); },
      in(ms) { reset(); fader.style.opacity = "1"; return tween(ms, (k) => { fader.style.transform = "translateX(" + 100 * k + "%)"; }, hide); },
    },
  };
  const chosen = () => effects[Atlas.state.transition] || effects.fade;
  atlas.setTransition({
    out: (ms?: number) => chosen().out(ms || duration),
    in: (ms?: number) => chosen().in(ms || duration),
  });
  Atlas.register("Atlas_Transitions", { effects, set(n: string) { Atlas.state.transition = n; } });
}

/** Rain, storm, snow and fog, drawn over the map. A map can start one by itself
 *  (Map Properties, General); any other map keeps the weather there was. */
export function installWeather(atlas: any): void {
  const Atlas = (window as any).Atlas;
  const W = atlas.SCREEN_W, H = atlas.SCREEN_H;
  const drops: any[] = [], flakes: any[] = [], fog: any[] = [];
  let flash = 0;

  // How many there are at power 5. Power 9 needs 1.8 times as many.
  const DROPS = 170, FLAKES = 150, MOST = 1.8;
  function seed() {
    const addDrops = (n: number) => { while (drops.length < n) drops.push({ x: rand(0, W + 40), y: rand(0, H), v: rand(7, 11), len: rand(10, 18) }); };
    const addFlakes = (n: number) => { while (flakes.length < n) flakes.push({ x: rand(0, W), y: rand(0, H), v: rand(0.5, 1.6), r: rand(1.2, 2.8), p: rand(0, 6.28) }); };
    addDrops(DROPS);
    addFlakes(FLAKES);
    for (let i = 0; i < 6; i++) fog.push({ x: rand(0, W), y: rand(0, H), r: rand(120, 210), v: rand(0.1, 0.35) });
    addDrops(DROPS * MOST);
    addFlakes(FLAKES * MOST);
  }

  Atlas.weather = function (type?: string, power?: number | null) {
    Atlas.state.weather = type || "none";
    if (power != null) Atlas.state.weatherPower = power;
    if (!drops.length) seed();
  };
  Atlas.state.weather = "none";
  Atlas.state.weatherPower = 5;

  atlas.onMapLoad((m: any) => {
    if (m && m.weather && m.weather.kind) Atlas.weather(m.weather.kind, m.weather.power == null ? 5 : m.weather.power);
  });

  atlas.onRender((ctx: CanvasRenderingContext2D, info: any) => {
    const type = Atlas.state.weather;
    if (!type || type === "none") return;
    if (!drops.length) seed();
    const pw = clamp(Atlas.state.weatherPower || 5, 1, 9) / 5;
    ctx.save();
    if (type === "rain" || type === "storm") {
      const storm = type === "storm";
      const n = Math.floor(DROPS * (storm ? 1 : 0.7) * pw);
      ctx.strokeStyle = "rgba(190,214,255,0.45)";
      ctx.lineWidth = storm ? 2 : 1.4;
      for (let i = 0; i < n; i++) {
        const d = drops[i];
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.len * 0.4, d.y + d.len); ctx.stroke();
        d.y += d.v * pw * (storm ? 1.4 : 1); d.x -= d.v * 0.3;
        if (d.y > H) { d.y = -10; d.x = rand(0, W + 40); }
      }
      if (storm) {
        if (Math.random() < 0.006) flash = 6;
        if (flash > 0) { ctx.fillStyle = "rgba(220,230,255," + flash / 12 + ")"; ctx.fillRect(0, 0, W, H); flash--; }
      }
    } else if (type === "snow") {
      const n = Math.floor(FLAKES * pw);
      ctx.fillStyle = "rgba(245,250,255,0.85)";
      for (let i = 0; i < n; i++) {
        const f = flakes[i];
        ctx.beginPath(); ctx.arc(f.x + Math.sin(info.t * 0.02 + f.p) * 6, f.y, f.r, 0, 6.2832); ctx.fill();
        f.y += f.v * pw; if (f.y > H) { f.y = -4; f.x = rand(0, W); }
      }
    } else if (type === "fog") {
      ctx.globalCompositeOperation = "lighter";
      for (const c of fog) {
        const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
        g.addColorStop(0, "rgba(150,160,180," + 0.1 * pw + ")");
        g.addColorStop(1, "rgba(150,160,180,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.2832); ctx.fill();
        c.x += c.v; if (c.x - c.r > W) c.x = -c.r;
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(150,160,180," + 0.12 * pw + ")";
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  });

  Atlas.register("Atlas_Weather", { set: Atlas.weather, config: {} });
}
