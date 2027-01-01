/* RPGAtlas — assets.js
   The picture registry: built-in art (painted by js/art-*.js), imported art,
   icons and input glyphs, all looked up here. GPL-3.0-or-later (see LICENSE). */
"use strict";

const Assets = (() => {
  const TILE = 48;
  const PALETTE_COLS = 6;
  const EXTERNAL_PREFIX = "asset:";
  const external = { characters: [], facesets: [], enemies: [], tilesets: [], pictures: [] };
  const externalByKey = new Map();
  const faceByName = new Map();
  const ICON_SIZE = 32;
  const ICON_COLS = 8;
  const BASE_ICON_COUNT = 128;
  // The sheet goes on below those with more built-in icons (one for each state).
  // They have numbers of their own from here up (RA.STATE_ICON_BASE), because a
  // project's icons already count on from BASE_ICON_COUNT.
  const ART_ICON_BASE = 90000;
  // The first ART_ICON_CELLS of them are the states' (whole rows, room for new ones is
  // made here); then come the icons for items and skills, numbered from RA.MORE_ICON_BASE.
  const ART_ICON_CELLS = 128;
  const MORE_ICON_BASE = 91000;
  let iconCount = BASE_ICON_COUNT;
  let artCount = 0;                // how many of them the sheet has
  let artCell = BASE_ICON_COUNT;   // the cell of the first
  let iconSetSrc = "";
  let iconSetBlob = "";            // its short address, see shortAddress()
  let iconSetImage = null;

  // ---------- helpers ----------
  function hex(c) {
    const n = parseInt(c.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb(r, g, b) {
    return "rgb(" + Math.round(Math.max(0, Math.min(255, r))) + "," +
      Math.round(Math.max(0, Math.min(255, g))) + "," +
      Math.round(Math.max(0, Math.min(255, b))) + ")";
  }
  function mkCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  }
  function assetName(path) {
    const file = decodeURIComponent(String(path).split("/").pop().split("?")[0]);
    return file.replace(/\.(png|webp|jpe?g)$/i, "");
  }
  function displayName(name) {
    return name.replace(/\.(pass|terrain)$/i, "").replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  function assetKey(type, name) { return EXTERNAL_PREFIX + type + "/" + name; }
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not load image: " + src));
      img.src = src;
    });
  }
  /** A short address for the icon sheet `src` (data:…). The page's styles hold the address,
   *  and the browser reads it again for every icon on the screen: with the whole picture
   *  inside, the wall of a thousand icons took many seconds to open. */
  function shortAddress(src) {
    if (typeof Blob === "undefined" || typeof atob === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) return src;
    const m = /^data:([^;,]+);base64,/.exec(src);
    if (!m) return src;
    try {
      const text = atob(src.slice(m[0].length)), bytes = new Uint8Array(text.length);
      for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
      return URL.createObjectURL(new Blob([bytes], { type: m[1] }));
    } catch (error) {
      return src;
    }
  }
  async function loadIconSet(customIcons) {
    iconSetSrc = window.RPGATLAS_ICON_SET || ("img/system/icon_set.png?v=" + Date.now());
    const baseImage = await loadImage(iconSetSrc);
    const sources = Array.isArray(customIcons) ? customIcons : [];
    iconCount = BASE_ICON_COUNT + sources.length;
    const baseHeight = (BASE_ICON_COUNT / ICON_COLS) * ICON_SIZE, artHeight = Math.max(0, (Number(baseImage.height) || 0) - baseHeight);
    artCount = Math.floor(artHeight / ICON_SIZE) * ICON_COLS;
    artCell = Math.ceil(iconCount / ICON_COLS) * ICON_COLS;
    if (sources.length) {
      const images = await Promise.all(sources.map(async (src, index) => {
        try {
          return await loadImage(src);
        } catch (error) {
          console.warn("Could not load custom icon " + (BASE_ICON_COUNT + index) + ":", error);
          return null;
        }
      }));
      const atlas = mkCanvas(ICON_COLS * ICON_SIZE, (artCell / ICON_COLS) * ICON_SIZE + artHeight);
      const g = atlas.getContext("2d");
      g.imageSmoothingEnabled = false;
      if (artHeight) { // the project's icons go in between
        const w = ICON_COLS * ICON_SIZE;
        g.drawImage(baseImage, 0, 0, w, baseHeight, 0, 0, w, baseHeight);
        g.drawImage(baseImage, 0, baseHeight, w, artHeight, 0, (artCell / ICON_COLS) * ICON_SIZE, w, artHeight);
      } else g.drawImage(baseImage, 0, 0);
      images.forEach((image, index) => {
        if (!image) return; // blank cell keeps every saved custom icon index stable
        const id = BASE_ICON_COUNT + index;
        g.drawImage(image, (id % ICON_COLS) * ICON_SIZE, Math.floor(id / ICON_COLS) * ICON_SIZE,
          ICON_SIZE, ICON_SIZE);
      });
      iconSetImage = atlas;
      iconSetSrc = atlas.toDataURL("image/png");
    } else {
      iconSetImage = baseImage;
    }
    const cssSrc = iconSetSrc.startsWith("data:") ? shortAddress(iconSetSrc) : new URL(iconSetSrc, location.href).href;
    document.documentElement.style.setProperty("--icon-set-url", 'url("' + cssSrc + '")');
    if (iconSetBlob) URL.revokeObjectURL(iconSetBlob); // the sheet before this one
    iconSetBlob = cssSrc.startsWith("blob:") ? cssSrc : "";
  }
  /** Where on the sheet an icon is. */
  function iconCell(index) {
    const id = Number(index) || 0, art = id - ART_ICON_BASE, more = id - MORE_ICON_BASE + ART_ICON_CELLS;
    if (id >= MORE_ICON_BASE) return more < artCount ? artCell + more : 0;
    if (art >= 0 && art < Math.min(artCount, ART_ICON_CELLS)) return artCell + art;
    return art >= 0 ? 0 : Math.max(0, Math.min(iconCount - 1, id));
  }
  /** The number of every icon, in the order pickers show them. */
  function iconIds() {
    return Array.from({ length: iconCount }, (_, i) => i).concat(Array.from({ length: artCount }, (_, i) => (i < ART_ICON_CELLS ? ART_ICON_BASE + i : MORE_ICON_BASE + i - ART_ICON_CELLS)));
  }
  function iconSpan(index, className) {
    const span = document.createElement("span");
    span.className = "icon-sprite" + (className ? " " + className : "");
    const id = iconCell(index);
    span.style.setProperty("--icon-x", (-((id % ICON_COLS) * ICON_SIZE)) + "px");
    span.style.setProperty("--icon-y", (-(Math.floor(id / ICON_COLS) * ICON_SIZE)) + "px");
    span.title = "Icon " + (id < iconCount ? id : Number(index));
    return span;
  }
  function iconHtml(index, className) {
    const id = iconCell(index);
    return '<span class="icon-sprite' + (className ? " " + className : "") +
      '" style="--icon-x:-' + ((id % ICON_COLS) * ICON_SIZE) +
      'px;--icon-y:-' + (Math.floor(id / ICON_COLS) * ICON_SIZE) + 'px"></span>';
  }
  function iconCanvas(index) {
    const id = iconCell(index);
    const canvas = mkCanvas(ICON_SIZE, ICON_SIZE);
    if (iconSetImage) {
      const g = canvas.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.drawImage(iconSetImage,
        (id % ICON_COLS) * ICON_SIZE, Math.floor(id / ICON_COLS) * ICON_SIZE, ICON_SIZE, ICON_SIZE,
        0, 0, ICON_SIZE, ICON_SIZE);
    }
    return canvas;
  }

  // ---------- input prompt glyphs (procedural; no atlas) ----------
  // Small key-cap / gamepad-button icons for the editor rebind grid and the \input[...] message
  // code. Drawn into a canvas so they inline into standalone exports for free (no asset to embed).
  // The short token to draw ("A", "LB", arrows, a key cap) comes from RA.glyphText; RA is read
  // lazily because assets.js loads before data.js in both shells.
  const GLYPH_H = 30;            // canvas height in px; width adapts to the token
  const GLYPH_FONT = '"Segoe UI", system-ui, Arial, sans-serif';
  const glyphCanvasCache = {};
  const glyphUrlCache = {};
  // Per-family face-button accent colors. Xbox = lettered colors; PlayStation = classic symbol
  // colors (✕ blue, ○ red, ▢ pink, △ green); Switch = neutral (white letter, no accent).
  const FAMILY_FACE_COLORS = {
    xbox: { face_south: "#6cc04a", face_east: "#e0584b", face_west: "#3f8ae0", face_north: "#e8b53a" },
    ps: { face_south: "#7a9bd6", face_east: "#e0584b", face_west: "#d65fb0", face_north: "#57c08a" },
    switch: null, // neutral: white letter on a dark circle
  };
  function raLookup() {
    if (typeof RA !== "undefined" && RA) return RA;
    if (typeof window !== "undefined" && window.RA) return window.RA;
    return null;
  }
  function glyphToken(device, code, family) {
    const R = raLookup();
    return R && R.glyphText ? R.glyphText(device, code, family) : code;
  }
  function glyphShapeOf(device, code) {
    if (device !== "gamepad") return "pill";
    const R = raLookup();
    return R && R.glyphShape ? R.glyphShape(code) : "pill";
  }
  function faceColor(family, code) {
    const fam = FAMILY_FACE_COLORS[family] || FAMILY_FACE_COLORS.xbox;
    return (fam && fam[code]) || "#eef1f6";
  }
  function dirOf(code) {
    if (/up$/.test(code)) return "up";
    if (/down$/.test(code)) return "down";
    if (/left$/.test(code)) return "left";
    if (/right$/.test(code)) return "right";
    return null;
  }
  function roundRectPath(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  // A direction arrowhead, shared by the d-pad and analog-stick glyphs.
  function drawArrow(g, cx, cy, dir, s) {
    g.beginPath();
    if (dir === "up") { g.moveTo(cx, cy - s); g.lineTo(cx - s, cy + s * 0.7); g.lineTo(cx + s, cy + s * 0.7); }
    else if (dir === "down") { g.moveTo(cx, cy + s); g.lineTo(cx - s, cy - s * 0.7); g.lineTo(cx + s, cy - s * 0.7); }
    else if (dir === "left") { g.moveTo(cx - s, cy); g.lineTo(cx + s * 0.7, cy - s); g.lineTo(cx + s * 0.7, cy + s); }
    else { g.moveTo(cx + s, cy); g.lineTo(cx - s * 0.7, cy - s); g.lineTo(cx - s * 0.7, cy + s); }
    g.closePath(); g.fill();
  }
  // D-pad: a plus/cross silhouette with a direction arrowhead at the centre.
  function drawDpad(g, W, H, dir) {
    const cx = W / 2, cy = H / 2, t = Math.round(H * 0.32), pad = 3;
    const grad = g.createLinearGradient(0, pad, 0, H - pad);
    grad.addColorStop(0, "#41454f"); grad.addColorStop(1, "#2a2d35");
    g.fillStyle = grad;
    roundRectPath(g, cx - t / 2, pad, t, H - pad * 2, 3); g.fill();
    roundRectPath(g, pad, cy - t / 2, W - pad * 2, t, 3); g.fill();
    g.lineWidth = 1.2; g.strokeStyle = "#11131a";
    roundRectPath(g, cx - t / 2, pad, t, H - pad * 2, 3); g.stroke();
    roundRectPath(g, pad, cy - t / 2, W - pad * 2, t, 3); g.stroke();
    if (dir) { g.fillStyle = "#cdd6e6"; drawArrow(g, cx, cy, dir, H * 0.20); }
  }
  // Analog stick: a round stick-top (ring) with either a push-direction arrow or an L3/R3 label.
  function drawStick(g, W, H, dir, label) {
    const cx = W / 2, cy = H / 2, r = (Math.min(W, H) - 6) / 2;
    const grad = g.createRadialGradient(cx, cy - r * 0.3, r * 0.2, cx, cy, r);
    grad.addColorStop(0, "#4a4f5b"); grad.addColorStop(1, "#23262e");
    g.fillStyle = grad;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.lineWidth = 1.5; g.strokeStyle = "#11131a";
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1; g.strokeStyle = "rgba(180,190,210,0.35)"; // concave inner lip
    g.beginPath(); g.arc(cx, cy, r * 0.55, 0, Math.PI * 2); g.stroke();
    if (dir) { g.fillStyle = "#cdd6e6"; drawArrow(g, cx, cy, dir, r * 0.5); }
    else if (label) { g.fillStyle = "#eef1f6"; g.fillText(label, cx, cy + 0.5); }
  }
  function inputGlyphCanvas(device, code, family) {
    family = device === "gamepad" ? (family || "xbox") : "xbox";
    const key = device + "_" + code + "_" + family;
    if (glyphCanvasCache[key]) return glyphCanvasCache[key];
    const shape = glyphShapeOf(device, code);
    const H = GLYPH_H, inset = 1.5;
    let canvas, g, W;
    if (shape === "dpad" || shape === "stick") {
      W = H; canvas = mkCanvas(W, H); g = canvas.getContext("2d");
      g.textAlign = "center"; g.textBaseline = "middle";
      if (shape === "dpad") drawDpad(g, W, H, dirOf(code));
      else drawStick(g, W, H, dirOf(code), null);
    } else if (shape === "stick_click") {
      W = H; canvas = mkCanvas(W, H); g = canvas.getContext("2d");
      g.font = "600 " + Math.round(H * 0.40) + "px " + GLYPH_FONT;
      g.textAlign = "center"; g.textBaseline = "middle";
      drawStick(g, W, H, null, String(glyphToken(device, code, family) || "L3"));
    } else if (shape === "face") {
      W = H; canvas = mkCanvas(W, H); g = canvas.getContext("2d");
      const txt = String(glyphToken(device, code, family) || code || "?");
      g.font = "600 " + Math.round(H * (txt.length > 1 ? 0.46 : 0.56)) + "px " + GLYPH_FONT;
      g.textAlign = "center"; g.textBaseline = "middle";
      const cx = W / 2, r = (H - inset * 2) / 2;
      const grad = g.createLinearGradient(0, inset, 0, H - inset);
      grad.addColorStop(0, "#3a3f4b"); grad.addColorStop(1, "#23262e");
      g.fillStyle = grad;
      g.beginPath(); g.arc(cx, H / 2, r, 0, Math.PI * 2); g.fill();
      g.lineWidth = 1.5; g.strokeStyle = "#11131a";
      g.beginPath(); g.arc(cx, H / 2, r, 0, Math.PI * 2); g.stroke();
      g.fillStyle = faceColor(family, code);
      g.fillText(txt, cx, H / 2 + 0.5);
    } else {
      // pill / key-cap (bumpers, triggers, start/select, all keyboard codes) — width fits the token.
      const txt = String(glyphToken(device, code, family) || code || "?");
      const fontPx = Math.round(H * (txt.length > 1 ? 0.46 : 0.56));
      const meas = mkCanvas(2, 2).getContext("2d");
      meas.font = "600 " + fontPx + "px " + GLYPH_FONT;
      const tw = Math.ceil(meas.measureText(txt).width);
      W = Math.max(H, tw + Math.round(H * 0.7));
      canvas = mkCanvas(W, H); g = canvas.getContext("2d");
      g.font = "600 " + fontPx + "px " + GLYPH_FONT;
      g.textAlign = "center"; g.textBaseline = "middle";
      const grad = g.createLinearGradient(0, inset, 0, H - inset);
      grad.addColorStop(0, "#41454f"); grad.addColorStop(1, "#2a2d35");
      g.fillStyle = grad;
      roundRectPath(g, inset, inset, W - inset * 2, H - inset * 2, 6); g.fill();
      g.lineWidth = 1.5; g.strokeStyle = "#11131a";
      roundRectPath(g, inset, inset, W - inset * 2, H - inset * 2, 6); g.stroke();
      g.fillStyle = "#eef1f6";
      g.fillText(txt, W / 2, H / 2 + 0.5);
    }
    glyphCanvasCache[key] = canvas;
    return canvas;
  }
  // Cached data: URL — use this for an <img> (a cached canvas node can only live in one place).
  function inputGlyphDataUrl(device, code, family) {
    family = device === "gamepad" ? (family || "xbox") : "xbox";
    const key = device + "_" + code + "_" + family;
    if (!glyphUrlCache[key]) glyphUrlCache[key] = inputGlyphCanvas(device, code, family).toDataURL();
    return glyphUrlCache[key];
  }
  function inputGlyphHtml(device, code, family, className) {
    const R = raLookup();
    const alt = (R && R.codeLabel ? R.codeLabel(device, code, family) : code) || "";
    const cls = "input-glyph" + (className ? " " + className : "");
    return '<img class="' + cls + '" draggable="false" alt="' +
      String(alt).replace(/"/g, "&quot;") + '" src="' + inputGlyphDataUrl(device, code, family) + '">';
  }
  async function discoverFolder(type) {
    try {
      const res = await fetch("img/" + type + "/");
      if (!res.ok) return [];
      const doc = new DOMParser().parseFromString(await res.text(), "text/html");
      const found = [];
      for (const link of doc.querySelectorAll("a[href]")) {
        const url = new URL(link.getAttribute("href"), res.url);
        if (!/\.(png|webp|jpe?g)$/i.test(url.pathname)) continue;
        found.push({ type, name: assetName(url.pathname), src: url.href });
      }
      return found;
    } catch (e) {
      console.warn("Could not scan img/" + type + "/.", e);
      return [];
    }
  }
  // Device-library entries (Phase 6): the asset-library service publishes
  // image-type records here (same {type,name,src} shape as RPGATLAS_ASSETS)
  // before loadExternalAssets runs. Appended AFTER the shipped img/ catalog so
  // a same-key library asset shadows the shipped one at bind time.
  function libraryEntries() {
    const list = window.RPGATLAS_LIBRARY_ASSETS;
    if (!Array.isArray(list)) return [];
    return list.filter((item) => item && external[item.type] !== undefined && item.src);
  }
  async function discoverExternalAssets() {
    if (window.RPGATLAS_ASSETS) return window.RPGATLAS_ASSETS; // standalone export: embedded only
    try {
      const res = await fetch("img/assets.json");
      if (res.ok) {
        const manifest = await res.json();
        const listed = [];
        for (const type of Object.keys(external)) {
          for (const file of manifest[type] || []) {
            listed.push({ type, name: assetName(file), src: new URL("img/" + type + "/" + file, location.href).href });
          }
        }
        return listed.concat(libraryEntries());
      } else if (res.status !== 404) {
          console.warn("Asset manifest fetch failed with status " + res.status);
      }
    } catch (e) {
        // Silenciar erro de rede ou parse
    }
    const groups = await Promise.all(Object.keys(external).filter((type) => type !== "pictures").map(discoverFolder));
    return groups.flat().sort((a, b) => (a.type + "/" + a.name).localeCompare(b.type + "/" + b.name)).concat(libraryEntries());
  }
  async function prepareExternalAssets(catalog) {
    // Audio entries (Phase 6) ride the same embedded catalog in exports but
    // never bind here — the streamed deck resolves them by key.
    const items = (catalog || []).filter((item) => item.type !== "audio");
    // A device library can hold thousands of images (a sliced tileset sheet is
    // hundreds of tiles), so decode through a small pool instead of one await
    // per image — sequential decodes left the editor bootless for minutes.
    const POOL = 16;
    const ready = new Array(items.length);
    let next = 0;
    const worker = async () => {
      for (;;) {
        const i = next++;
        if (i >= items.length) return;
        const item = items[i];
        try {
          ready[i] = { ...item, image: await loadImage(item.src) };
        } catch (e) { console.warn(e.message); }
      }
    };
    await Promise.all(Array.from({ length: Math.min(POOL, items.length) }, worker));
    return ready.filter(Boolean);
  }

  // ---------- tiles ----------
  // The pictures come from js/art-tiles.js. These first 58 keep their numbers
  // forever because saved maps store them; everything newer is registered per
  // project in bindExternalAssets, the way imported tiles are.
  const Art = AtlasArt.tiles;
  const tiles = [];
  const painted = (g, id) => { if (id) g.drawImage(Art.tileCanvas(tiles[id].art, 0), 0, 0); };
  function defTile(key, name, pass, draw) { tiles.push({ key, name, pass, draw, art: Art.has(key) ? key : null }); }

  defTile("empty", "Empty", false, painted);
  defTile("grass", "Grass", true, painted);
  defTile("flowers", "Flowers", true, painted);
  defTile("tallgrass", "Tall Grass", true, painted);
  defTile("dirt", "Dirt", true, painted);
  defTile("sand", "Sand", true, painted);
  defTile("path", "Path", true, painted);
  defTile("water", "Water", false, painted);
  defTile("deepwater", "Deep Water", false, painted);
  defTile("stonefloor", "Stone Floor", true, painted);
  defTile("woodfloor", "Wood Floor", true, painted);
  defTile("carpet", "Carpet", true, painted);
  defTile("cavefloor", "Cave Floor", true, painted);
  defTile("bridge", "Bridge", true, painted);
  defTile("stairs", "Stairs", true, painted);
  defTile("tree", "Tree", false, painted);
  defTile("pine", "Pine Tree", false, painted);
  defTile("bush", "Bush", false, painted);
  defTile("rock", "Rock", false, painted);
  defTile("fence", "Fence", false, painted);
  defTile("cliff", "Cliff", false, painted);
  defTile("wall_brick", "Brick Wall", false, painted);
  defTile("wall_wood", "Wood Wall", false, painted);
  defTile("wall_stone", "Stone Wall", false, painted);
  defTile("roof_red", "Red Roof", false, painted);
  defTile("roof_blue", "Blue Roof", false, painted);
  defTile("door", "Door (passable)", true, painted);
  defTile("window", "Window", false, painted);
  defTile("table", "Table", false, painted);
  defTile("chair", "Chair (passable)", true, painted);
  defTile("bed", "Bed", false, painted);
  defTile("shelf", "Shelf", false, painted);
  defTile("counter", "Counter", false, painted);
  defTile("pot", "Pot", false, painted);
  defTile("barrel", "Barrel", false, painted);
  defTile("cavewall", "Cave Wall", false, painted);
  defTile("lava", "Lava", false, painted);
  defTile("mushroom", "Mushrooms (passable)", true, painted);
  defTile("snow", "Snow", true, painted);
  defTile("ice", "Ice", true, painted);
  defTile("swamp", "Swamp Water", false, painted);
  defTile("crystalfloor", "Crystal Floor", true, painted);
  defTile("checkered", "Checkered Floor", true, painted);
  defTile("brickfloor", "Brick Floor", true, painted);
  defTile("snowtree", "Snow Tree", false, painted);
  defTile("cactus", "Cactus", false, painted);
  defTile("deadtree", "Dead Tree", false, painted);
  defTile("crystals", "Crystals", false, painted);
  defTile("pillar", "Stone Pillar", false, painted);
  defTile("crate", "Wooden Crate", false, painted);
  defTile("chest", "Treasure Chest", false, painted);
  defTile("statue", "Stone Statue", false, painted);
  defTile("flowerpot", "Flower Pot", false, painted);
  defTile("lava_rock", "Lava Rock", false, painted);
  defTile("bookshelf", "Bookshelf", false, painted);
  defTile("torch", "Wall Torch", false, painted);
  defTile("waterlily", "Water Lily", true, painted);
  defTile("cobweb", "Cobweb (passable)", true, painted);

  const BASE_TILES = tiles.length;
  const T = {};
  tiles.forEach((t, i) => { T[t.key] = i; });

  // terrain tiles cover the whole cell and belong on the ground layer (used by the
  // editor's Auto-layer mode); everything else is decoration.
  tiles.forEach((t) => { t.terrain = Art.isGround(t.key); if (t.art) { t.category = Art.category(t.art); t.prop = Art.prop(t.art); } });

  /* Newer built-in tiles: "atlas:birch", "atlas:cobblestone.terrain". The ending
     says whether you can walk on it, which is also how the play server knows. */
  const EXTRA_TILES = Art.EXTRA.map(([art, name, pass]) => {
    const terrain = Art.isGround(art);
    return { key: "atlas:" + art + (pass ? (terrain ? ".terrain" : ".pass") : ""), name, pass, terrain, art, category: Art.category(art), prop: Art.prop(art), draw: painted };
  });

  const tileCache = [];
  function tileCanvas(id) {
    const def = tiles[id];
    if (def && def.art) return Art.tileCanvas(def.art, 0);
    if (!tileCache[id]) {
      const c = mkCanvas(TILE, TILE), g = c.getContext("2d");
      if (def) def.draw(g, id);
      tileCache[id] = c;
    }
    return tileCache[id];
  }
  function drawTile(ctx, id, dx, dy) {
    if (id <= 0 || id >= tiles.length || !tiles[id]) return;
    ctx.drawImage(tileCanvas(id), dx, dy);
  }
  /* Draw a map cell that knows its neighbours, so grounds blend, walls and fences
     join up and water gets banks. at(ox, oy) = tile id beside this cell in the
     same layer, or undefined past the map edge. */
  drawTile.cell = function (ctx, id, cx, cy, dx, dy, at) {
    const def = tiles[id];
    if (id <= 0 || !def) return;
    if (!def.art) { ctx.drawImage(tileCanvas(id), dx, dy); return; }
    Art.drawCell(ctx, def.art, cx, cy, dx, dy, (ox, oy) => {
      const n = at(ox, oy);
      return n === undefined ? undefined : !n ? "" : (tiles[n] && tiles[n].art) || null;
    });
  };
  // What the HD-2D renderer should do with a tile: { water, shiny, glow }.
  function tileMaterial(id) { const def = tiles[id]; return def && def.art ? Art.material(def.art) : null; }

  // Browsers cap a canvas edge around 32,767px; past ~600 rows of 48px tiles
  // the palette canvas silently fails to draw. Big imported libraries widen
  // the grid instead — click/highlight math shares this via paletteCols().
  const MAX_PALETTE_ROWS = 600;
  function paletteCols() {
    return Math.max(PALETTE_COLS, Math.ceil(tiles.length / MAX_PALETTE_ROWS));
  }
  function tilesetCanvas() {
    const cols = paletteCols();
    const rows = Math.ceil(tiles.length / cols);
    const c = mkCanvas(cols * TILE, rows * TILE), g = c.getContext("2d");
    g.fillStyle = "#222"; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < tiles.length; i++) {
      drawTile(g, i, (i % cols) * TILE, Math.floor(i / cols) * TILE);
    }
    return c;
  }

  // ---------- character sprites ----------
  // The pictures come from js/art-people.js, which paints every look (sprite,
  // diagonal and portrait) from one set of plain settings.
  // dirs: 0=down 1=left 2=right 3=up, then the four diagonals ; frames: 0,1,2 (1 = idle)
  const Folk = AtlasArt.people;
  const CHARACTER_ART_STYLES = Object.freeze([
    Object.freeze({
      id: "classic",
      name: "Classic Pixel",
      description: "Balanced proportions with soft shading. Fits every kind of game.",
    }),
    Object.freeze({
      id: "chibi",
      name: "Chibi",
      description: "A big expressive head, large eyes, and tiny adventurer proportions.",
    }),
    Object.freeze({
      id: "heroic",
      name: "Heroic",
      description: "Longer legs, a smaller head, and a broad action-RPG silhouette.",
    }),
    Object.freeze({
      id: "storybook",
      name: "Storybook",
      description: "Gentle picture-book proportions with a round face and rosy cheeks.",
    }),
  ]);
  const CHARACTER_BODY_TYPES = Object.freeze(["balanced", "slim", "broad", "compact"]);
  const CHARACTER_OUTFITS = Object.freeze(Folk.OUTFITS.slice());
  const CHARACTER_ACCESSORIES = Object.freeze(Folk.ACCESSORIES.slice());
  const CHARACTER_ART_STYLE_IDS = new Set(CHARACTER_ART_STYLES.map((style) => style.id));

  function characterArtStyle(params) {
    return params && CHARACTER_ART_STYLE_IDS.has(params.artStyle) ? params.artStyle : "classic";
  }

  function humanPreviewCanvas(params, dir, frame) {
    return AtlasArt.canvasOf(Folk.sprite(normalizeHumanParams(params), dir == null ? 0 : dir, frame == null ? 1 : frame));
  }

  function humanPortraitCanvas(params) {
    return AtlasArt.canvasOf(Folk.portrait(normalizeHumanParams(params)));
  }

  const charsets = [];
  Folk.PEOPLE.forEach(([key, name, p]) => charsets.push({ key, name, kind: "human", params: p }));
  // Animals and monsters turn and walk like people do; objects never turn. A big
  // monster or object is painted on a canvas `tiles` wide.
  Folk.CREATURES.forEach(([key, name, draw, tiles]) => charsets.push({ key, name, kind: "human", creature: true, draw, tiles: tiles || 1 }));
  // `still`: the picture a door, a lever or a gate rests on until something opens it. Those
  // are painted at every step in between, so they can open slowly.
  Folk.OBJECTS.forEach(([key, name, draw, tiles, still]) => charsets.push(Object.assign({ key, name, kind: "object", draw, tiles: tiles || 1 }, still == null ? {} : { still, smooth: true })));

  // Draw part of a picture at any size and keep its pixels even: blow it up by
  // a whole number first, then shrink that smoothly.
  function drawScaled(g, image, sx, sy, sw, sh, dx, dy, dw, dh) {
    const up = dw / sw, n = Math.ceil(up);
    if (up <= 1 || up === n || sw * n > 1024) {
      g.imageSmoothingEnabled = up < 1;
      if (up < 1) g.imageSmoothingQuality = "high";
      g.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
      return;
    }
    const big = mkCanvas(Math.round(sw * n), Math.round(sh * n)), b = big.getContext("2d");
    b.imageSmoothingEnabled = false;
    b.drawImage(image, sx, sy, sw, sh, 0, 0, big.width, big.height);
    g.imageSmoothingEnabled = true;
    g.drawImage(big, 0, 0, big.width, big.height, dx, dy, dw, dh);
  }
  // How big a character is on the map belongs to its picture (assets.charSizes in
  // the project; 1 = one tile wide, as a picture nobody touched). A frame whose
  // canvas has more pixels than it covers on the map says so in `shown`: how wide
  // and tall it is there, in map pixels, and how wide its figure is. The renderers
  // go by that, so a detailed sheet stays sharp however small it stands.
  let charSizes = {};
  const MOST_DETAIL = 512; // pixels across one frame
  function charSize(key) {
    const size = Number(charSizes[key]);
    return size > 0 ? Math.min(4, Math.max(0.25, size)) : 1;
  }
  function setCharSizes(project) {
    charSizes = (project && project.assets && project.assets.charSizes) || {};
    charCache = {};
    flatCache = {};
  }
  /** The size at which a picture's own pixels fall on the map's, 1 if it has no more. */
  function charOwnSize(key) {
    const cs = charsets.find((c) => c.key === key);
    return cs && cs.external ? Math.min(4, Math.max(1, Math.round(cs.image.width / 3) / TILE)) : 1;
  }
  /** Where the painted figure is in the standing frame, in parts of the frame. */
  function figureOf(cs) {
    if (cs.figure && cs.figure.of === cs.image) return cs.figure;
    let left = 1, top = 1, right = 0, bottom = 0;
    try {
      const sw = Math.round(cs.image.width / 3), sh = Math.round(cs.image.height / 4), k = Math.min(1, 192 / Math.max(sw, sh));
      const c = mkCanvas(Math.max(1, Math.round(sw * k)), Math.max(1, Math.round(sh * k))), g = c.getContext("2d");
      g.drawImage(cs.image, sw, 0, sw, sh, 0, 0, c.width, c.height);
      const px = g.getImageData(0, 0, c.width, c.height).data;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        if (px[(y * c.width + x) * 4 + 3] < 40) continue;
        left = Math.min(left, x / c.width); right = Math.max(right, (x + 1) / c.width);
        top = Math.min(top, y / c.height); bottom = Math.max(bottom, (y + 1) / c.height);
      }
    } catch (e) { /* a picture that can't be read counts as all figure */ }
    if (right <= left) { left = top = 0; right = bottom = 1; }
    return cs.figure = { of: cs.image, left, top, right, bottom };
  }
  /** How far a character's head is above the tile they stand on, in map pixels. */
  function charRise(idx) {
    const cs = charsets[idx];
    if (!cs) return 0;
    const c = charFrameCanvas(idx, 0, 1), tall = (c.shown || { h: c.height }).h;
    return tall <= TILE ? 0 : Math.max(0, Math.round(tall * (1 - (cs.external ? figureOf(cs).top : 0)) - TILE));
  }
  // Imported walking sheets keep their own shape: one tile wide, as tall as the
  // artist drew them, with the feet on the bottom edge.
  function externalFrameCanvas(cs, dir, frame) {
    const image = cs.image, sw = image.width / 3, sh = image.height / 4;
    const h = Math.max(1, Math.min(TILE * 3, Math.round(TILE * sh / sw)));
    const w = Math.max(TILE, Math.min(MOST_DETAIL, Math.round(sw))), k = w / TILE;
    const c = mkCanvas(w, Math.round(h * k));
    drawScaled(c.getContext("2d"), image, frame * sw, dir * sh, sw, sh, 0, 0, c.width, c.height);
    if (k > 1) { const f = figureOf(cs); c.shown = { w: TILE, h, figure: TILE * (f.right - f.left) }; }
    return c;
  }
  /** The same frame at `size`. */
  function sizedFrame(c, size, figure) {
    const was = c.shown || { w: c.width, h: c.height, figure };
    if (size !== 1) c.shown = { w: was.w * size, h: was.h * size, figure: was.figure * size };
    return c;
  }

  let charCache = {}, flatCache = {};
  function charFrameCanvas(idx, dir, frame, forceEightDirections) {
    const cs = charsets[idx];
    const hasEightDirections = !!(
      cs && cs.kind === "human" && cs.params && (forceEightDirections || cs.params.directions === 8)
    );
    // Four-row sheets preserve diagonal gameplay facings with their matching
    // side pose. Generated eight-direction characters keep the authored corner.
    if (!hasEightDirections) {
      dir = dir === 4 || dir === 6 ? 1 : dir === 5 || dir === 7 ? 2 : dir;
    }
    if (dir < 0 || dir > (hasEightDirections ? 7 : 3)) dir = 0;
    if (!cs) return mkCanvas(TILE, TILE);
    if (!cs.smooth) frame = Math.round(frame);
    const k = idx + "_" + dir + "_" + frame;
    if (!charCache[k]) {
      if (cs.external) charCache[k] = externalFrameCanvas(cs, dir, frame);
      else if (cs.draw) {
        const across = Math.round(TILE * (cs.tiles || 1)), P = AtlasArt.pen(across, across);
        if (cs.kind === "object") cs.draw(P, frame); else cs.draw(P, dir, frame);
        charCache[k] = AtlasArt.canvasOf(P);
        if (across !== TILE) charCache[k].shown = { w: across, h: across, figure: across * 0.75 };
      } else charCache[k] = humanPreviewCanvas(cs.params, dir, frame);
      const f = cs.external ? figureOf(cs) : { left: 0, right: 0.75 };
      sizedFrame(charCache[k], charSize(cs.key), TILE * (f.right - f.left));
    }
    return charCache[k];
  }
  /** One of the battle poses (AtlasArt.people.POSES), the size of a walking frame, or
   *  null for pictures that have none. `hand`: where the near hand is, in its pixels. */
  function charPoseCanvas(idx, pose) {
    const cs = charsets[idx];
    if (!cs || cs.kind !== "human" || !cs.params || cs.external || cs.draw || !Folk.POSES.includes(pose)) return null;
    const k = idx + "_" + pose;
    if (!charCache[k]) {
      const P = Folk.posed(normalizeHumanParams(cs.params), pose);
      charCache[k] = sizedFrame(AtlasArt.canvasOf(P), charSize(cs.key), TILE * 0.75);
      charCache[k].hand = P.hand;
    }
    return charCache[k];
  }
  /** A frame in map pixels: as many as it covers on the flat map. */
  function charFlatCanvas(idx, dir, frame) {
    const c = charFrameCanvas(idx, dir, frame);
    if (!c.shown) return c;
    const k = idx + "_" + dir + "_" + frame;
    if (!flatCache[k]) {
      const w = Math.max(1, Math.round(c.shown.w)), h = Math.max(1, Math.round(c.shown.h));
      flatCache[k] = mkCanvas(w, h);
      drawScaled(flatCache[k].getContext("2d"), c, 0, 0, c.width, c.height, 0, 0, w, h);
    }
    return flatCache[k];
  }

  // ---- custom (generated) characters ----
  const HAIR_STYLES = Folk.HAIR.slice();
  function humanColor(value, fallback) {
    return /^#[0-9a-f]{6}$/i.test(String(value || "")) ? String(value).toLowerCase() : fallback;
  }
  function normalizeHumanParams(params) {
    const normalized = Object.assign({}, params || {});
    normalized.artStyle = characterArtStyle(normalized);
    normalized.bodyType = CHARACTER_BODY_TYPES.includes(normalized.bodyType) ? normalized.bodyType : "balanced";
    normalized.outfit = CHARACTER_OUTFITS.includes(normalized.outfit) ? normalized.outfit : "tunic";
    normalized.accessory = CHARACTER_ACCESSORIES.includes(normalized.accessory) ? normalized.accessory : "none";
    normalized.accessory2 = CHARACTER_ACCESSORIES.includes(normalized.accessory2) ? normalized.accessory2 : "none";
    normalized.directions = normalized.directions === 8 ? 8 : 4;
    normalized.style = HAIR_STYLES.includes(normalized.style) ? normalized.style : "short";
    normalized.skin = humanColor(normalized.skin, "#f0c8a0");
    normalized.hair = humanColor(normalized.hair, "#75442b");
    normalized.shirt = humanColor(normalized.shirt, "#3567a5");
    normalized.pants = humanColor(normalized.pants, "#273b5c");
    normalized.hat = humanColor(normalized.hat, "#d1a84b");
    normalized.accent = humanColor(normalized.accent, normalized.hat);
    normalized.eyes = humanColor(normalized.eyes, "#2d3348");
    return normalized;
  }
  function registerHuman(key, name, params) {
    params = normalizeHumanParams(params);
    const i = charsets.findIndex((c) => c.key === key);
    if (i >= 0) {
      charsets[i].name = name;
      charsets[i].params = params;
      for (const k of Object.keys(charCache)) {
        if (k.startsWith(i + "_")) { delete charCache[k]; delete flatCache[k]; }
      }
      return i;
    }
    charsets.push({ key, name, kind: "human", params, custom: true });
    return charsets.length - 1;
  }
  function removeCharset(key) {
    const i = charsets.findIndex((c) => c.key === key && c.custom);
    if (i < 0) return false;
    charsets.splice(i, 1);
    charCache = {}; flatCache = {}; // indices shifted — drop everything
    return true;
  }
  function registerCustomChars(list) {
    (list || []).forEach((c) => registerHuman(c.key, c.name, c.params));
  }
  // Full walking sheet: standard 3x4, or extended 3x8 for generated characters.
  // The row order matches the runtime: D, L, R, U, DL, DR, UL, UR.
  function charSheetCanvas(idx, requestedDirections) {
    const cs = charsets[idx];
    const directions = requestedDirections === 8 || (
      requestedDirections == null && cs && cs.kind === "human" && cs.params && cs.params.directions === 8
    ) ? 8 : 4;
    const { width: colW, height: rowH } = charFrameCanvas(idx, 0, 1);
    const c = mkCanvas(colW * 3, rowH * directions), g = c.getContext("2d");
    for (let dir = 0; dir < directions; dir++) {
      for (let f = 0; f < 3; f++) {
        g.drawImage(charFrameCanvas(idx, dir, f, directions === 8), f * colW, dir * rowH);
      }
    }
    return c;
  }
  function drawChar(ctx, idx, dir, frame, dx, dy) {
    if (idx < 0) return;
    placeChar(ctx, charFrameCanvas(idx, dir, frame), dx, dy, () => charFlatCanvas(idx, dir, frame));
  }
  /** Stand a frame (or a tinted copy of one) on its tile. Bigger art rises from
   *  the same feet and spreads evenly to both sides. `flat` gives it in map
   *  pixels, which is quicker and smoother unless the map is seen from close by. */
  function placeChar(ctx, sprite, dx, dy, flat) {
    const s = sprite.shown;
    if (!s) return ctx.drawImage(sprite, dx, dy + TILE - sprite.height);
    const x = dx + (TILE - s.w) / 2, y = dy + TILE - s.h;
    if (flat && ctx.getTransform().a <= 1) return ctx.drawImage(flat(), Math.round(x), Math.round(y));
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = sprite.width > s.w;
    ctx.drawImage(sprite, x, y, s.w, s.h);
    ctx.imageSmoothingEnabled = smooth;
  }
  function charsetIndex(key) {
    return charsets.findIndex((c) => c.key === key);
  }
  const FACE = Folk.FACE;
  const faceCache = new Map();
  /** A 96px portrait: the matching imported face, a painted one, or a close-up
   *  of the sprite. Always a fresh canvas, because callers place it on the page. */
  function faceCanvas(idx) {
    const c = mkCanvas(FACE, FACE), g = c.getContext("2d");
    const cs = charsets[idx];
    if (!cs) return c;
    const face = faceByName.get(cs.assetName || cs.key);
    if (face) {
      const k = Math.min(FACE / face.image.width, FACE / face.image.height);
      const w = Math.round(face.image.width * k), h = Math.round(face.image.height * k);
      drawScaled(g, face.image, 0, 0, face.image.width, face.image.height, (FACE - w) >> 1, FACE - h, w, h);
      return c;
    }
    if (cs.params) {
      const look = JSON.stringify(cs.params);
      if (!faceCache.has(look)) {
        if (faceCache.size > 80) faceCache.clear(); // the generator tries many looks
        faceCache.set(look, humanPortraitCanvas(cs.params));
      }
      g.drawImage(faceCache.get(look), 0, 0);
      return c;
    }
    if (cs.external) {
      // Head and shoulders: big heads fill their figure's width, a tall slim
      // figure is cut off at the waist.
      const f = figureOf(cs), sw = cs.image.width / 3, sh = cs.image.height / 4;
      const wide = (f.right - f.left) * sw, tall = (f.bottom - f.top) * sh;
      const side = Math.max(1, Math.round(Math.min(wide * 1.15, tall * 0.7)));
      const x = Math.round(sw + ((f.left + f.right) / 2) * sw - side / 2), y = Math.max(0, Math.round(f.top * sh - side * 0.04));
      drawScaled(g, cs.image, Math.max(Math.round(sw), Math.min(Math.round(sw * 2) - side, x)), y, side, side, 0, 0, FACE, FACE);
      return c;
    }
    g.imageSmoothingEnabled = false;
    g.drawImage(charFrameCanvas(idx, 0, 1), 0, 0, FACE, FACE);
    return c;
  }

  // ---------- enemy battlers ----------
  const Battlers = AtlasArt.battlers;
  const ENEMY_TYPES = Battlers.KINDS.concat(Battlers.MORE);
  let enemyCache = {};
  function enemyCanvas(type, color, size) {
    size = size || 132;
    const k = type + "_" + color + "_" + size;
    if (!enemyCache[k]) {
      const custom = externalByKey.get(type);
      if (custom && custom.type === "enemies") {
        const c = mkCanvas(size, size), image = custom.image;
        const scale = Math.min(size / image.width, size / image.height);
        const w = Math.max(1, Math.round(image.width * scale)), h = Math.max(1, Math.round(image.height * scale));
        drawScaled(c.getContext("2d"), image, 0, 0, image.width, image.height, (size - w) >> 1, size - h, w, h);
        enemyCache[k] = c;
      } else {
        enemyCache[k] = AtlasArt.canvasOf(Battlers.monster(type, color || "#5aa84f", size));
      }
    }
    return enemyCache[k];
  }

  /** How big to draw an enemy in battle: `base`, except that giants, tiny ones and large
   *  imported art get more room instead of being squeezed. */
  function enemySize(type, base) {
    const custom = externalByKey.get(type);
    if (custom && custom.type === "enemies") {
      const native = Math.max(custom.image.width, custom.image.height);
      return Math.round(Math.max(base, Math.min(native, base * 1.7)));
    }
    return Math.round(base * (Battlers.SIZES[type] || 1));
  }

  // ---------- scenery (battle backgrounds, parallax skies, the title) ----------
  // Built-in scenes are named "atlas:scene/<name>" wherever a picture can go.
  const SCENE_PREFIX = "atlas:scene/";
  const SCENES = Object.keys(Battlers.SCENES).map((id) => ({ key: SCENE_PREFIX + id, name: Battlers.SCENES[id][0] }));
  const sceneCache = {};
  function sceneCanvas(key) {
    const id = String(key || "").startsWith(SCENE_PREFIX) ? key.slice(SCENE_PREFIX.length) : key;
    if (!sceneCache[id]) {
      const P = id === "title" ? Battlers.title() : Battlers.backdrop(id);
      if (!P) return null;
      // Twice the size, so the pixels stay square on the default screen.
      const small = AtlasArt.canvasOf(P), c = mkCanvas(small.width * 2, small.height * 2), g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.drawImage(small, 0, 0, c.width, c.height);
      sceneCache[id] = { canvas: c, url: null };
    }
    return sceneCache[id].canvas;
  }
  /** A picture address for a built-in scene; null when the key names none. */
  function sceneUrl(key) {
    if (!String(key || "").startsWith(SCENE_PREFIX)) return null;
    const canvas = sceneCanvas(key);
    if (!canvas) return null;
    const entry = sceneCache[key.slice(SCENE_PREFIX.length)];
    if (!entry.url) entry.url = canvas.toDataURL("image/png");
    return entry.url;
  }
  /** The scene that suits a spot on a map, judged by the ground tile there. */
  function sceneForTile(id) {
    const def = tiles[id];
    return SCENE_PREFIX + Battlers.sceneFor(def && def.art);
  }

  let preparedExternal = null;
  let artVersion = 0; // goes up whenever tile art may have changed
  function bindExternalAssets(project) {
    artVersion++;
    project.assets = project.assets || {};
    const saved = project.assets.tiles = project.assets.tiles || {};
    // Tile numbers past the first 58 belong to the project, so start clean: a
    // different project may give the same tile another number.
    const before = {};
    for (let id = BASE_TILES; id < tiles.length; id++) {
      const old = tiles[id];
      if (!old) continue;
      before[old.key] = id;
      delete T[old.key];
      if (old.art) delete T[old.art];
      delete tileCache[id];
    }
    tiles.length = BASE_TILES;
    const taken = new Set(Object.values(saved).map(Number));
    let nextTileId = Math.max(BASE_TILES, 1 + [...taken].reduce((max, id) => Math.max(max, id || 0), 0));
    const place = (def) => {
      let id = saved[def.key];
      if (id == null) {
        // Keep the number this session already painted with when it is still free.
        const was = before[def.key];
        id = was != null && !taken.has(was) ? was : nextTileId;
        saved[def.key] = id;
        taken.add(id);
        nextTileId = Math.max(nextTileId, id + 1);
      }
      while (tiles.length <= id) tiles.push(null);
      tiles[id] = def;
      T[def.key] = id;
      if (def.art) T[def.art] = id;
      delete tileCache[id];
    };
    EXTRA_TILES.forEach(place);
    for (const item of preparedExternal || []) {
      const key = assetKey(item.type, item.name);
      item.key = key;
      // externalByKey mirrors external[type] membership (every push below is
      // paired with this set), so it doubles as the O(1) duplicate check — a
      // per-item array scan went quadratic on thousand-tile libraries.
      const known = externalByKey.has(key);
      externalByKey.set(key, item);
      if (!known) external[item.type].push(item);

      if (item.type === "characters") {
        // Flipbook sheets (Phase 6 importers) live under "characters" but are
        // NOT walking charsets: keep them out of the sprite pickers while the
        // externalByKey registration above still serves playback + export.
        if (item.meta && item.meta.charset === false) continue;
        const existing = charsets.find((c) => c.key === key);
        if (existing) {
          existing.image = item.image;
        } else {
          charsets.push({
            key, name: displayName(item.name), kind: "human", external: true,
            assetName: item.name, image: item.image,
          });
        }
      } else if (item.type === "facesets") {
        faceByName.set(item.name, item);
      } else if (item.type === "enemies") {
        if (!ENEMY_TYPES.includes(key)) ENEMY_TYPES.push(key);
      } else if (item.type === "tilesets") {
        const terrain = /\.terrain$/i.test(item.name);
        const pass = terrain || /\.pass$/i.test(item.name);
        place({
          key,
          name: displayName(item.name),
          pass,
          terrain,
          external: true,
          assetName: item.name,
          image: item.image,
          draw(g) {
            g.imageSmoothingEnabled = item.image.width > TILE * 1.5;
            g.drawImage(item.image, 0, 0, TILE, TILE);
          },
        });
      }
    }
    setCharSizes(project);
    enemyCache = {};
    return project;
  }
  // One in-flight discover+prepare, shared by boot and any mid-boot register
  // call (boot no longer blocks the UI on this, so callers can overlap now).
  let preparingExternal = null;
  async function ensurePreparedExternal() {
    if (!preparedExternal) {
      if (!preparingExternal) {
        preparingExternal = (async () => prepareExternalAssets(await discoverExternalAssets()))();
      }
      const prepared = await preparingExternal;
      // registerExternalAssets may have appended while we awaited — never
      // clobber a cache that materialized in the meantime.
      if (!preparedExternal) preparedExternal = prepared;
    }
    return preparedExternal;
  }
  async function loadExternalAssets(project) {
    await ensurePreparedExternal();
    return bindExternalAssets(project);
  }
  // Live registration for assets imported mid-session (Phase 6): prepare the
  // new {type,name,src} entries and bind them into the running registries
  // without a reload. Entries already prepared (same type+name+src) are
  // skipped, so callers may pass the whole library list; a same-key entry
  // with a NEW src re-binds and shadows the old image (bind order wins).
  async function registerExternalAssets(items, project) {
    // Discovery must run before the cache is appended to, or a pre-boot call
    // would mark it warm and the shipped img/ catalog would never load.
    await ensurePreparedExternal();
    const prepared = new Set((preparedExternal || []).map((p) => p.type + "\0" + p.name + "\0" + p.src));
    const fresh = (items || []).filter((item) =>
      item && external[item.type] !== undefined && item.src &&
      !prepared.has(item.type + "\0" + item.name + "\0" + item.src));
    if (fresh.length) preparedExternal = (preparedExternal || []).concat(await prepareExternalAssets(fresh));
    return bindExternalAssets(project);
  }
  // Imported art that was taken out of the game leaves every list at once.
  function forgetExternalAssets(keys, project) {
    const gone = new Set(keys);
    const mine = (item) => gone.has(assetKey(item.type, item.name)) && /^blob:/.test(item.src);
    preparedExternal = (preparedExternal || []).filter((item) => !mine(item));
    for (const key of gone) {
      const item = externalByKey.get(key);
      if (!item) continue;
      externalByKey.delete(key);
      external[item.type] = external[item.type].filter((other) => other !== item);
      if (item.type === "facesets") faceByName.delete(item.name);
      const pose = charsets.findIndex((c) => c.key === key);
      if (pose >= 0) charsets.splice(pose, 1);
      const enemy = ENEMY_TYPES.indexOf(key);
      if (enemy >= 0) ENEMY_TYPES.splice(enemy, 1);
    }
    return bindExternalAssets(project); // art that ships with RPGAtlas under the same name comes back
  }
  function collectUsedExternalKeys(project) {
    const used = new Set();
    const use = (key) => { if (externalByKey.has(key)) used.add(key); };
    // Anything in the project that names a picture counts, wherever it sits.
    // Tile layers are number arrays; "assets" is the registry, not a use.
    const walk = (node) => {
      if (typeof node === "string") {
        if (!node.startsWith(EXTERNAL_PREFIX)) return;
        use(node);
        const character = externalByKey.get(node);
        if (!character || character.type !== "characters") return;
        const face = external.facesets.find((item) => item.name === character.name);
        if (face) use(face.key);
      } else if (Array.isArray(node)) {
        if (typeof node[0] !== "number") node.forEach(walk);
      } else if (node && typeof node === "object") Object.values(node).forEach(walk);
    };
    for (const part of Object.keys(project)) if (part !== "assets") walk(project[part]);
    const useTiles = (cells) => {
      for (const raw of cells || []) {
        const tile = tiles[raw & 0x0fffffff]; // the top bits flip and turn the tile
        if (tile && tile.external) use(tile.key);
      }
    };
    const useLayers = (layers) => (layers || []).forEach((layer) => { useTiles(layer.data); useLayers(layer.children); });
    for (const map of project.maps || []) {
      Object.values(map.layers || {}).forEach(useTiles);
      useLayers(map.layersAdv);
      for (const piece of (map.build && map.build.pieces) || []) {
        useTiles([piece.top, piece.front, piece.side]);
        useTiles(Object.values(piece.paint || {}));
      }
    }
    return used;
  }
  function blobDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
  async function exportUsedExternalAssets(project) {
    const used = collectUsedExternalKeys(project);
    const result = [];
    for (const key of used) {
      const item = externalByKey.get(key);
      if (!item) continue;
      const src = item.src.startsWith("data:") ? item.src : await blobDataUrl(await (await fetch(item.src)).blob());
      // meta rides along so exported games keep flipbook sheets (meta.charset
      // === false) out of the charset registry too.
      result.push(item.meta ? { type: item.type, name: item.name, src, meta: item.meta } : { type: item.type, name: item.name, src });
    }
    return result;
  }
  function assetLabel(key) {
    const item = externalByKey.get(key);
    if (item) return displayName(item.name);
    if (/^asset:audio\//.test(key)) return displayName(key.slice(12));
    const scene = SCENES.find((s) => s.key === key);
    return scene ? scene.name : Battlers.KINDS.concat(Battlers.MORE).includes(key) ? Battlers.label(key) : key;
  }

  return {
    TILE, PALETTE_COLS, paletteCols, tiles, T, drawTile, tileCanvas, tilesetCanvas, tileMaterial,
    charsets, charsetIndex, drawChar, placeChar, charFrameCanvas, charPoseCanvas, charFlatCanvas, charSize, charOwnSize, setCharSizes, charRise, faceCanvas, charSheetCanvas,
    HAIR_STYLES, CHARACTER_ART_STYLES, CHARACTER_BODY_TYPES, CHARACTER_OUTFITS, CHARACTER_ACCESSORIES,
    humanPreviewCanvas, humanPortraitCanvas, registerHuman, removeCharset, registerCustomChars,
    ENEMY_TYPES, enemyCanvas, enemySize, SCENES, sceneCanvas, sceneUrl, sceneForTile, assetLabel, loadExternalAssets, bindExternalAssets, registerExternalAssets, forgetExternalAssets, exportUsedExternalAssets,
    get artVersion() { return artVersion; },
    ICON_SIZE, BASE_ICON_COUNT, get ICON_COUNT() { return iconCount; }, loadIconSet, iconIds, iconSpan, iconHtml, iconCanvas,
    inputGlyphCanvas, inputGlyphDataUrl, inputGlyphHtml,
  };
})();

if (typeof window !== "undefined") window.Assets = Assets;
