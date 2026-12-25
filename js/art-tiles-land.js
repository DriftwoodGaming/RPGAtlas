/* RPGAtlas — js/art-tiles-land.js
   More built-in ground, water, floors, walls, roofs, doors and fences. Loaded
   after js/art-tiles.js, whose painters it uses. Each entry is painted once per
   place in the four-tile pattern, exactly like the first set.

   New tiles go at the END of the list: a project that has not saved its tile
   numbers yet hands them out in this order. GPL-3.0-or-later (see LICENSE). */
"use strict";

(() => {
  const A = AtlasArt;
  const { clamp, ramp, tone, hash, noise, cells, rgbOf, wrap, ell, circ, rect, cap, poly, uni, melt, cut, curve } = A;
  const K = A.tileKit, { defs, EXTRA } = A.tiles;
  const { S, INK, N, E, SO, W, ground, scatter, rough, grain, bricks, tuft, flower, grassy, blades, pebble, earth, stones, moss, liquid, brickwork, planks, slabs, weave, plaster, ashlar, logs, timber, mounted, windowOn, torchOn, wallEnds, roof, caveRock, fence, doorPaint } = K;

  // ---------- how a tile is added ----------
  const land = (key, name, walk, prio, paint, o) => { K.groundTile(key, prio, (o && o.grp) || key, paint, o); EXTRA.push([key, name, walk]); };
  const floor = (key, name, paint, o) => land(key, name, true, 0, paint, Object.assign({ cat: "floor" }, o));
  const wallTile = (key, name, base, trim, o) => { K.wall(key, name, base, trim, o); EXTRA.push([key, name, false]); };
  const onWall = (key, name, base, trim, fixture, o) => { K.joined(key, "wall", mounted(base, trim, fixture), o); EXTRA.push([key, name, false]); };
  const joined = (key, name, cls, paint, o) => { K.joined(key, cls, paint, o); EXTRA.push([key, name, !!(o && o.walk)]); };
  const over = (base, more) => (P, ox, oy) => { base(P, ox, oy); more(P, ox, oy); };
  // One spot per crop row, for fields planted on tilled soil.
  const rows = (P, ox, oy, step, fn) => {
    for (let gy = step / 2; gy < 60; gy += step) for (let gx = step / 2; gx < 54; gx += step) fn(gx, gy, hash(wrap(ox + gx, 192), wrap(oy + gy, 192), 188));
  };
  const rainbow = ["#e8485c", "#f4a43a", "#f6d548", "#f4f0ea", "#c06ae0", "#ee7fb0"];

  // ---------- grass and wild ground ----------
  land("grass_savanna", "Savanna Grass", true, 29, grassy("#c2a548", 600, { tufts: 0.62 }), { edge: "grass" });
  land("jungle_floor", "Jungle Floor", true, 31, grassy("#2f7040", 605, { tufts: 0.8, leaves: ["#4f9a4a", "#2c6a48", "#7aa83c"] }), { edge: "grass" });
  land("grass_frost", "Frosted Grass", true, 32, grassy("#8fb8a4", 610, { tufts: 0.7, leaves: ["#e8f4f8", "#c8e0e8"] }), { edge: "grass" });
  land("grass_blight", "Blighted Grass", true, 29, grassy("#6a5a74", 615, { tufts: 0.6, leaves: ["#8a4a8a", "#4a3a5a"] }), { edge: "grass" });
  land("clover", "Clover Patch", true, 30, over(grassy("#4f9444", 620, { tufts: 0.15 }), (P, ox, oy) => {
    const r = ramp("#5fae4c");
    scatter(P, ox, oy, 8, 622, 0.75, (x, y, a, b) => {
      for (const [dx, dy] of [[0, -2], [-2, 1], [2, 1]]) { P.bar(x + dx, y + dy, 2, 2, r[5]); P.put(x + dx, y + dy, r[7]); P.put(x + dx + 1, y + dy + 1, r[2]); }
      if (b > 0.72) { P.bar(x, y - 4, 3, 2, "#f4eef4"); P.put(x + 1, y - 5, [255, 255, 255]); P.put(x + 1, y - 3, rgbOf("#d8a0c0")); }
    });
  }), { edge: "grass", grp: "grass" });
  land("heather", "Heather", true, 33, over(grassy("#6a7a48", 625, { tufts: 0.4 }), (P, ox, oy) => {
    scatter(P, ox, oy, 6, 627, 0.85, (x, y, a, b) => { const r = ramp(b < 0.6 ? "#b06ac0" : "#d08ac8"); for (let i = 0; i < 4; i++) P.put(x + (i & 1), y - i, r[4 + (i >> 1) + (a > 0.5 ? 1 : 0)]); P.put(x, y + 1, [60, 84, 44]); });
  }), { edge: "grass" });
  land("petals", "Fallen Petals", true, 30, over(grassy("#5b9a40", 1, { tufts: 0.3 }), (P, ox, oy) => {
    scatter(P, ox, oy, 4, 631, 0.42, (x, y, a, b) => { const r = ramp(a < 0.8 ? "#f2a8c4" : "#fbe6ee"); P.put(x, y, r[6]); P.put(x + 1, y, r[5]); if (b > 0.5) P.put(x + (b > 0.75 ? 1 : 0), y + 1, r[4]); });
  }), { edge: "grass", grp: "grass" });
  land("leaf_litter", "Fallen Leaves", true, 30, over(earth("#7a5434", 635, { rough: 0.5 }), (P, ox, oy) => {
    scatter(P, ox, oy, 4, 637, 0.8, (x, y, a, b) => { const r = ramp(["#d8652c", "#e0a030", "#b8402c", "#9a6a2c"][Math.floor(a * 4)]); P.put(x, y, r[6]); P.put(x + 1, y, r[5]); P.put(x, y + 1, r[4]); if (b > 0.4) { P.put(x + 2, y + 1, r[4]); P.put(x + 1, y + 1, r[5]); } P.put(x + 1, y + 2, r[1]); });
  }), { edge: "grass" });
  land("pine_needles", "Pine Needles", true, 28, over(earth("#7d5a3a", 640, { rough: 0.5 }), (P, ox, oy) => {
    scatter(P, ox, oy, 4, 642, 0.7, (x, y, a, b) => { const an = a * 3.14, r = ramp(b < 0.75 ? "#a8743c" : "#5a7a3c"); P.line(x, y, x + Math.round(Math.cos(an) * 4), y + Math.round(Math.sin(an) * 3), r[3 + Math.floor(b * 4)]); });
  }), { edge: "earth" });
  land("moss_ground", "Moss", true, 31, (P, ox, oy) => {
    const r = ramp("#6f9a3a");
    ground(P, ox, oy, (X, Y) => { const c = cells(X, Y, 12, 645, 0.95); return tone(r, 0.66 - c.f1 / 26 - (c.dx + c.dy) / 60 + rough(X, Y, 646) * 0.3 + grain(X, Y, 647) * 0.1, X, Y, 0.6); });
    scatter(P, ox, oy, 12, 648, 0.4, (x, y) => { P.put(x, y - 1, r[7]); P.put(x, y, r[6]); });
  }, { edge: "grass" });
  land("fungus", "Fungus Carpet", true, 32, over(earth("#5a4a6a", 650, { rough: 0.5 }), (P, ox, oy) => {
    scatter(P, ox, oy, 8, 652, 0.75, (x, y, a, b) => { const c = b < 0.5 ? "#5fc0b0" : b < 0.8 ? "#b070d0" : "#e0a0d8", s = 1.6 + a * 2.2; P.fill(ell(x, y, s + 1, s), c, { r: s, e: 0.4 }); if (a > 0.5) P.put(x - 1, y - 1, [246, 240, 255]); });
  }), { edge: "earth", glow: true });
  land("stepping_stones", "Stepping Stones", true, 30, over(grassy("#5b9a40", 1, { tufts: 0.35 }), (P) => {
    for (const [x, y, a, b] of [[13, 13, 9, 7], [35, 20, 8, 6.4], [16, 36, 9, 6.6], [38, 42, 6, 4.4]]) P.fill(ell(x, y, a, b), "#a8a49c", { r: 3, e: 0.7, tex: (q, v) => (noise(q, v, 6, 655) - 0.5) * 0.3 });
  }), { edge: "grass", grp: "grass" });
  land("tallgrass_dry", "Tall Dry Grass", true, 35, blades("#c0a24c", 660), { edge: "grass", reach: 9 });
  land("tallgrass_moon", "Tall Moonlit Grass", true, 35, blades("#4a8fa0", 665, { ear: "#a8ecf0" }), { edge: "grass", reach: 9, glow: true });
  land("lavender", "Lavender Field", true, 35, blades("#6f8a4c", 670, { ear: "#a678dc" }), { edge: "grass", reach: 7 });
  land("barley", "Barley Field", true, 35, blades("#b8b060", 675, { ear: "#e4dc94" }), { edge: "grass", reach: 7 });
  land("tulip_field", "Tulip Field", true, 35, (P, ox, oy) => {
    blades("#4f9040", 680)(P, ox, oy);
    rows(P, ox, oy, 8, (x, y, id) => { const r = ramp(rainbow[Math.floor(wrap(oy + y, 192) / 24) % rainbow.length]); y -= Math.round(id * 2); P.bar(x - 1, y - 2, 3, 3, r[5]); P.put(x - 1, y - 3, r[6]); P.put(x + 1, y - 3, r[5]); P.put(x + 1, y, r[2]); P.put(x - 1, y - 2, r[7]); });
  }, { edge: "grass", reach: 7 });

  // ---------- farmland ----------
  const plot = (key, name, plant, step) => land(key, name, true, 17, over(defs.tilled.paint, (P, ox, oy) => rows(P, ox, oy, step || 12, (x, y, id) => plant(P, x + Math.round(id * 2 - 1), y, id))), { grp: "tilled", edge: "earth", reach: 4 });
  plot("cabbages", "Cabbage Rows", (P, x, y, id) => { P.fill(ell(x, y - 2, 5.4, 4.4), id > 0.8 ? "#a86ab8" : "#6cb04e", { r: 5, tex: (q, v) => (Math.abs(Math.sin(Math.atan2(v - y + 2, q - x) * 3)) < 0.3 ? 0.16 : 0) }); P.fill(circ(x, y - 3, 2.2), id > 0.8 ? "#d0a0d8" : "#b4dc88", { r: 2.2, e: 0.2 }); }, 16);
  plot("carrots", "Carrot Rows", (P, x, y) => { P.fill(ell(x, y + 1, 2.2, 1.6), "#f08a34", { r: 2 }); for (const s of [-3, 0, 3]) P.fill(curve(x, y, x + s * 0.4, y - 4, x + s, y - 7 + Math.abs(s) * 0.4, 1, 0.5), "#5fa83f", { r: 1.4, e: 0.3 }); });
  plot("pumpkin_patch", "Pumpkin Patch", (P, x, y, id) => { P.fill(curve(x - 8, y + 2, x, y - 5, x + 8, y + 3, 0.9, 0.7), "#4f8a3a", { r: 1.2 }); if (id > 0.35) { P.fill(ell(x, y - 1, 5.4, 4.4), "#ec8a2c", { r: 5, tex: (q) => ((q - x + 48) % 3 === 0 ? -0.16 : 0) }); P.bar(x, y - 7, 2, 3, "#5a7a30"); } else P.fill(ell(x, y - 1, 4.4, 3), "#5c9a42", { r: 3 }); }, 16);
  plot("seedlings", "Seedlings", (P, x, y) => { P.fill(ell(x - 2, y - 2, 2.2, 1.3, 0.5), "#8ccc5a", { r: 1.6 }); P.fill(ell(x + 2, y - 2, 2.2, 1.3, -0.5), "#8ccc5a", { r: 1.6, t: -0.06 }); });
  land("rice_paddy", "Rice Paddy", true, 5, over(liquid("#7aa0a0", 690, { line: "#b8d8d0", base: 0.5 }), (P, ox, oy) => {
    rows(P, ox, oy, 8, (x, y, id) => { const r = ramp("#7fba48"); for (const s of [-1, 0, 1]) for (let i = 0; i < 5 + id * 2; i++) P.put(x + Math.round(s * i * 0.45), y + 2 - i, r[2 + Math.min(5, i)]); });
  }), { wet: true });

  // ---------- sand, clay and stone ----------
  land("beach", "Shell Beach", true, 18, over(earth("#ecd6a0", 700, { ripple: true, rough: 0.16, specks: 0.12 }), (P, ox, oy) => {
    scatter(P, ox, oy, 16, 702, 0.42, (x, y, a, b) => { if (b < 0.6) { P.fill(ell(x, y, 2.6, 2.1), a < 0.5 ? "#f4e4dc" : "#eab0a0", { r: 2, tex: (q) => (q & 1 ? 0.08 : -0.08) }); } else pebble(P, x, y, ramp("#c4b8a8"), a); });
  }), { edge: "earth", grp: "sand" });
  land("sand_white", "White Sand", true, 18, earth("#f0e8d8", 705, { ripple: true, rough: 0.14, specks: 0.1 }), { edge: "earth" });
  land("sand_red", "Red Sand", true, 18, earth("#cf7a4a", 710, { ripple: true, rough: 0.22, specks: 0.18, pebbles: 0.06 }), { edge: "earth" });
  land("sand_black", "Black Sand", true, 18, earth("#565262", 715, { ripple: true, rough: 0.24, specks: 0.2 }), { edge: "earth" });
  land("dunes", "Desert Dunes", true, 19, (P, ox, oy) => {
    const r = ramp("#e0b868");
    ground(P, ox, oy, (X, Y) => { const f = wrap(Y + noise(X, Y, 48, 720) * 40 + Math.sin(X * 0.0327 * 2) * 6, 24) / 24; return tone(r, 0.42 + f * 0.36 + (f > 0.94 ? 0.12 : 0) + grain(X, Y, 721) * 0.06, X, Y, 0.6); });
  }, { edge: "earth" });
  const crackled = (color, gap, size, seed, o) => (P, ox, oy) => {
    const r = ramp(color), m = ramp(gap);
    ground(P, ox, oy, (X, Y) => { const c = cells(X, Y, size, seed, 0.95), g = c.f2 - c.f1; if (g < 1.3) return tone(m, 0.22, X, Y, 0.3); return tone(r, 0.58 + (c.id - 0.5) * 0.14 - (c.dx + c.dy) / 90 + rough(X, Y, seed + 1) * 0.3 + (g < 3 ? (o && o.lip) || 0.1 : 0), X, Y, 0.5); });
  };
  land("cracked_earth", "Cracked Earth", true, 15, crackled("#b88a5a", "#6a4430", 16, 725), { edge: "earth" });
  land("salt_flat", "Salt Flat", true, 20, crackled("#e8e6ea", "#b8b4c4", 24, 730, { lip: 0.24 }), { edge: "earth" });
  land("clay", "Red Clay", true, 14, earth("#b06444", 735, { pebbles: 0.16, specks: 0.3, rough: 0.5 }), { edge: "earth" });
  land("rocky", "Rocky Ground", true, 15, over(earth("#8a7460", 740, { rough: 0.5, specks: 0.3 }), (P, ox, oy) => {
    const r = ramp("#a09a94"); scatter(P, ox, oy, 12, 742, 0.7, (x, y, a, b) => { P.fill(ell(x, y, 2 + a * 3.4, 1.6 + b * 2.4), r, { r: 3, e: 0.6 }); });
  }), { edge: "earth" });
  land("bare_rock", "Bare Rock", true, 9, (P, ox, oy) => {
    const r = ramp("#8e8a90");
    ground(P, ox, oy, (X, Y) => { const c = cells(X, Y, 48, 745, 0.95), d = cells(X, Y, 16, 746, 0.9); return tone(r, 0.52 - (c.dx + c.dy * 1.3) / 130 + (c.f2 - c.f1 < 1.4 ? -0.24 : 0) + (d.f2 - d.f1 < 0.8 ? -0.1 : 0) + rough(X, Y, 747) * 0.36, X, Y, 0.5); });
  }, { edge: "earth" });
  land("scorched", "Scorched Earth", true, 13, over(earth("#4a3e42", 750, { rough: 0.6, specks: 0.2 }), (P, ox, oy) => {
    scatter(P, ox, oy, 12, 752, 0.4, (x, y, a) => { P.put(x, y, [255, 176, 72]); P.put(x + 1, y, [232, 92, 32]); if (a > 0.6) P.put(x, y + 1, [170, 50, 30]); });
  }), { edge: "earth" });
  land("lava_crust", "Cooling Lava", true, 12, (P, ox, oy) => {
    const r = ramp("#463a42"), h = ramp("#e8602c");
    ground(P, ox, oy, (X, Y) => { const c = cells(X, Y, 24, 755, 0.95), g = c.f2 - c.f1; if (g < 1.5) return tone(h, 0.7 - g * 0.2 + noise(X, Y, 12, 756) * 0.2, X, Y, 0.4); return tone(r, 0.5 - (c.dx + c.dy) / 60 + rough(X, Y, 757) * 0.4 + (g < 3 ? -0.14 : 0), X, Y, 0.5); });
  }, { edge: "earth", glow: true });
  land("quicksand", "Quicksand", false, 4, (P, ox, oy) => {
    const r = ramp("#cda868");
    ground(P, ox, oy, (X, Y) => { const c = cells(X, Y, 48, 760, 0.6); return tone(r, 0.5 + Math.sin(c.f1 * 0.75) * 0.1 - clamp(0.2 - c.f1 / 60, 0, 0.2) + rough(X, Y, 761) * 0.2, X, Y, 0.5); });
  }, { edge: "earth", cat: "terrain" });
  land("snow_deep", "Deep Snow", true, 42, (P, ox, oy) => {
    const r = ramp("#e6eef8");
    ground(P, ox, oy, (X, Y) => { const c = cells(X, Y, 32, 765, 0.95); return tone(r, 0.9 - c.f1 / 80 - (c.dx + c.dy * 1.6) / 110 + rough(X, Y, 766) * 0.16, X, Y, 0.6); });
    scatter(P, ox, oy, 12, 767, 0.3, (x, y) => P.put(x, y, [255, 255, 255]));
  }, { edge: "snow", grp: "snow", reach: 9 });
  land("crystal_sand", "Crystal Sand", true, 19, over(earth("#b8a8d8", 770, { ripple: true, rough: 0.2 }), (P, ox, oy) => {
    scatter(P, ox, oy, 8, 772, 0.4, (x, y, a) => { const r = ramp(a < 0.5 ? "#f0a8f0" : "#90d8f8"); P.put(x, y - 1, r[7]); P.put(x, y, r[5]); P.put(x + 1, y, r[3]); });
  }), { edge: "earth", glow: true });

  // ---------- water and other liquids ----------
  const sea = (key, name, walk, prio, color, line, seed, o, more) => land(key, name, walk, prio, liquid(color, seed, Object.assign({ line }, o, more ? { after: more } : null)), { wet: true });
  sea("water_tropic", "Tropical Water", false, 4, "#34b4c4", "#86e4e0", 800, { base: 0.55, lift: 0.1 });
  sea("water_rough", "Rough Sea", false, 2, "#2f6e9c", "#cfe8f4", 805, { base: 0.44, lift: 0.34, size: 32, width: 2.6 });
  sea("water_murky", "Murky Water", false, 3, "#4a6a68", "#7a9a8c", 810, { base: 0.44, size: 32 });
  sea("water_magic", "Enchanted Water", false, 3, "#3a70d0", "#9ae4ff", 815, { base: 0.5, lift: 0.22 }, (P, ox, oy) => scatter(P, ox, oy, 16, 817, 0.5, (x, y, a) => { P.put(x, y, [255, 255, 255]); if (a > 0.4) for (const [q, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) P.put(x + q, y + v, [190, 236, 255]); }));
  defs.water_magic.glow = true;
  sea("hot_spring", "Hot Spring", true, 5, "#6cc4c0", "#c8f4ec", 820, { base: 0.58 }, (P, ox, oy) => scatter(P, ox, oy, 24, 822, 0.8, (x, y, a) => { for (let i = 0; i < 9; i++) P.tint(x + Math.round(Math.sin(i * 0.9 + a * 6) * 2), y - i, [255, 255, 255], 0.5 - i * 0.045); }));
  sea("acid", "Acid Pool", false, 4, "#8cc42c", "#dcf46a", 825, { base: 0.5, lift: 0.16 }, (P, ox, oy) => scatter(P, ox, oy, 24, 827, 0.7, (x, y, a) => { P.fill(circ(x, y, 1.5 + a * 1.8), "#c8ec50", { r: 2, e: 0.3 }); P.put(x - 1, y - 1, [250, 255, 214]); }));
  defs.acid.glow = true;
  sea("tar", "Tar Pit", false, 4, "#2c2630", "#5a5268", 830, { base: 0.36, size: 32, lift: 0.14 }, (P, ox, oy) => scatter(P, ox, oy, 32, 832, 0.7, (x, y, a) => { P.fill(circ(x, y, 2 + a * 2), "#3c3444", { r: 3, e: 0.3 }); P.put(x - 1, y - 1, [150, 140, 170]); }));
  sea("ice_floes", "Drifting Ice", false, 3, "#3b7fb4", "#6cb0dc", 835, { base: 0.48 }, (P, ox, oy) => scatter(P, ox, oy, 24, 837, 0.8, (x, y, a, b) => { const s = 5 + a * 5, p = []; for (let i = 0; i < 6; i++) { const q = i * 1.047 + b * 3, d = s * (0.8 + hash(i, Math.floor(b * 99), 838) * 0.4); p.push([x + Math.cos(q) * d, y + Math.sin(q) * d * 0.68]); } P.fill(poly(p.map(([q, v]) => [q, v + 2])), "#7fb4d4", { flat: true, e: 0.5 }); P.fill(poly(p), "#e4f2fa", { r: 2, e: 0 }); }));
  sea("kelp", "Kelp Bed", false, 2, "#1f6480", "#3a8ea4", 840, { base: 0.42 }, (P, ox, oy) => scatter(P, ox, oy, 12, 842, 0.7, (x, y, a, b) => { const r = ramp(b < 0.7 ? "#3f8a52" : "#7aa63c"); for (let i = 0; i < 16; i++) { const q = x + Math.round(Math.sin(i * 0.34 + a * 6) * 2.2), w = i > 12 ? 1 : 2; for (let j = 0; j < w; j++) P.tint(q + j, y - i, r[j ? 2 : 5], 0.85); if (i % 5 === 2) P.tint(q + (i % 2 ? 2 : -1), y - i, r[4], 0.8); } }));
  sea("coral_reef", "Coral Reef", false, 4, "#3aa8bc", "#80dcdc", 845, { base: 0.52 }, (P, ox, oy) => scatter(P, ox, oy, 12, 847, 0.62, (x, y, a, b) => { const c = ["#f0748c", "#f4a850", "#c07ae0", "#f4e070"][Math.floor(a * 4)]; for (const [q, v] of [[0, 0], [-2, -2], [2, -2], [0, -3]]) P.fill(circ(x + q, y + v, 1.3 + b), c, { r: 2, e: 0.3 }); }));
  sea("starry_void", "Starry Void", false, 1, "#1c1840", "#3a2c74", 850, { base: 0.36, size: 48, lift: 0.14, width: 5 }, (P, ox, oy) => { scatter(P, ox, oy, 6, 852, 0.34, (x, y, a, b) => P.put(x, y, b < 0.7 ? [214, 220, 255] : [255, 226, 170])); scatter(P, ox, oy, 48, 853, 0.9, (x, y) => { for (const [q, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) P.put(x + q, y + v, Math.abs(q) + Math.abs(v) < 2 ? [255, 255, 255] : [170, 160, 240]); }); });
  defs.starry_void.glow = true;

  // ---------- indoor and town floors ----------
  floor("wood_pale", "Pale Wood Floor", planks("#d8b47c", 900));
  floor("wood_cherry", "Cherry Wood Floor", planks("#9a4a34", 905));
  floor("wood_grey", "Weathered Boards", planks("#918a84", 910, { wide: 12 }));
  floor("wood_broken", "Broken Floorboards", over(planks("#8a6244", 915), (P, ox, oy) => scatter(P, ox, oy, 24, 917, 0.5, (x, y, a, b) => { P.fill(poly([[x - 8 - a * 4, y - 3], [x - 2, y - 4], [x + 7 + b * 4, y - 3], [x + 4, y + 3], [x - 5, y + 4]]), "#1c1222", { flat: true, t: -0.3, e: 0.7 }); })));
  floor("herringbone", "Herringbone Floor", (P, ox, oy) => {
    const r = ramp("#b47c44");
    ground(P, ox, oy, (X, Y) => {
      const col = Math.floor(X / 12), dir = col & 1 ? -1 : 1, u = wrap(X, 12), v = wrap(Y + dir * u, 12), k = Math.floor((Y + dir * u) / 12);
      if (u === 0 || v === 0) return r[1];
      return tone(r, 0.55 + (hash(wrap(col, 16), wrap(k, 16), 920) - 0.5) * 0.3 + (v === 1 ? 0.12 : v === 11 ? -0.1 : 0) + (noise(X, Y, 6, 921) - 0.5) * 0.16, X, Y, 0.3);
    });
  });
  floor("lantern_tiles", "Lantern Tiles", (P, ox, oy) => {
    const r = ramp("#5f8aa0"), q2 = ramp("#d8dcd8");
    ground(P, ox, oy, (X, Y) => {
      let best = 1e9, sec = 1e9, id = 0;
      for (const [sx, sy, k] of [[0, 0, 1], [8, 12, 2]]) { const cx = Math.round((X - sx) / 16) * 16 + sx, cy = Math.round((Y - sy) / 24) * 24 + sy, dx = Math.abs(X - cx), dy = Math.abs(Y - cy), d = Math.max(dx, dx * 0.5 + dy * 0.6); if (d < best) { sec = best; best = d; id = hash(wrap(cx, 192), wrap(cy, 192), k + 924); } else if (d < sec) sec = d; }
      if (sec - best < 1.2) return [52, 54, 70];
      return tone(id > 0.72 ? q2 : r, 0.58 + (id - 0.5) * 0.12 + rough(X, Y, 925) * 0.14 + (sec - best < 2.6 ? 0.08 : 0), X, Y, 0.3);
    });
  }, { shiny: true });
  floor("tiles_blue", "Blue Star Tiles", (P, ox, oy) => {
    const a = ramp("#e8e6dc"), b = ramp("#2f62a8");
    ground(P, ox, oy, (X, Y) => { const u = wrap(X, 24) - 11.5, v = wrap(Y, 24) - 11.5, m = Math.abs(u) + Math.abs(v), q = Math.max(Math.abs(u), Math.abs(v)); if (q > 11) return [120, 124, 140]; const blue = (m < 7) !== (q < 3) || m > 18; return tone(blue ? b : a, 0.6 + rough(X, Y, 930) * 0.16 + (q > 10 ? 0.1 : 0), X, Y, 0.3); });
  }, { shiny: true });
  floor("tiles_kitchen", "Kitchen Tiles", (P, ox, oy) => {
    const a = ramp("#ece6d4"), b = ramp("#6fa890");
    ground(P, ox, oy, (X, Y) => { const u = wrap(X, 12), v = wrap(Y, 12), k = (Math.floor(X / 12) + Math.floor(Y / 12)) & 1; if (!u || !v) return tone(a, 0.36, X, Y); return tone(k ? b : a, 0.62 + rough(X, Y, 935) * 0.14 + (u === 1 || v === 1 ? 0.12 : u === 11 || v === 11 ? -0.1 : 0), X, Y, 0.3); });
  });
  floor("tiles_bath", "Bathhouse Tiles", brickwork("#dfeaee", 8, 8, 0, 940, { mortar: "#8fb4c4", low: 0.5, spread: 0.12, odd: "#8cc4d8" }), { shiny: true });
  floor("tatami", "Tatami Mats", (P, ox, oy) => {
    const r = ramp("#c0b46c"), g = ramp("#3f5a40");
    ground(P, ox, oy, (X, Y) => { const row = Math.floor(Y / 24), u = wrap(X + (row & 1) * 48, 96), v = wrap(Y, 24); if (v < 2 || v > 21) return tone(g, v === 0 || v === 23 ? 0.24 : 0.5, X, Y); if (u === 0) return r[1]; return tone(r, 0.6 + (Y & 1 ? 0.05 : -0.05) + (noise(X * 2, Y, 24, 945) - 0.5) * 0.14 + rough(X, Y, 946) * 0.1, X, Y, 0.3); });
  });
  floor("slate_floor", "Slate Floor", slabs("#5f6878", 24, 950, { spread: 0.3, cracks: true, odd: "#6f6a80" }), {});
  floor("white_bricks", "White Brick Floor", brickwork("#dcd6cc", 24, 12, 12, 955, { mortar: "#a49c94", low: 0.42, spread: 0.14 }));
  floor("cobble_dark", "Dark Cobblestone", stones("#6a6876", 12, 960, { spread: 0.24, dome: 0.5, gap: "#3c3848", gapTone: 0.36, mortar: 1.4 }));
  floor("cobble_moss", "Mossy Cobblestone", stones("#969488", 12, 965, { spread: 0.2, dome: 0.5, gap: "#4f6a38", gapTone: 0.44, mortar: 1.6, moss: 0.36 }));
  floor("stone_overgrown", "Overgrown Stone Floor", over(slabs("#92948f", 24, 970, { spread: 0.2, cracks: true, moss: 0.42 }), (P, ox, oy) => scatter(P, ox, oy, 12, 972, 0.32, (x, y, a) => tuft(P, x, y, ramp("#6f9a44"), a))));
  floor("castle_floor", "Castle Floor", brickwork("#8a8c9c", 48, 48, 24, 975, { spread: 0.14, cracks: true }));
  floor("plaza", "Plaza Pattern", (P, ox, oy) => {
    const a = ramp("#c4b49c"), b = ramp("#96705c"), c = ramp("#6c7488");
    ground(P, ox, oy, (X, Y) => { const u = wrap(X, 48) - 23.5, v = wrap(Y, 48) - 23.5, d = Math.hypot(u, v), an = Math.atan2(v, u); const ring = Math.floor(d / 6), seg = Math.floor(((an + Math.PI) / A.TAU) * (4 + ring * 6)); const edge = d - ring * 6 < 1 || Math.abs((((an + Math.PI) / A.TAU) * (4 + ring * 6)) % 1) * (A.TAU * Math.max(d, 1)) / (4 + ring * 6) < 1; if (d > 24) return wrap(X, 8) === 0 || wrap(Y, 8) === 0 ? a[1] : tone(a, 0.56 + (hash(Math.floor(wrap(X, 192) / 8), Math.floor(wrap(Y, 192) / 8), 981) - 0.5) * 0.24, X, Y, 0.3); if (edge) return a[1]; return tone(ring === 0 ? c : ring & 1 ? b : a, 0.58 + (hash(ring, seg, 980) - 0.5) * 0.2, X, Y, 0.3); });
  });
  floor("temple_floor", "Temple Floor", (P, ox, oy) => {
    const r = ramp("#d8c8a0"), g = ramp("#d09a34"), t = ramp("#3a8a88");
    ground(P, ox, oy, (X, Y) => { const u = wrap(X, 48), v = wrap(Y, 48), q = Math.min(u, v, 47 - u, 47 - v), m = Math.abs(u - 23.5) + Math.abs(v - 23.5); if (q === 0) return tone(r, 0.2, X, Y); if (q === 5 || q === 6) return tone(g, 0.6 + (q === 5 ? 0.12 : -0.06), X, Y); if (q < 5) return tone(r, 0.62 + rough(X, Y, 985) * 0.2, X, Y, 0.3); if (m < 5) return tone(g, 0.72 - m * 0.03, X, Y); if (m < 13 && m > 10) return tone(t, 0.58, X, Y); return tone(r, 0.66 + rough(X, Y, 986) * 0.2 - (q === 7 ? 0.14 : 0), X, Y, 0.4); });
  });
  floor("sun_mosaic", "Sun Mosaic", (P) => {
    const y = ramp("#f0b83c"), o = ramp("#d8662c"), b = ramp("#2f6a96"), w = ramp("#ece2c8");
    ground(P, 0, 0, (X, Y) => { const u = X - 23.5, v = Y - 23.5, d = Math.hypot(u, v), an = Math.atan2(v, u), ray = Math.abs(((an / A.TAU) * 12 + 12) % 1 - 0.5) * 2; if (X % 4 === 0 || Y % 4 === 0) return [78, 62, 66]; const j = (hash(X >> 2, Y >> 2, 990) - 0.5) * 0.24; return tone(d < 9 ? y : d < 9 + ray * 12 ? o : d < 22 ? w : b, 0.6 + j, X, Y); });
  });
  floor("moon_mosaic", "Moon Mosaic", (P) => {
    const y = ramp("#f0e8c0"), n = ramp("#2c3a78"), s = ramp("#7a8ad0");
    ground(P, 0, 0, (X, Y) => { const u = X - 23.5, v = Y - 23.5, d = Math.hypot(u, v), c = Math.hypot(u - 6, v + 3); if (X % 4 === 0 || Y % 4 === 0) return [40, 38, 66]; const j = (hash(X >> 2, Y >> 2, 995) - 0.5) * 0.24, star = hash(X >> 2, Y >> 2, 996) > 0.92; return tone(d < 15 && c > 12 ? y : d > 21 ? s : star ? y : n, 0.6 + j, X, Y); });
  });
  floor("marble_black", "Black Marble Floor", (P, ox, oy) => {
    const r = ramp("#3c3a48"), g = ramp("#c79a4a");
    ground(P, ox, oy, (X, Y) => { const u = wrap(X, 48), v = wrap(Y, 48), vein = Math.abs(noise(X, Y, 48, 1000) * 0.6 + noise(X, Y, 12, 1001) * 0.4 - 0.5); if (!u || !v) return tone(g, 0.5, X, Y); return tone(r, 0.52 + rough(X, Y, 1002) * 0.2 + (vein < 0.016 ? 0.42 : vein < 0.035 ? 0.14 : 0) + (u === 1 || v === 1 ? 0.12 : 0), X, Y, 0.4); });
  }, { shiny: true });
  floor("marble_green", "Green Marble Floor", (P, ox, oy) => {
    const r = ramp("#4a8a70"), w = ramp("#dcdcd0");
    ground(P, ox, oy, (X, Y) => { const u = wrap(X, 24), v = wrap(Y, 24), k = (Math.floor(X / 24) + Math.floor(Y / 24)) & 1, vein = Math.abs(noise(X, Y, 24, 1005) * 0.6 + noise(X, Y, 6, 1006) * 0.4 - 0.5); if (!u || !v) return r[1]; return tone(k ? r : w, 0.6 + rough(X, Y, 1007) * 0.18 + (vein < 0.03 ? (k ? 0.2 : -0.16) : 0) + (u === 1 || v === 1 ? 0.12 : 0), X, Y, 0.4); });
  }, { shiny: true });
  floor("gold_floor", "Golden Floor", slabs("#dca83c", 24, 1010, { shift: 0, spread: 0.14, mortar: "#8a5a24", low: 0.4 }), { shiny: true });
  floor("obsidian_floor", "Obsidian Floor", (P, ox, oy) => {
    const r = ramp("#3a3050"), g = ramp("#c05ae0");
    ground(P, ox, oy, (X, Y) => { const c = cells(X, Y, 32, 1015, 0.9), f = c.f2 - c.f1; if (f < 1.1) return tone(g, 0.5 + noise(X, Y, 12, 1016) * 0.3, X, Y); const sheen = wrap(X + Y + Math.floor(c.id * 40), 32) < 3; return tone(r, 0.48 + (c.id - 0.5) * 0.2 + (sheen ? 0.26 : 0) + rough(X, Y, 1017) * 0.14, X, Y, 0.3); });
  }, { shiny: true, glow: true });
  floor("ice_bricks", "Ice Brick Floor", brickwork("#a8dcf0", 24, 24, 12, 1020, { spread: 0.26, mortar: "#e8f8ff", low: 0.7 }), { shiny: true });
  floor("bone_floor", "Bone Floor", over(earth("#5a5058", 1025, { rough: 0.5 }), (P, ox, oy) => scatter(P, ox, oy, 12, 1027, 0.8, (x, y, a, b) => { const an = a * 3.14, q = Math.cos(an) * 5, v = Math.sin(an) * 4; if (b > 0.86) { P.fill(circ(x, y, 3.4), "#e0d8c0", { r: 3 }); P.put(x - 1, y, INK); P.put(x + 1, y, INK); } else P.fill(uni(cap(x - q, y - v, x + q, y + v, 1.1), circ(x - q, y - v, 1.7), circ(x + q, y + v, 1.7)), "#dcd4bc", { r: 2, e: 0.5 }); })));
  floor("grate_floor", "Iron Grate Floor", (P, ox, oy) => {
    const r = ramp("#6c7280"), d = ramp("#1c1a28");
    ground(P, ox, oy, (X, Y) => { const u = wrap(X, 8), v = wrap(Y, 8), e = Math.min(wrap(X, 48), wrap(Y, 48)); if (e < 3) return tone(r, e === 0 ? 0.2 : e === 1 ? 0.76 : 0.5, X, Y); return u > 2 && v > 2 ? tone(d, 0.3 + (u === 3 || v === 3 ? -0.2 : 0.06), X, Y) : tone(r, 0.52 + (u === 0 || v === 0 ? 0.18 : u === 2 || v === 2 ? -0.18 : 0), X, Y, 0.3); });
  });
  floor("machine_floor", "Machine Floor", (P, ox, oy) => {
    const r = ramp("#4c5468"), g = ramp("#48d8e8");
    ground(P, ox, oy, (X, Y) => { const u = wrap(X, 48), v = wrap(Y, 48), pipe = (v === 12 && u > 6 && u < 30) || (u === 30 && v >= 12 && v < 36) || (v === 36 && u >= 30 && u < 42); if (!u || !v) return r[0]; if (pipe) return tone(g, 0.74, X, Y); if (Math.hypot(u - 6, v - 12) < 2.6 || Math.hypot(u - 42, v - 36) < 2.6) return tone(g, 0.86, X, Y); return tone(r, 0.52 + rough(X, Y, 1030) * 0.14 + (u === 1 || v === 1 ? 0.16 : u === 47 || v === 47 ? -0.14 : 0) + (u % 24 === 0 || v % 24 === 0 ? -0.12 : 0), X, Y, 0.3); });
  }, { glow: true });
  floor("hazard_floor", "Warning Stripes", (P, ox, oy) => {
    const y = ramp("#ecb82c"), k = ramp("#34323e");
    ground(P, ox, oy, (X, Y) => { const s = wrap(X + Y, 24), scuff = noise(X, Y, 6, 1035) > 0.72 ? -0.1 : 0; return tone(s < 12 ? y : k, 0.56 + rough(X, Y, 1036) * 0.2 + scuff + (s === 0 || s === 12 ? 0.08 : 0), X, Y, 0.4); });
  });
  floor("road", "Paved Road", earth("#5c5c66", 1040, { rough: 0.24, specks: 0.5 }));
  floor("road_line", "Road with Line", over(earth("#5c5c66", 1040, { rough: 0.24, specks: 0.5 }), (P) => { for (let x = 6; x < 42; x++) for (let y = 21; y < 27; y++) if (hash(x, y, 1042) > 0.1) P.put(x, y, tone(ramp("#ece6d0"), 0.62 + (hash(x >> 1, y, 1043) - 0.5) * 0.16, x, y)); }));
  floor("crosswalk", "Crosswalk", over(earth("#5c5c66", 1040, { rough: 0.24, specks: 0.5 }), (P) => { for (let i = 0; i < 3; i++) for (let x = i * 16 + 3; x < i * 16 + 13; x++) for (let y = 2; y < 46; y++) if (hash(x, y, 1045) > 0.08) P.put(x, y, tone(ramp("#ece8e0"), 0.62 + (hash(x >> 1, y >> 1, 1046) - 0.5) * 0.14, x, y)); }));
  floor("sidewalk", "Sidewalk", slabs("#b4b0ac", 24, 1050, { shift: 0, spread: 0.08, cracks: true, low: 0.36 }));
  for (const [key, name, base, trim, seed] of [["carpet_black", "Black Carpet", "#34303e", "#c8a24a", 1060], ["carpet_white", "Ivory Carpet", "#dcd2bc", "#b8863c", 1065], ["carpet_teal", "Teal Carpet", "#24788a", "#e8d090", 1070], ["carpet_rose", "Rose Carpet", "#d0708c", "#f4e0c0", 1075], ["carpet_orange", "Amber Carpet", "#c8702c", "#f4d890", 1080]])
    floor(key, name, weave(base, trim, seed), { cls: "carpet", border: trim, base });
  const steps = (key, name, color, seed) => floor(key, name, (P, ox, oy) => { const r = ramp(color); ground(P, ox, oy, (X, Y) => { const v = wrap(Y, 12); return tone(r, (v < 2 ? 0.86 : v < 7 ? 0.64 : v < 9 ? 0.36 : 0.22) + rough(X, Y, seed) * 0.18 + grain(X, Y, seed + 1) * 0.05, X, Y, 0.3); }); }, { cls: "stairs" });
  steps("stairs_marble", "Marble Steps", "#dcd8d6", 1090); steps("stairs_dark", "Dungeon Steps", "#5c6072", 1092); steps("stairs_sand", "Sandstone Steps", "#d0a868", 1094); steps("stairs_brick", "Brick Steps", "#ac6048", 1096);
  land("bridge_stone", "Stone Bridge", true, 0, stones("#a29c94", 12, 1100, { spread: 0.16, dome: 0.3, gap: "#5c5650", gapTone: 0.4, mortar: 1.2 }), { cls: "bridge", cat: "floor" });
  land("bridge_rope", "Rope Bridge", true, 0, planks("#b08a5a", 1105, { whole: true, wide: 12 }), { cls: "bridge", cat: "floor", across: planks("#b08a5a", 1105, { whole: true, wide: 12, up: true }) });

  // ---------- walls ----------
  const brick = (c, seed, o) => brickwork(c, 16, 8, 8, seed, Object.assign({ low: 0.44, spread: 0.26 }, o));
  wallTile("wall_brick_white", "White Brick Wall", brick("#e0dad0", 1200, { mortar: "#a8a098", spread: 0.12 }), "#c4bcb0");
  wallTile("wall_brick_dark", "Dark Brick Wall", brick("#5c4a54", 1205, { mortar: "#9a8c88" }), "#80747c");
  wallTile("wall_brick_yellow", "Yellow Brick Wall", brick("#d0a050", 1210, { mortar: "#8a7050" }), "#b88a44");
  wallTile("wall_brick_mossy", "Mossy Brick Wall", brick("#9a6450", 1215, { mortar: "#8a8a6c", moss: 0.36 }), "#a49a8c");
  wallTile("wall_cobble", "Cobblestone Wall", stones("#96928e", 12, 1220, { spread: 0.24, dome: 0.6, gap: "#5c5650", gapTone: 0.36, mortar: 1.6 }), "#b0aca6");
  wallTile("wall_stone_mossy", "Mossy Stone Wall", ashlar("#848a88", 1225, { moss: 0.42 }), "#9aa29a");
  wallTile("wall_ruined", "Crumbling Wall", over(ashlar("#8f8c8a", 1230), (P, ox, oy) => scatter(P, ox, oy, 24, 1232, 0.7, (x, y, a, b) => P.fill(poly([[x - 6 - a * 3, y], [x - 2, y - 5], [x + 5 + b * 3, y - 3], [x + 6, y + 4], [x - 3, y + 5]]), "#5e5458", { r: 2, t: -0.2, k: 0.4, e: 0.6 }))), "#a09c98");
  for (const [key, name, c, seed] of [["wall_plaster_white", "White Timber Wall", "#f0ece2", 1235], ["wall_plaster_blue", "Blue Timber Wall", "#8cb0c8", 1240], ["wall_plaster_green", "Green Timber Wall", "#a0bc8c", 1245], ["wall_plaster_rose", "Rose Timber Wall", "#e0a498", 1250]]) wallTile(key, name, plaster(c, seed), "#6a4630", { on: timber });
  wallTile("wall_adobe", "Adobe Wall", (P, ox, oy) => { plaster("#d89c68", 1255)(P, ox, oy); for (let x = 7; x < S; x += 16) P.fill(circ(x, 13, 2.6), "#7a4c30", { r: 2.6, e: 0.6 }); }, "#e4b484");
  wallTile("wall_barn", "Barn Wall", planks("#a83c30", 1260, { up: true, whole: true, wide: 8 }), "#ece4d8");
  wallTile("wall_boards_white", "White Board Wall", planks("#e2ddd2", 1265, { whole: true, wide: 8 }), "#c0b8ac");
  wallTile("wall_boards_blue", "Blue Board Wall", planks("#5c88a4", 1270, { whole: true, wide: 8 }), "#e4e0d4");
  wallTile("wall_bamboo", "Bamboo Wall", (P, ox, oy) => { const r = ramp("#b0a850"); ground(P, ox, oy, (X, Y) => { const u = wrap(X, 8), k = Math.floor(wrap(X, 192) / 8), j = wrap(Y + Math.floor(hash(k, 1, 1275) * 24), 24); return tone(r, 0.72 - Math.abs(u - 3) * 0.1 - (u === 7 ? 0.3 : 0) + (j === 0 ? -0.26 : j === 1 ? 0.16 : 0) + (hash(k, 2, 1276) - 0.5) * 0.16, X, Y, 0.3); }); }, "#7a5c30");
  wallTile("wall_palisade", "Palisade", (P, ox, oy) => { const r = ramp("#8c6238"); ground(P, ox, oy, (X, Y) => { const u = wrap(X, 12); return tone(r, 0.72 - Math.abs(u - 4.5) * 0.07 - (u === 11 ? 0.34 : 0) + (noise(X * 4, Y, 24, 1280) - 0.5) * 0.28, X, Y, 0.4); }); }, "#7b5230", { on(P, m) {
    if (m & N) return;
    for (let i = 0; i < 4; i++) for (let y = 0; y < 9; y++) for (const x of [i * 12, i * 12 + 11]) P.bar(x === i * 12 ? x : x - Math.max(0, 5 - y), y, Math.max(0, 6 - y), 1, INK, 0.8);
  } });
  wallTile("wall_paper", "Paper Screen Wall", (P, ox, oy) => { const r = ramp("#f0e8d4"), w = ramp("#5c3c2c"); ground(P, ox, oy, (X, Y) => { const u = wrap(X, 16), v = wrap(Y, 16); if (u < 2 || v < 2) return w[u === 0 || v === 0 ? 5 : 2]; return tone(r, 0.72 + rough(X, Y, 1285) * 0.1 - (u === 2 || v === 2 ? 0.12 : 0), X, Y, 0.3); }); }, "#5c3c2c");
  const striped = (a, b, seed) => (P, ox, oy) => { const p = ramp(a), q = ramp(b); ground(P, ox, oy, (X, Y) => { const u = wrap(X, 12); return tone(u < 6 ? p : q, 0.62 + rough(X, Y, seed) * 0.1 + (u === 0 || u === 6 ? -0.06 : 0), X, Y, 0.3); }); };
  wallTile("wallpaper_green", "Striped Wallpaper", striped("#8cb090", "#c4d4b4", 1290), "#7a5232");
  wallTile("wallpaper_red", "Royal Wallpaper", over(striped("#8c2c3c", "#9c3646", 1295), (P) => { for (const [x, y] of [[12, 16], [36, 16], [24, 30], [0, 30], [48, 30]]) { P.fill(poly([[x, y - 5], [x + 3, y], [x, y + 5], [x - 3, y]]), "#d8a848", { r: 2, e: 0.2 }); } }), "#c8963c");
  wallTile("wallpaper_flower", "Flowery Wallpaper", over(plaster("#e8dcc4", 1300), (P, ox, oy) => { for (const [x, y] of [[10, 16], [34, 16], [22, 32], [46, 32], [-2, 32]]) { P.fill(ell(x - 3, y + 3, 3, 1.4, 0.6), "#7aa070", { r: 2, e: 0 }); P.fill(ell(x + 3, y + 3, 3, 1.4, -0.6), "#7aa070", { r: 2, e: 0 }); flower(P, x, y, (ox + oy + x) % 3 ? "#d8708c" : "#6c8cc8", true); } }), "#8a5c3c");
  wallTile("wall_panel", "Wood Panel Wall", (P, ox, oy) => { planks("#8a5432", 1305, { up: true, whole: true, wide: 24 })(P, ox, oy); for (const x of [4, 28]) { P.fill(rect(x, 14, 16, 22, 1), "#9c6440", { r: 2, e: 0.5 }); P.fill(rect(x + 3, 17, 10, 16, 1), "#7a4a2c", { r: 2, k: 0.4, e: 0.5 }); } }, "#6e4226");
  wallTile("wall_bath", "Tiled Wall", brickwork("#cfe6ec", 8, 8, 0, 1310, { mortar: "#7ca8ba", low: 0.5, spread: 0.14, odd: "#5cacc8" }), "#9cc8d8", { shiny: true });
  wallTile("wall_temple", "Temple Wall", over(ashlar("#d4ac6c", 1315, { spread: 0.12 }), (P, ox) => {
    const r = ramp("#9c6c38"), k = Math.floor(ox / S);
    P.bar(0, 13, S, 1, r[3]); P.bar(0, 33, S, 1, r[3]);
    const glyphs = [[[0, 2, 7, 1], [3, 2, 1, 11], [0, 12, 7, 1]], [[0, 5, 8, 1], [1, 3, 6, 1], [1, 7, 6, 1], [3, 4, 2, 4], [2, 10, 5, 1]], [[1, 2, 5, 5], [3, 7, 1, 6], [0, 9, 7, 1]], [[0, 3, 7, 1], [0, 6, 7, 1], [0, 9, 7, 1], [0, 12, 7, 1]]];
    for (let i = 0; i < 4; i++) for (const [x, y, w, h] of glyphs[(i + k) % 4]) { P.bar(2 + i * 12 + x, 16 + y, w, h, r[2]); P.bar(2 + i * 12 + x, 17 + y + h - 1, w, 1, [255, 232, 180], 0.4); }
  }), "#dcb87e");
  wallTile("wall_obsidian", "Obsidian Wall", brickwork("#40365a", 24, 16, 12, 1320, { spread: 0.26, mortar: "#b85ae0", low: 0.4 }), "#5a4c7c", { shiny: true, glow: true });
  wallTile("wall_gold", "Golden Wall", ashlar("#dca83c", 1325, { spread: 0.14, mortar: "#8a5a24", cracks: false }), "#f0c860", { shiny: true });
  wallTile("wall_metal", "Metal Wall", (P, ox, oy) => { const r = ramp("#7c8698"); ground(P, ox, oy, (X, Y) => { const u = wrap(X, 24), v = wrap(Y, 24); if (!u || !v) return r[1]; if ((u === 4 || u === 20) && (v === 4 || v === 20)) return r[7]; if ((u === 5 || u === 21) && (v === 5 || v === 21)) return r[1]; return tone(r, 0.54 + rough(X, Y, 1330) * 0.2 + (u === 1 || v === 1 ? 0.16 : u === 23 || v === 23 ? -0.14 : 0), X, Y, 0.3); }); }, "#98a2b4", { shiny: true });
  wallTile("wall_machine", "Machine Wall", (P, ox, oy) => { const r = ramp("#454e64"), g = ramp("#48d8e8"); ground(P, ox, oy, (X, Y) => { const u = wrap(X, 48), v = wrap(Y, 16); if (!v || u % 24 === 0) return r[0]; if (Math.floor(wrap(Y, 48) / 16) === 1 && u > 8 && u < 20 && v > 5 && v < 11) return tone(g, 0.6 + ((X + Y) & 1 ? 0.14 : 0), X, Y); if (Math.floor(wrap(Y, 48) / 16) === 1 && u > 28 && u < 44 && v % 4 === 2) return r[1]; return tone(r, 0.54 + rough(X, Y, 1335) * 0.14 + (v === 1 ? 0.18 : v === 15 ? -0.12 : 0), X, Y, 0.3); }); }, "#6c7890", { glow: true });
  wallTile("wall_crystal", "Crystal Wall", (P, ox, oy) => { const r = ramp("#8a6ae0"); ground(P, ox, oy, (X, Y) => { const c = cells(X, wrap(Y * 0.5, 192), 16, 1340, 0.95), f = c.f2 - c.f1; return tone(r, 0.5 + (c.dx < 0 ? 0.2 : -0.1) + (c.id - 0.5) * 0.24 + (f < 1.1 ? 0.3 : 0), X, Y, 0.3); }); }, "#c4a8ff", { shiny: true, glow: true });
  wallTile("wall_bone", "Bone Wall", over(plaster("#6a5c60", 1345), (P) => { for (let y = 12; y < 40; y += 9) for (let x = (y % 2) * 6 + 2; x < 50; x += 12) { P.fill(circ(x, y, 4.6), "#e0d8c0", { r: 4, e: 0.7 }); P.bar(x - 3, y, 2, 2, INK, 0.9); P.bar(x + 1, y, 2, 2, INK, 0.9); P.bar(x - 1, y + 3, 3, 1, INK, 0.5); } }), "#d4ccb4");
  wallTile("wall_snowy", "Snowy Log Wall", over(logs, (P, ox) => { const r = ramp("#e8f1f8"); for (let row = 0; row < 4; row++) for (let x = 0; x < S; x++) { const d = 2 + Math.round(noise(ox + x, row * 24, 6, 1350) * 3); for (let i = 0; i < d; i++) P.put(x, row * 12 + i, r[i ? 6 : 7]); P.tint(x, row * 12 + d, INK, 0.3); } }), "#e4eef6");
  wallTile("wall_hedge", "Ivy Wall", over(ashlar("#8b8d98", 305), (P, ox, oy) => { scatter(P, ox, oy, 6, 1355, 0.86, (x, y, a, b) => P.fill(ell(x, y, 3.4, 2.6, a * 3), b < 0.7 ? "#4f8a3c" : "#74a84a", { r: 2.6, e: 0.45 })); }), "#a3a5b0");

  // ---------- windows ----------
  const WHITE = plaster("#f0ece2", 1235), CASTLE = ashlar("#767c90", 315, { spread: 0.16 }), RED = brickwork("#a95c48", 16, 8, 8, 300, { mortar: "#b5a08c", low: 0.44, spread: 0.32 }), STONE = ashlar("#8b8d98", 305), DUNGEON = brickwork("#565a6c", 24, 12, 12, 320, { spread: 0.3, cracks: true, moss: 0.3 });
  const windowTile = (key, name, base, frame, o) => { K.joined(key, "wall", windowOn(base, frame, o), o); EXTRA.push([key, name, false]); };
  windowTile("window_brick", "Brick Wall Window", RED, "#e4ddd0");
  windowTile("window_log", "Log Wall Window", logs, "#7b5230");
  windowTile("window_barn", "Barn Window", planks("#a83c30", 1260, { up: true, whole: true, wide: 8 }), "#ece4d8", { glass: "#4a3a44" });
  windowTile("window_white", "White Wall Window", WHITE, "#4f7aa8");
  windowTile("window_brick_lit", "Lit Brick Window", RED, "#e4ddd0", { glass: "#ffd772", glow: true });
  windowTile("window_log_lit", "Lit Log Window", logs, "#7b5230", { glass: "#ffd772", glow: true });
  windowTile("window_stone_lit", "Lit Stone Window", STONE, "#a3a5b0", { glass: "#ffd772", glow: true });
  onWall("window_shutters", "Shuttered Window", WHITE, "#6a4630", (P) => {
    P.fill(rect(15, 11, 18, 26, 1), "#e4ddd0", { r: 2, e: 0.5 }); P.fill(rect(17, 13, 14, 22, 1), "#7fc4e4", { flat: true, e: 0.6, tex: (x, y) => (y - 13) * -0.008 + (wrap(x + y, 20) < 4 ? 0.22 : 0) }); P.bar(23, 13, 2, 22, "#cfc6b6"); P.bar(17, 23, 14, 2, "#cfc6b6");
    for (const x of [5, 33]) P.fill(rect(x, 11, 10, 26, 1), "#3f8a72", { r: 2, e: 0.5, tex: (q, y) => (y % 4 === 0 ? -0.2 : 0) });
  });
  onWall("window_flowers", "Window with Flower Box", WHITE, "#6a4630", (P) => {
    P.fill(rect(10, 7, 28, 25, 1), "#7b5230", { r: 2, e: 0.5 }); P.fill(rect(13, 10, 22, 19, 1), "#7fc4e4", { flat: true, e: 0.6, tex: (x, y) => (wrap(x + y, 20) < 4 ? 0.22 : 0) }); P.bar(23, 10, 2, 19, "#6a4630");
    P.fill(rect(7, 33, 34, 7, 1), "#a8623c", { r: 2 }); for (let i = 0; i < 7; i++) { P.fill(circ(10 + i * 4.7, 32, 3), "#5a9a42", { r: 3, e: 0.3 }); flower(P, 10 + Math.round(i * 4.7), 30 + (i % 2), rainbow[i % 6], true); }
  });
  onWall("window_stained", "Stained Glass Window", CASTLE, "#9aa0b4", (P) => {
    const glass = uni(circ(24, 17, 11), rect(13, 17, 22, 22)); P.fill(uni(circ(24, 17, 14), rect(10, 17, 28, 25)), "#a8acc0", { r: 2, e: 0.6 });
    P.fill(glass, "#6fb0e0", { flat: true, e: 0.7 }); const c = ["#e0485c", "#f0b83c", "#4aa86c", "#5a7ae0", "#b06ad8"].map(ramp);
    for (let y = 5; y < 40; y++) for (let x = 12; x < 36; x++) if (glass.f(x + 0.5, y + 0.5) < 0) { const q = cells(x + 4, y + 9, 8, 1360, 0.9); P.put(x, y, q.f2 - q.f1 < 1 ? [40, 34, 52] : tone(c[Math.floor(q.id * 5)], 0.68 + (24 - y) * 0.006, x, y)); }
  }, { glow: true });
  onWall("window_round", "Round Window", WHITE, "#6a4630", (P) => { P.fill(circ(24, 24, 14), "#7b5230", { r: 3, e: 0.6 }); P.fill(circ(24, 24, 10.6), "#7fc4e4", { flat: true, e: 0.7, tex: (x, y) => (wrap(x + y, 20) < 4 ? 0.22 : 0) }); P.bar(23, 13, 2, 22, "#7b5230"); P.bar(13, 23, 22, 2, "#7b5230"); });
  onWall("window_arrow", "Arrow Slit", CASTLE, "#9aa0b4", (P) => { P.fill(uni(rect(19, 9, 10, 30, 2), rect(13, 19, 22, 10, 2)), "#9aa0b4", { r: 2, e: 0.5 }); P.fill(uni(rect(22, 12, 4, 24, 1), rect(16, 22, 16, 4, 1)), "#1c1828", { flat: true, t: -0.2, e: 0.5 }); });
  onWall("window_bars", "Barred Window", DUNGEON, "#6a6e82", (P) => { P.fill(rect(11, 12, 26, 22, 1), "#7a7e92", { r: 2, e: 0.6 }); P.fill(rect(14, 15, 20, 16), "#1a1626", { flat: true, t: -0.2, e: 0.6 }); for (const x of [17, 22, 27, 32]) P.fill(rect(x, 14, 2, 18), "#8a90a4", { r: 1.4, e: 0.4 }); });
  onWall("window_shoji", "Lit Paper Window", (P, ox, oy) => defs.wall_paper.paint(P, 15, ox, oy), "#5c3c2c", (P) => { P.fill(circ(24, 24, 15), "#5c3c2c", { r: 2, e: 0.5 }); P.fill(circ(24, 24, 12.4), "#ffdf94", { flat: true, e: 0.5, t: 0.08 }); for (const d of [-6, 0, 6]) { P.bar(23 + d, 13, 1, 22, "#5c3c2c", 0.85); P.bar(13, 23 + d, 22, 1, "#5c3c2c", 0.85); } }, { glow: true });

  // ---------- things that hang on walls ----------
  /* Painted on their own layer (or on a 3D piece) these hang on whatever wall is
     behind them; alone they bring a plain stone wall. */
  const hang = (key, name, fixture, o) => onWall(key, name, (o && o.base) || STONE, "#a3a5b0", fixture, o);
  const clothBanner = (c, mark, shape) => (P) => { P.fill(cap(12, 8, 36, 8, 1.4), "#d2a23e", { r: 2 }); P.fill(poly(shape || [[14, 9], [34, 9], [34, 40], [24, 33], [14, 40]]), c, { r: 3, tex: (x) => Math.sin(x * 0.8) * 0.07 }); mark(P); };
  hang("banner_blue", "Blue Banner", clothBanner("#3460a8", (P) => P.fill(cut(circ(24, 21, 7), circ(27, 19, 6)), "#f0e2b0", { r: 2 })));
  hang("banner_green", "Green Banner", clothBanner("#3a7a4c", (P) => { P.fill(poly([[24, 12], [30, 21], [26, 21], [30, 28], [18, 28], [22, 21], [18, 21]]), "#f0d880", { r: 2 }); P.bar(23, 28, 2, 3, "#f0d880"); }, [[14, 9], [34, 9], [34, 34], [24, 41], [14, 34]]));
  hang("banner_black", "Skull Banner", clothBanner("#34303c", (P) => { P.fill(uni(circ(24, 20, 6), rect(21, 24, 6, 5, 1)), "#ece4d0", { r: 3 }); P.bar(21, 19, 2, 3, INK); P.bar(25, 19, 2, 3, INK); }, [[14, 9], [34, 9], [34, 38], [29, 33], [24, 39], [19, 33], [14, 38]]));
  hang("tapestry", "Tapestry", (P) => { P.fill(cap(6, 7, 42, 7, 1.6), "#8a5a34", { r: 2 }); P.fill(rect(8, 8, 32, 32), "#7c3448", { r: 2, tex: (x, y) => ((x + y) % 2 ? 0.04 : -0.04) }); P.fill(cut(rect(10, 10, 28, 28), rect(12, 12, 24, 24)), "#dcb04c", { flat: true, e: 0 }); P.fill(poly([[13, 34], [20, 22], [25, 28], [30, 20], [35, 34]]), "#4c7a8c", { flat: true, e: 0.2 }); P.fill(circ(29, 17, 3), "#f4d878", { flat: true, e: 0.2 }); for (let x = 9; x < 40; x += 3) P.bar(x, 40, 1, 3, "#dcb04c"); });
  hang("wall_shield", "Shield on Wall", (P) => { for (const s of [-1, 1]) { P.fill(cap(24 - s * 14, 36, 24 + s * 13, 10, 1.3), "#ccd6e2", { r: 2 }); P.fill(cap(24 - s * 15, 31, 24 - s * 9, 36, 1.4), "#d8a83e", { r: 2 }); } P.fill(poly([[14, 13], [24, 10], [34, 13], [33, 26], [24, 37], [15, 26]], 1), "#c8ccd8", { r: 3 }); P.fill(poly([[17, 15], [24, 13], [31, 15], [30, 25], [24, 33], [18, 25]]), "#3a62a4", { r: 4 }); P.bar(23, 13, 2, 20, "#f0c860"); P.bar(17, 20, 14, 2, "#f0c860"); });
  hang("painting", "Landscape Painting", (P) => { P.fill(rect(6, 9, 36, 27, 1), "#cf9c38", { r: 3 }); P.fill(rect(10, 13, 28, 19), "#8cc4e8", { flat: true, e: 0.7 }); P.fill(poly([[10, 28], [18, 18], [25, 25], [31, 19], [38, 28], [38, 32], [10, 32]]), "#6f90a4", { flat: true, e: 0 }); P.fill(rect(10, 27, 28, 5), "#5c9a48", { flat: true, e: 0 }); P.fill(circ(33, 16, 2), "#fff0a8", { flat: true, e: 0 }); });
  hang("portrait", "Portrait", (P) => { P.fill(ell(24, 23, 14, 17), "#cf9c38", { r: 3 }); P.fill(ell(24, 23, 10.4, 13.4), "#4a5c54", { flat: true, e: 0.7 }); const inside = (x, y) => ell(24, 23, 10, 13).f(x + 0.5, y + 0.5) < 0; P.fill(ell(24, 37, 10, 9), "#7c3448", { r: 5, clip: inside }); P.fill(circ(24, 21, 5.4), "#ecc09a", { r: 5, clip: inside }); P.fill(uni(ell(24, 16, 6.4, 3.6), rect(17, 16, 3, 8), rect(28, 16, 3, 8)), "#6a4028", { r: 3, clip: inside }); P.bar(22, 21, 1, 2, INK); P.bar(26, 21, 1, 2, INK); });
  hang("wall_clock", "Wall Clock", (P) => { P.fill(circ(24, 22, 13), "#8a5530", { r: 3 }); P.fill(circ(24, 22, 10), "#f6eeda", { r: 1.6, e: 0.5 }); for (let i = 0; i < 12; i++) P.put(24 + Math.cos(i * 0.5236) * 8.4, 22 + Math.sin(i * 0.5236) * 8.4, INK); P.line(24, 22, 24, 15, INK); P.line(24, 22, 28, 24, INK); P.fill(circ(24, 22, 1.4), "#d8a83e", { r: 1.4 }); });
  hang("wall_mirror", "Wall Mirror", (P) => { P.fill(ell(24, 23, 13, 16), "#d8a83e", { r: 3 }); P.fill(ell(24, 23, 9.8, 12.8), "#b4dcec", { flat: true, e: 0.6, tex: (x, y) => ((x + y) % 24 < 5 ? 0.24 : 0) }); }, { shiny: true });
  hang("trophy", "Antler Trophy", (P) => { P.fill(ell(24, 28, 8, 10), "#7a4c2c", { r: 3 }); P.fill(melt(2, ell(24, 24, 5, 6), ell(24, 31, 3.4, 4)), "#b07c4c", { r: 5 }); P.fill(circ(24, 34, 1.6), "#2c1c20", { r: 1.6 }); P.bar(21, 24, 1, 2, INK); P.bar(26, 24, 1, 2, INK); for (const s of [-1, 1]) { P.fill(curve(24 + s * 3, 19, 24 + s * 15, 19, 24 + s * 14, 7, 1.5, 0.8), "#e4d8b8", { r: 2 }); P.fill(cap(24 + s * 9, 17, 24 + s * 8, 9, 1, 0.6), "#e4d8b8", { r: 2 }); P.fill(cap(24 + s * 13, 14, 24 + s * 18, 10, 1, 0.6), "#e4d8b8", { r: 2 }); } });
  hang("wall_shelf", "Wall Shelf", (P) => { P.fill(rect(5, 29, 38, 4, 1), "#a87244", { r: 2 }); for (const x of [9, 36]) P.fill(poly([[x, 33], [x + 3, 33], [x + 3, 38]]), "#7d5230", { r: 1.6 }); P.fill(ell(12, 24, 4, 5), "#4f8f9c", { r: 4 }); P.bar(11, 17, 3, 3, "#e8dcc0"); [["#b0463c", 9], ["#d2a544", 11], ["#3f62a4", 8], ["#3f7f56", 10]].forEach(([c, h], i) => P.fill(rect(19 + i * 3.4, 29 - h, 3.2, h), c, { r: 1.4 })); P.fill(rect(35, 23, 6, 6, 1), "#c9744a", { r: 2 }); P.fill(circ(38, 20, 3.6), "#5fa24a", { r: 3 }); });
  hang("wall_map", "Wall Map", (P) => { P.fill(poly([[6, 10], [20, 12], [30, 9], [42, 11], [42, 36], [30, 34], [19, 37], [6, 35]]), "#e8d4a0", { r: 2, tex: (x, y) => (noise(x, y, 6, 1370) - 0.5) * 0.1 }); P.fill(melt(2, ell(18, 21, 7, 5), ell(25, 25, 6, 4)), "#8cae6c", { flat: true, e: 0.3 }); P.fill(ell(35, 18, 3, 3), "#8cae6c", { flat: true, e: 0.3 }); for (let i = 0; i < 6; i++) P.bar(17 + i * 3, 27 - Math.round(Math.sin(i) * 2), 2, 1, "#b8382c"); P.line(33, 27, 37, 31, "#b8382c"); P.line(37, 27, 33, 31, "#b8382c"); });
  hang("wall_lantern", "Wall Lantern", (P) => { P.fill(cap(24, 10, 33, 10, 1.3), "#4d5264", { r: 2 }); P.fill(rect(31, 6, 4, 9, 1), "#4d5264", { r: 2 }); P.bar(24, 10, 1, 5, "#4d5264"); P.fill(poly([[18, 18], [24, 13], [30, 18]]), "#4d5264", { r: 2 }); P.fill(rect(19, 18, 10, 13, 1), "#ffdc7a", { flat: true, t: 0.14, e: 0.6 }); P.bar(23, 18, 1, 13, "#4d5264"); P.fill(rect(18, 30, 12, 3, 1), "#4d5264", { r: 2 }); P.glow(24, 24, 18, "#ffd070", 0.34); }, { glow: true });
  hang("paper_lantern", "Paper Lantern", (P) => { P.bar(23, 2, 1, 9, "#4a3428"); P.fill(rect(19, 10, 10, 3, 1), "#4a3428", { r: 1.6 }); P.fill(ell(24, 23, 10, 11), "#e8503c", { r: 9, t: 0.08, tex: (x, y) => (y % 4 === 0 ? -0.12 : 0) }); P.fill(rect(19, 33, 10, 3, 1), "#4a3428", { r: 1.6 }); P.bar(23, 36, 2, 6, "#e8b848"); P.glow(24, 23, 18, "#ff9a60", 0.3); }, { glow: true });
  hang("wall_vines", "Climbing Ivy", (P) => { for (const [x, l, k] of [[6, 44, 3], [16, 32, -2], [27, 46, 2], [38, 36, -3]]) { P.fill(curve(x, -2, x + k * 2, l / 2, x - k, l, 1, 0.6), "#4a6a34", { r: 1.2, e: 0.3 }); for (let y = 1; y < l; y += 5) { const s = (y / 5) & 1 ? 1 : -1; P.fill(ell(x + s * 3 + k * 0.4, y + 2, 3.4, 2.6, s * 0.6), y % 3 ? "#5a9a42" : "#74b04c", { r: 2.6, e: 0.45 }); } } });
  hang("wall_crack", "Wall Crack", (P) => { let x = 18, y = 6; const pts = [[x, y], [25, 13], [20, 20], [28, 27], [23, 34], [30, 42]]; for (let i = 1; i < pts.length; i++) P.fill(cap(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 1.2, i === 5 ? 0.5 : 1.6), "#1c1626", { flat: true, t: -0.3, e: 0.5 }); P.fill(cap(28, 27, 37, 23, 1, 0.4), "#1c1626", { flat: true, t: -0.3, e: 0.4 }); P.fill(cap(20, 20, 11, 24, 1, 0.4), "#1c1626", { flat: true, t: -0.3, e: 0.4 }); });
  hang("wall_chains", "Chains on Wall", (P) => { for (const x of [14, 33]) { P.fill(circ(x, 9, 3), "#5a5f70", { r: 2 }); for (let i = 0; i < 6; i++) P.fill(cut(ell(x, 13 + i * 4, i & 1 ? 1.4 : 2.4, 2.8), ell(x, 13 + i * 4, 0.7, 1.3)), "#9298a8", { r: 1.4 }); P.fill(cut(circ(x, 39, 4.4), circ(x, 39, 2.6)), "#767c8c", { r: 2 }); } }, { base: DUNGEON });
  hang("wall_pipes", "Pipes", (P) => { for (const [y, c] of [[14, "#b4704a"], [28, "#7c8698"]]) { P.fill(rect(-2, y, 52, 7, 2), c, { r: 4 }); for (const x of [8, 34]) P.fill(rect(x, y - 1.5, 5, 10, 1), c, { r: 2, t: 0.08 }); } P.fill(rect(20, 14, 7, 36, 2), "#b4704a", { r: 4, t: -0.04 }); P.fill(cut(circ(23.5, 24, 5.4), circ(23.5, 24, 3)), "#c83c34", { r: 2 }); }, { base: (P, ox, oy) => defs.wall_metal.paint(P, 15, ox, oy) });
  hang("wall_lever", "Wall Lever", (P) => { P.fill(rect(17, 18, 14, 18, 2), "#5a5f70", { r: 3 }); P.fill(rect(22, 21, 4, 12, 1), "#201a2a", { flat: true, t: -0.2, e: 0.4 }); P.fill(cap(24, 28, 33, 12, 1.8), "#a87244", { r: 2 }); P.fill(circ(34, 11, 3.4), "#d8483c", { r: 3 }); });
  hang("wall_fountain", "Lion Fountain", (P) => { P.fill(circ(24, 16, 10), "#b89858", { r: 4, tex: (x, y) => (Math.sin(Math.atan2(y - 16, x - 24) * 10) > 0 ? 0.08 : -0.08) }); P.fill(circ(24, 17, 6.4), "#dcbc78", { r: 5 }); P.bar(21, 15, 2, 2, INK); P.bar(26, 15, 2, 2, INK); P.fill(ell(24, 21, 2, 1.6), "#2c1c20", { flat: true }); for (let y = 22; y < 37; y++) { P.bar(23, y, 3, 1, y % 3 ? "#8cd0ee" : "#dcf4fc"); } P.fill(poly([[9, 34], [39, 34], [34, 44], [14, 44]]), "#a8a6b2", { r: 4 }); P.fill(ell(24, 35, 13, 2.6), "#5cb0dc", { flat: true, e: 0.5 }); });
  const shopSign = (key, name, mark) => hang(key, name, (P) => { P.fill(rect(6, 7, 36, 3, 1), "#4a4654", { r: 1.6 }); for (const x of [12, 34]) P.bar(x, 10, 1, 5, "#8a8c98"); P.fill(rect(8, 14, 32, 23, 3), "#8a5a34", { r: 3 }); P.fill(rect(11, 17, 26, 17, 2), "#e8d4a4", { r: 1.6, e: 0.4 }); mark(P); }, { base: WHITE });
  shopSign("shop_inn", "Inn Sign", (P) => { P.fill(rect(15, 27, 19, 4, 1), "#8a5530", { r: 1.6 }); P.fill(rect(15, 20, 3, 13, 1), "#8a5530", { r: 1.6 }); P.fill(rect(19, 24, 6, 4, 1), "#ffffff", { r: 1.6 }); P.fill(rect(24, 25, 10, 4, 1), "#c03c4a", { r: 1.6 }); });
  shopSign("shop_weapons", "Weapon Shop Sign", (P) => { P.fill(cap(17, 31, 31, 20, 1.5), "#9aa8bc", { r: 1.6 }); P.fill(cap(31, 31, 17, 20, 1.5), "#9aa8bc", { r: 1.6 }); for (const s of [-1, 1]) P.fill(cap(24 + s * 8, 26.4, 24 + s * 4.6, 31, 1.1), "#c88c2c", { r: 1.6 }); });
  shopSign("shop_potions", "Potion Shop Sign", (P) => { P.fill(rect(22, 18, 4, 6), "#c8dce4", { r: 1.6 }); P.fill(circ(24, 28, 5.4), "#d0487c", { r: 5 }); P.bar(22, 17, 4, 2, "#8a5530"); P.put(22, 26, [255, 230, 240]); });
  shopSign("shop_armor", "Armor Shop Sign", (P) => { P.fill(poly([[17, 19], [24, 17.4], [31, 19], [30, 27], [24, 33], [18, 27]]), "#3a62a4", { r: 3 }); P.bar(23, 18, 2, 14, "#f0d070"); });
  shopSign("shop_food", "Bakery Sign", (P) => { P.fill(ell(24, 26, 9, 5), "#d89848", { r: 5 }); for (const x of [19, 24, 29]) P.fill(cap(x - 1, 27.4, x + 1, 23.6, 0.8), "#f4d090", { flat: true, e: 0 }); });
  shopSign("shop_magic", "Magic Shop Sign", (P) => { const p = []; for (let i = 0; i < 10; i++) { const a = i * 0.6283 - 1.57, r = i & 1 ? 3 : 7.4; p.push([24 + Math.cos(a) * r, 26 + Math.sin(a) * r]); } P.fill(poly(p), "#8a5ad0", { r: 3 }); });
  K.joined("torch_brick", "wall", torchOn(RED, "#b9ab9a"), { glow: true }); EXTRA.push(["torch_brick", "Brick Wall Torch", false]);
  hang("torch_blue", "Blue Flame Torch", (P) => { P.fill(rect(21, 27, 6, 3, 1), "#4a4652", { r: 2 }); P.fill(cap(24, 24, 24, 37, 2.2, 1.4), "#7b5230", { r: 2 }); P.fill(rect(20, 21, 8, 4, 1), "#5a5664", { r: 2 }); blueFlame(P, 24, 15, 1.1); }, { base: DUNGEON, glow: true });
  function blueFlame(P, x, y, s) {
    P.glow(x, y, 15 * s, "#5aa8ff", 0.4);
    P.fill(melt(2, circ(x, y + 2 * s, 3.6 * s), cap(x, y, x + 0.6, y - 7 * s, 2.6 * s, 0.3)), "#3a78f0", { flat: true, e: 0 });
    P.fill(melt(2, circ(x, y + 2.6 * s, 2.4 * s), cap(x, y + 1, x, y - 4 * s, 1.6 * s, 0.3)), "#7ad0ff", { flat: true, t: 0.08, e: 0 });
    P.fill(circ(x, y + 3 * s, 1.3 * s), "#eafcff", { flat: true, t: 0.2, e: 0 });
  }
  K.blueFlame = blueFlame;

  // ---------- cliffs and caves ----------
  const cliff = (rock, top, seed) => (P, m, ox, oy) => {
    const r = ramp(rock), g = ramp(top);
    ground(P, ox, oy, (X, Y) => { const c = cells(X, wrap(Y * 0.6, 192), 16, seed, 0.95), f = c.f2 - c.f1; return tone(r, 0.52 + (c.id - 0.5) * 0.26 - c.dx / 36 - c.dy / 34 + (f < 1.4 ? -0.3 : 0) + rough(X, Y, seed + 1) * 0.26, X, Y, 0.5); });
    if (!(m & N)) for (let x = 0; x < S; x++) { const d = 7 + Math.round(noise(ox + x, 0, 6, seed + 2) * 6); for (let y = 0; y < d; y++) P.put(x, y, tone(g, 0.72 - y * 0.03 + grain(x, y, 3) * 0.1, x, y, 0.4)); P.put(x, d, g[1]); P.tint(x, d + 1, INK, 0.4); P.tint(x, d + 2, INK, 0.25); }
    if (!(m & SO)) { P.bar(0, 42, S, 3, INK, 0.2); P.bar(0, 45, S, 3, INK, 0.42); }
    if (!(m & W)) { P.bar(0, 0, 1, S, INK, 0.7); P.bar(1, 0, 2, S, [255, 236, 190], 0.22); }
    if (!(m & E)) { P.bar(47, 0, 1, S, INK, 0.7); P.bar(43, 0, 4, S, INK, 0.28); }
  };
  const layered = (P, m, ox, oy) => {
    const c = ["#c8683c", "#e09858", "#b4502c", "#d8844c"].map(ramp);
    ground(P, ox, oy, (X, Y) => { const v = Y + noise(X, Y, 48, 1400) * 8, k = Math.floor(wrap(v, 48) / 12); return tone(c[k], 0.54 + (wrap(v, 12) < 1.4 ? 0.16 : wrap(v, 12) > 10.4 ? -0.18 : 0) + (noise(X * 2, Y, 12, 1401) - 0.5) * 0.24, X, Y, 0.4); });
    if (!(m & N)) { P.bar(0, 0, S, 2, [255, 226, 170], 0.5); P.bar(0, 2, S, 2, [255, 226, 170], 0.22); }
    if (!(m & SO)) { P.bar(0, 42, S, 3, INK, 0.2); P.bar(0, 45, S, 3, INK, 0.42); }
    if (!(m & W)) { P.bar(0, 0, 1, S, INK, 0.7); P.bar(1, 0, 2, S, [255, 236, 190], 0.22); }
    if (!(m & E)) { P.bar(47, 0, 1, S, INK, 0.7); P.bar(43, 0, 4, S, INK, 0.28); }
  };
  joined("cliff_gray", "Gray Cliff", "cliff", cliff("#8a8a92", "#5b9a40", 1405));
  joined("cliff_snow", "Snow Cliff", "cliff", cliff("#7a86a0", "#e8f1f8", 1410));
  joined("cliff_sand", "Desert Cliff", "cliff", cliff("#cf9c5c", "#e4c480", 1415));
  joined("cliff_autumn", "Autumn Cliff", "cliff", cliff("#8c6248", "#c88c34", 1420));
  joined("cliff_dark", "Blighted Cliff", "cliff", cliff("#5a4c66", "#6a5a74", 1425));
  joined("cliff_mesa", "Red Canyon Wall", "cliff", layered);
  joined("cavewall_moss", "Mossy Cave Wall", "cavewall", (P, m, ox, oy) => { caveRock("#5c6258", 1430)(P, m, ox, oy); moss(P, ox, oy, 1431, 0.44); });
  joined("cavewall_sand", "Sandy Cave Wall", "cavewall", caveRock("#a87c50", 1435));
  joined("cavewall_crystal", "Crystal Cave Wall", "cavewall", (P, m, ox, oy) => { caveRock("#4c4470", 1440)(P, m, ox, oy); scatter(P, ox, oy, 16, 1441, 0.55, (x, y, a, b) => K.shard(P, x, y + 4, 2.4, 7 + a * 6, (b - 0.5) * 5, b < 0.5 ? "#b070f0" : "#58b8ea")); }, { glow: true });
  joined("cavewall_lava", "Lava Cave Wall", "cavewall", (P, m, ox, oy) => { caveRock("#4a3a44", 1445)(P, m, ox, oy); const h = ramp("#f0702c"); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = cells(ox + x, oy + y, 24, 1445, 0.95); if (c.f2 - c.f1 < 1.3 && noise(ox + x, oy + y, 24, 1446) > 0.26) P.put(x, y, tone(h, 0.72, x, y)); } }, { glow: true });

  // ---------- roofs ----------
  for (const [key, name, c, seed, o] of [
    ["roof_orange", "Terracotta Roof", "#d07a3c", 1500], ["roof_purple", "Purple Roof", "#7a4f9c", 1502], ["roof_teal", "Teal Roof", "#2f8a8c", 1504], ["roof_black", "Black Roof", "#45424e", 1506], ["roof_pink", "Pink Roof", "#d87c98", 1508],
    ["roof_white", "White Roof", "#d8d8dc", 1510], ["roof_copper", "Old Copper Roof", "#5fae94", 1512, { flat: true, w: 16, h: 12, trim: "#b4704a" }], ["roof_shingle_red", "Red Shingle Roof", "#a84a3c", 1514, { flat: true, w: 12, h: 8 }], ["roof_shingle_green", "Green Shingle Roof", "#5a7a48", 1516, { flat: true, w: 12, h: 8 }], ["roof_palm", "Palm Leaf Roof", "#8c9a48", 1518, { thatch: true, trim: "#7a6030" }],
  ]) joined(key, name, "roof", roof(c, seed, o));
  joined("roof_tin", "Tin Roof", "roof", (P, m, ox, oy) => { roof("#9aa4b0", 1520)(P, m, ox, oy); const r = ramp("#9aa4b0"), y0 = m & N ? 0 : 8, y1 = m & SO ? 48 : 41, x0 = m & W ? 0 : 5, x1 = m & E ? 48 : 43; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const u = wrap(ox + x, 6), rust = noise(ox + x, oy + y, 12, 1521) > 0.72; P.put(x, y, tone(rust ? ramp("#b07850") : r, 0.56 + [0.2, 0.12, 0, -0.14, -0.18, 0.02][u] + (wrap(oy + y, 24) === 0 ? -0.2 : 0), x, y, 0.3)); } });
  joined("roof_snow", "Snowy Roof", "roof", (P, m, ox, oy) => { roof("#7d8aa6", 1525, { flat: true })(P, m, ox, oy); const r = ramp("#e8f1f8"), y1 = m & SO ? 48 : 38; for (let x = 0; x < S; x++) for (let y = 0; y < y1; y++) { const row = wrap(oy + y, 12), lip = 8.6 + noise(ox + x, oy + y - row, 8, 1526) * 4; if (row < lip || (!(m & N) && y < 12)) P.put(x, y, tone(r, 0.84 - row * 0.024 - (noise(ox + x, oy + y, 16, 1527) - 0.5) * 0.12, x, y, 0.5)); else if (row < lip + 1.2) P.tint(x, y, INK, 0.3); } });
  joined("roof_moss", "Mossy Roof", "roof", (P, m, ox, oy) => { roof("#8a6a4a", 1530, { flat: true, w: 16, h: 12 })(P, m, ox, oy); moss(P, ox, oy, 1531, 0.5); if (!(m & SO)) P.bar(0, 47, S, 1, INK); });
  joined("roof_glass", "Glass Roof", "roof", (P, m, ox, oy) => { const r = ramp("#a4dce8"), f = ramp("#e4e8e4"); ground(P, ox, oy, (X, Y) => { const u = wrap(X, 24), v = wrap(Y, 24); if (u < 2 || v < 2) return f[u === 0 || v === 0 ? 6 : 3]; return tone(r, 0.62 + (wrap(X + Y, 24) < 5 ? 0.2 : 0) - v * 0.006, X, Y, 0.3); }); if (!(m & SO)) P.bar(0, 45, S, 3, f[2]); if (!(m & W)) P.bar(0, 0, 2, S, f[4]); if (!(m & E)) P.bar(46, 0, 2, S, f[2]); }, { shiny: true });

  // ---------- doors ----------
  const door = (key, name, paint, o) => { K.object(key, 1, paint, Object.assign({ cls: "door" }, o)); EXTRA.push([key, name + " (passable)", true]); };
  for (const [key, name, c, o] of [["door_red", "Red Door", "#b03c38"], ["door_blue", "Blue Door", "#3a68a4"], ["door_green", "Green Door", "#3f7f56"], ["door_white", "White Door", "#e4dfd4", { frame: "#c0b8ac", metal: "#a49c94" }], ["door_dark", "Dungeon Door", "#5a4038", { frame: "#565a6c", arch: true, bands: [14, 26, 39] }], ["door_gold", "Golden Door", "#e0ac40", { frame: "#a87828", metal: "#8a5a24", knob: "#e8485c", arch: true }]]) door(key, name, doorPaint(c, o));
  door("door_barn", "Barn Door", (P) => { P.fill(rect(-1, -2, 50, 54), "#ece4d8", { r: 3 }); P.fill(rect(4, 4, 40, 46), "#a83c30", { r: 1.6, e: 0.6, tex: (x) => ((x - 4) % 7 === 0 ? -0.24 : 0) }); for (const x of [4, 24]) { P.fill(cap(x + 3, 8, x + 17, 45, 1.6), "#ece4d8", { r: 2 }); P.fill(cap(x + 17, 8, x + 3, 45, 1.6), "#ece4d8", { r: 2 }); } for (const [x, y, w, h] of [[4, 4, 40, 4], [4, 44, 40, 4], [22, 4, 4, 44], [4, 4, 3, 44], [41, 4, 3, 44]]) P.fill(rect(x, y, w, h), "#ece4d8", { r: 1.6, e: 0.4 }); P.outline(); });
  door("door_double", "Double Door", (P) => { P.fill(rect(-1, -2, 50, 54), "#8b8d98", { r: 3 }); P.fill(uni(ell(24, 18, 20, 15), rect(4, 18, 40, 32)), "#8c5a34", { r: 2, e: 0.75, tex: (x, y) => (x === 24 || x === 23 ? -0.4 : (x - 4) % 5 === 0 ? -0.22 : 0) + (hash(x, y >> 2, 3) - 0.5) * 0.12 }); for (const y of [18, 38]) for (const x of [5, 27]) P.fill(cap(x, y, x + 15, y, 1.3), "#4a4654", { r: 1.6 }); for (const x of [20, 28]) P.fill(cut(circ(x, 28, 2.8), circ(x, 28, 1.3)), "#e4b84c", { r: 1.6 }); P.outline(); });
  door("door_portcullis", "Portcullis", (P) => { P.fill(rect(-1, -2, 50, 54), "#767c90", { r: 3 }); P.fill(uni(ell(24, 18, 19, 15), rect(5, 18, 38, 32)), "#1c1828", { flat: true, t: -0.2, e: 0.7 }); const inside = (x, y) => uni(ell(24, 18, 19, 15), rect(5, 18, 38, 28)).f(x + 0.5, y + 0.5) < 0; for (let x = 8; x < 44; x += 7) P.fill(uni(rect(x, 0, 3, 42), poly([[x - 0.6, 41], [x + 3.6, 41], [x + 1.5, 47]])), "#7e8496", { r: 1.6, clip: (q, y) => inside(q, y) || y > 40 }); for (const y of [13, 24, 35]) P.fill(rect(4, y, 40, 3), "#7e8496", { r: 1.6, clip: inside }); P.outline(); });
  door("door_cell", "Prison Door", (P) => { P.fill(rect(-1, -2, 50, 54), "#565a6c", { r: 3 }); P.fill(rect(6, 4, 36, 46), "#1c1828", { flat: true, t: -0.2, e: 0.7 }); for (let x = 8; x < 42; x += 6) P.fill(rect(x, 4, 3, 46), "#8a90a2", { r: 1.6 }); for (const y of [8, 26, 42]) P.fill(rect(6, y, 36, 3), "#8a90a2", { r: 1.6 }); P.fill(rect(32, 23, 9, 9, 1), "#6a7082", { r: 2 }); P.bar(36, 26, 1, 3, INK); P.outline(); });
  door("door_shoji", "Sliding Paper Door", (P) => { P.fill(rect(-1, -2, 50, 54), "#5c3c2c", { r: 3 }); for (const x of [4, 25]) { P.fill(rect(x, 4, 19, 45), "#f2ead6", { flat: true, t: 0.06, e: 0.5 }); for (const q of [6, 12]) P.bar(x + q, 4, 1, 34, "#5c3c2c"); for (let y = 11; y < 40; y += 7) P.bar(x, y, 19, 1, "#5c3c2c"); P.bar(x, 38, 19, 10, "#8a5c3c"); P.bar(x, 38, 19, 1, "#5c3c2c"); } P.bar(27, 26, 2, 5, "#3c2820"); P.outline(); });
  door("door_round", "Round Door", (P) => { P.fill(rect(-1, -2, 50, 54), "#96918c", { r: 3, tex: (x, y) => { const b = bricks(x, y, 12, 8, 6, 9); return (b.u < 1 || b.v < 1 ? -0.24 : 0) + (b.id - 0.5) * 0.16; } }); P.fill(circ(24, 26, 21), "#6e4a2e", { r: 3 }); P.fill(circ(24, 26, 17.6), "#4a8a54", { r: 2, e: 0.7, tex: (x) => ((x - 6) % 6 === 0 ? -0.24 : 0) }); P.fill(circ(24, 26, 2.8), "#e8bc50", { r: 2.8 }); P.bar(0, 46, 48, 2, INK, 0.5); P.outline(); });
  door("door_curtain", "Curtain Doorway", (P) => { P.fill(rect(-1, -2, 50, 54), "#6e4a2e", { r: 3 }); P.fill(rect(6, 4, 36, 46), "#241a30", { flat: true, t: -0.2, e: 0.7 }); for (let i = 0; i < 4; i++) P.fill(poly([[6 + i * 9, 5], [15 + i * 9, 5], [14.4 + i * 9, 34 - (i % 2) * 3], [6.6 + i * 9, 34 - (i % 2) * 3]]), i % 2 ? "#a8344c" : "#c04a5c", { r: 4 }); P.fill(cap(5, 6, 43, 6, 1.6), "#d8a83e", { r: 2 }); P.outline(); });
  door("door_glass", "Glass Door", (P) => { P.fill(rect(-1, -2, 50, 54), "#c8ccd4", { r: 3 }); P.fill(rect(6, 4, 36, 46), "#8cc8e0", { flat: true, e: 0.6, tex: (x, y) => (wrap(x + y, 26) < 5 ? 0.22 : 0) }); P.bar(23, 4, 2, 46, "#8a90a0"); for (const x of [19, 27]) P.fill(rect(x, 22, 2, 10, 1), "#5a5f70", { r: 1.4 }); P.outline(); }, { shiny: true });
  door("door_stone", "Rune Stone Door", (P) => { P.fill(rect(-1, -2, 50, 54), "#565a6c", { r: 3 }); P.fill(uni(circ(24, 20, 17), rect(7, 20, 34, 30)), "#8a8c9c", { r: 3, e: 0.7, tex: (x, y) => (noise(x, y, 6, 1540) - 0.5) * 0.2 + (x === 24 ? -0.3 : 0) }); P.fill(cut(circ(24, 24, 9), circ(24, 24, 7.4)), "#58d8ec", { flat: true, t: 0.1, e: 0.3 }); P.line(24, 17, 24, 31, "#8cecf8"); P.line(18, 27, 30, 21, "#8cecf8"); P.line(18, 21, 30, 27, "#8cecf8"); P.glow(24, 24, 15, "#5fe0f0", 0.26); P.outline(); }, { glow: true });
  door("gate_garden", "Garden Gate", (P) => { P.shadow(24, 45, 22, 3, 0.34); for (const x of [2, 40]) { P.fill(rect(x, 9, 6, 36, 1), "#e4e0d8", { r: 2 }); P.fill(circ(x + 3, 7, 3.6), "#e4e0d8", { r: 3 }); } for (let i = 0; i < 6; i++) P.fill(poly([[10 + i * 5, 41], [10 + i * 5, 17 - Math.round(Math.sin(((i + 0.5) / 6) * 3.14) * 6)], [11.8 + i * 5, 14 - Math.round(Math.sin(((i + 0.5) / 6) * 3.14) * 6)], [13.6 + i * 5, 17 - Math.round(Math.sin(((i + 0.5) / 6) * 3.14) * 6)], [13.6 + i * 5, 41]]), "#f0ece4", { r: 1.6 }); for (const y of [21, 35]) P.fill(rect(8, y, 32, 3), "#dcd8d0", { r: 1.6 }); P.outline(); });

  // ---------- fences, rails and hedges ----------
  const fenceTile = (key, name, paint, o) => joined(key, name, key, paint, Object.assign({ alone: E | W }, o));
  fenceTile("fence_dark", "Dark Wood Fence", fence("#5c4238"));
  fenceTile("fence_bamboo", "Bamboo Fence", fence("#b8b058", { rails: [16, 30], th: 1.7, pickets: true }));
  fenceTile("fence_gold", "Golden Railing", fence("#dca83c", { bars: true, rails: [14, 37], th: 1.3, post: 4, ball: true }), { shiny: true });
  fenceTile("fence_stone", "Stone Balustrade", (P, m) => {
    const c = "#c4c0bc", x0 = m & W ? -4 : 8, x1 = m & E ? 52 : 40; P.shadow(24, 43, m & (E | W) ? 24 : 10, 4, 0.34);
    if (m & N) P.fill(rect(18, -4, 12, 30), c, { r: 2, t: -0.04 });
    if (m & (E | W)) { P.fill(rect(x0, 38, x1 - x0, 5, 1), c, { r: 2 }); for (let x = 4; x < 48; x += 8) if ((x < 22 && m & W) || (x > 26 && m & E)) P.fill(melt(1.5, ell(x, 31, 2.6, 5), rect(x - 1.4, 19, 2.8, 20)), c, { r: 2.4, t: -0.03 }); P.fill(rect(x0, 15, x1 - x0, 5, 1), c, { r: 2, t: 0.06 }); }
    P.fill(rect(17, 12, 14, 32, 1), c, { r: 2 }); P.fill(rect(15, 9, 18, 5, 1), c, { r: 2, t: 0.08 }); if (m & SO) P.fill(rect(18, 24, 12, 28), c, { r: 2 }); P.outline();
  });
  fenceTile("fence_rope", "Rope Fence", (P, m) => {
    P.shadow(24, 43, 8, 3, 0.32); const rope = "#d8bc84";
    if (m & N) for (const x of [22, 26]) P.fill(cap(x, -2, x, 18, 1.2), rope, { r: 1.6 });
    for (const y of [16, 27]) { if (m & W) P.fill(curve(-2, y + 5, 10, y + 6, 24, y, 1.4, 1.4), rope, { r: 1.8, tex: (x) => (x % 3 === 0 ? -0.2 : 0) }); if (m & E) P.fill(curve(24, y, 38, y + 6, 50, y + 5, 1.4, 1.4), rope, { r: 1.8, tex: (x) => (x % 3 === 0 ? -0.2 : 0) }); }
    P.fill(rect(21, 10, 6, 33, 2), "#8a6440", { r: 3 }); for (const y of [15, 26]) P.fill(rect(20, y, 8, 3, 1), rope, { r: 1.6 }); if (m & SO) for (const x of [22, 26]) P.fill(cap(x, 30, x, 50, 1.2), rope, { r: 1.6 }); P.outline();
  });
  fenceTile("fence_bone", "Bone Fence", fence("#dcd4bc", { rails: [17, 30], th: 1.8, post: 3, ball: true }));
  fenceTile("fence_log", "Log Rail Fence", (P, m) => {
    const w = "#8a6038", o = { r: 4, tex: (x, y) => (hash(x >> 2, y, 6) - 0.5) * 0.2 }; P.shadow(24, 43, m & (E | W) ? 24 : 9, 4, 0.3);
    if (m & N) P.fill(cap(24, -4, 24, 20, 3), w, o); for (const y of [17, 31]) { if (m & W) P.fill(cap(-4, y, 24, y, 3.4), w, o); if (m & E) P.fill(cap(24, y, 52, y, 3.4), w, o); }
    P.fill(rect(19, 9, 10, 34, 4), w, { r: 5, tex: (x, y) => (hash(x, y >> 2, 6) - 0.5) * 0.2 }); P.fill(ell(24, 11, 4.6, 2.4), "#d0a56a", { r: 2 }); if (m & SO) P.fill(cap(24, 32, 24, 52, 3), w, o); P.outline();
  });
  const hedge = (color, more) => (P, m, ox, oy) => {
    const x0 = m & W ? -6 : 3, x1 = m & E ? 54 : 45, y0 = m & N ? -6 : 7, y1 = m & SO ? 54 : 43; if (!(m & SO)) P.shadow(24, 43, 23, 5, 0.36);
    P.fill(rect(x0, y0, x1 - x0, y1 - y0, 7), color, { r: 9, ao: m & SO ? 0 : 0.26, tex: (x, y) => { const c = cells(ox + x, oy + y, 6, 380, 0.9); return (c.id - 0.5) * 0.16 - (c.dx + c.dy) / 22 - (c.f2 - c.f1 < 0.8 ? 0.12 : 0); } });
    if (more) more(P, ox, oy, (x, y) => P.alpha(x, y) > 200 && P.alpha(x - 2, y) > 200 && P.alpha(x + 2, y) > 200); P.outline();
  };
  fenceTile("hedge_flower", "Flowering Hedge", hedge("#4a8c3e", (P, ox, oy, on) => scatter(P, ox, oy, 8, 1560, 0.6, (x, y, a) => { if (on(x, y)) flower(P, x, y, a < 0.6 ? "#f08cb0" : "#fbf4f0", true); })), { cat: "nature" });
  fenceTile("hedge_autumn", "Autumn Hedge", hedge("#c8742c"), { cat: "nature" });
  fenceTile("hedge_snow", "Snowy Hedge", hedge("#4a7a64", (P, ox, oy) => { for (let x = 0; x < S; x++) for (let y = 0; y < 22; y++) if (P.alpha(x, y) > 200 && y < 13 + noise(ox + x, 0, 6, 1565) * 8) P.put(x, y, tone(ramp("#eaf2f8"), 0.86 - y * 0.014, x, y, 0.5)); }), { cat: "nature" });
  fenceTile("hedge_thorn", "Thorn Hedge", hedge("#4c4a48", (P, ox, oy) => scatter(P, ox, oy, 8, 1570, 0.8, (x, y, a) => { if (P.alpha(x, y) > 200) { P.line(x - 3, y + 2, x + 3, y - 2, "#7a6a70"); P.put(x + (a > 0.5 ? 1 : -1), y - 2, [214, 190, 200]); } })), { cat: "nature" });
  const lowWall = (body, top, tex) => (P, m, ox, oy) => {
    const x0 = m & W ? -4 : 2, x1 = m & E ? 52 : 46, o = { r: 3, tex: (x, y) => tex(ox + x, oy + y) }; P.shadow(24, 43, 24, 5, 0.34);
    if (m & N) P.fill(rect(14, -4, 20, 30), body, o); if (m & (E | W) || !(m & (N | SO))) P.fill(rect(x0, 17, x1 - x0, 26, 2), body, o); if (m & SO) P.fill(rect(14, 20, 20, 34), body, o); if (m & (E | W) || !(m & (N | SO))) P.fill(rect(x0, 14, x1 - x0, 6, 2), top, { r: 3 }); P.outline();
  };
  const brickTex = (X, Y) => { const b = bricks(X, Y, 12, 8, 6, 1575); return (b.u < 1 || b.v < 1 ? -0.28 : 0) + (b.id - 0.5) * 0.2; };
  fenceTile("wall_low_brick", "Low Brick Wall", lowWall("#a95c48", "#c4b4a4", brickTex));
  fenceTile("wall_low_sand", "Low Sandstone Wall", lowWall("#cfa467", "#e4c48c", brickTex));
  fenceTile("wall_low_snow", "Snowy Low Wall", lowWall("#8a90a0", "#eef4fa", (X, Y) => { const c = cells(X, Y, 12, 384, 0.8); return (c.id - 0.5) * 0.24 - (c.f2 - c.f1 < 1.4 ? 0.3 : 0); }));
  // Rails run along the ground, so heroes walk over them.
  joined("rails", "Minecart Rails (passable)", "rails", (P, m) => {
    const across = !!(m & (E | W)), down = !!(m & (N | SO)), wood = "#7d5a3c", iron = "#a4acbc";
    if (across) { for (let x = m & W ? 4 : 14; x < (m & E ? 48 : 34); x += 10) P.fill(rect(x, 9, 5, 30, 1), wood, { r: 2 }); }
    if (down) for (let y = m & N ? 4 : 14; y < (m & SO ? 48 : 34); y += 10) P.fill(rect(9, y, 30, 5, 1), wood, { r: 2 });
    if (across) for (const y of [14, 31]) P.fill(rect(m & W ? -2 : 10, y, (m & E ? 50 : 38) - (m & W ? -2 : 10), 3), iron, { r: 1.6 });
    if (down) for (const x of [14, 31]) P.fill(rect(x, m & N ? -2 : 10, 3, (m & SO ? 50 : 38) - (m & N ? -2 : 10)), iron, { r: 1.6 });
    P.outline(0.6);
  }, { alone: E | W, cat: "object", flat: true, walk: true });
})();
