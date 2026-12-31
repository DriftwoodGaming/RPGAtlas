/* RPGAtlas — tests-unit/i18n-parity.test.ts
   Phase 7 Stage C: the i18n anti-rot gate. Computes the editor-chrome key set
   from the real sources — index.html data-i18n attributes, every command
   `label:` registered in workspace.ts / dock/panels.ts, the tool/layer label
   tables, plus a curated list of status templates and dialog strings — and
   asserts every locale defines exactly that set: no missing keys (a new
   command shipped without translations) and no orphans (a renamed key left
   rotting in a dictionary). GPL-3.0-or-later. */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EDITOR_LOCALE_MESSAGES } from "../js/editor/i18n.js";
import { STUDIO_KEYS } from "../js/editor/i18n-studio.js";

const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

/** Keys used through t() that no source regex can find mechanically:
 *  status templates, the language dialog, and status fragments. New chrome
 *  strings added via t() belong here (the test fails loudly otherwise). */
const CURATED_KEYS = [
  "Event mode (double-click = new/edit, drag = move, right-click = menu)",
  "Passability (click cycles auto → ✕ block → ○ pass → ⌒ ledge)",
  "Heights — painting {value} with {tool} (keys 0–9 set the value, right-click picks, Eraser clears)",
  "Regions — painting id {value} with {tool} (digits set the id, -/= step it, right-click picks, Eraser clears)",
  "Click the map to set the start position",
  "selection", "brush", "passable", "blocked", "override",
  "saved", "unsaved", "save failed",
  "Interface Language", "Language", "UI Font Size",
  "Choose the language used by the editor. Project content is not translated.",
  "Apply", "Close", "Cancel", "Confirm", "OK", "Save", "Delete",
  // Advanced Map Editor chrome (Phase 8 Stage A, src/editor/advanced/adv-panel.ts)
  // Tile palette filter (map-editor/palette.ts)
  "My Tiles",
  "Map Tree", "Layers", "Events", "Collision",
  "New Folder…", "Rename…", "Folder name",
  // Advanced Map Editor — layers CRUD & tools (Phase 8 Stage B, adv-layers.ts)
  "Add Layer", "Add Group", "Group Layer", "Ungroup", "Move Up", "Move Down",
  "Delete Layer", "Layer name", "Group", "Toggle Visibility", "Toggle Lock",
  "Opacity", "Blend", "Tint", "Clear Tint", "Draw slot",
  "Below characters", "Above (overhead)",
  // Terrain & Autotile Studio chrome (Phase 8 Stage C, terrain-studio.ts).
  // Help/body text falls back to English by design; these are the labels,
  // headings, step names, buttons and kind names the wizard exposes as chrome.
  "Terrain", "Terrain & Autotile Studio…", "Open the Terrain & Autotile Studio",
  "Studio: Source", "Studio: Layout", "Studio: Terrain Types", "Studio: Rules", "Studio: Preview",
  "Source sheet", "Layout", "Rules", "Preview", "Arrangement", "Name",
  "Choose Image…", "Quick A2 Import…", "Add Variation…",
  "Save Draft", "Create Terrain Brush", "Back", "Next", "Use this", "Auto-detected",
  "Animation", "Animate this terrain", "Frames", "FPS", "Variations", "Weight",
  "Pattern completion",
  "Terrain (A2 · 47-blob)", "Edge / Fence (16)", "Corner (16)",
  "Animated (A1)", "Building (A3)", "Wall (A4)",
  // Stamps, tile transforms & palette (Phase 8 Stage E, adv-rail/adv-stamps/
  // adv-dialogs). Command labels (Flip/Rotate/Save Selection/Random Scatter)
  // are collected from panels.ts; these are the rail/dialog strings used via t().
  "Stamps", "Stamp",
  "Search tiles…", "All Tiles", "Water", "Floor", "Walls",
  "Nature", "Objects", "Other", "No tiles match your search.",
  "Showing {shown} of {total} tiles — search or pick a category to find the rest.",
  "Capture Selection", "Place Stamp", "Scatter %",
  "No stamps yet — select an area in the Map editor, then Capture Selection.",
  "Brush transform (X flip / Y flip / R rotate)",
  // Advanced Map Editor — Objects & gameplay zones (Phase 8 Stage D, adv-objects.ts)
  "New zone kind", "Zones", "Zone name", "Kind", "Delete Zone",
  "Encounter", "Transfer", "Sound", "Weather", "Spawn Point", "Navigation", "Custom",
  "Select / Edit", "Rectangle Zone", "Ellipse Zone", "Polygon Zone", "Point Zone",
  "Encounter rate", "Troops", "Test Encounter in This Area", "Destination", "Facing",
  "Pick Destination", "Keep facing", "Down", "Left", "Right", "Up",
  "Audio key", "Volume", "Falloff", "None", "Linear (by distance)", "Power",
  // Advanced Map Editor — Automap Rules drawer (Phase 8 Stage F, adv-automap.ts).
  // Predicate/action kind labels + drawer chrome; command labels (Automap
  // Rules… / Preview / Apply) are auto-collected from panels.ts. Longer hints,
  // tooltips, IF/AND/THEN glyphs, and select fallbacks stay English by design.
  "Automap", "Add Rule", "Add condition", "Add action", "Delete Rule",
  "Terrain is", "Tile is", "Near", "Not near", "Region is", "Passable",
  "Place tile", "Place stamp", "Set region", "Tile",
];

/** Command labels that are dynamic composites or deliberately English-only
 *  (plugin-manager status chips are diagnostics, not chrome). */
const LABEL_EXCLUDES = new Set(["duplicate id", "missing id", "missing dep"]);

function requiredKeys(): Set<string> {
  const keys = new Set<string>(CURATED_KEYS);
  // 1. Static chrome: index.html data-i18n / data-i18n-title attributes.
  for (const m of read("index.html").matchAll(/data-i18n(?:-title)?="([^"]+)"/g)) {
    keys.add(m[1]);
  }
  // 2. Registered commands + menu names (localized via actionLabel()/t()).
  for (const file of ["src/editor/workspace.ts", "src/editor/dock/panels.ts", "src/editor/studio/commands.ts"]) {
    for (const m of read(file).matchAll(/label: "([^"]+)"/g)) {
      if (!LABEL_EXCLUDES.has(m[1])) keys.add(m[1]);
    }
  }
  // 2b. Dock panel tab captions (localized via panelTitle()).
  for (const m of read("src/editor/dock/panels.ts").matchAll(/registerDockPanel\(\{ id: [^,]+, title: "([^"]+)"/g)) {
    keys.add(m[1]);
  }
  // 3. Tool/layer label tables (menu items + status line fragments).
  // editor-state.ts is window-bound (reads RPGAtlasDeps at import), so pull
  // the two constant tables out of the source text.
  const editorState = read("src/editor/editor-state.ts");
  const tables = editorState.match(/(?:LAYER|TOOL)_LABELS[^=]*= \{[^}]+\}/g) || [];
  expect(tables.length).toBe(2);
  for (const table of tables) {
    for (const m of table.matchAll(/: "([^"]+)"/g)) keys.add(m[1]);
  }
  // 4. Atlas Studio: mood names, plus the labels its panels build by hand. Those
  // live in i18n-studio.js, and each must still be written somewhere in Studio.
  for (const m of read("src/shared/moods.ts").matchAll(/name: "([^"]+)"/g)) keys.add(m[1]);
  for (const k of STUDIO_KEYS) keys.add(k);
  return keys;
}

const STUDIO_SOURCES = [
  ...readdirSync(join(root, "src/editor/studio")).map((f) => "src/editor/studio/" + f),
  "src/editor/dock/panels.ts", "src/editor/workspace.ts", "src/editor/theme.ts", "src/editor/updates.ts", "src/editor/map-editor/status.ts",
  "src/editor/map-editor/map-list.ts", "src/editor/billboard-choice.ts", "src/shared/moods.ts", "src/shared/piece-library.ts",
];

describe("Atlas Studio labels", () => {
  it("are all still in use (no stale rows in i18n-studio.js)", () => {
    const code = STUDIO_SOURCES.map(read).join("\n");
    expect(STUDIO_KEYS.filter((k) => !code.includes(JSON.stringify(k)))).toEqual([]);
  });
  it("have a word in every column", () => {
    for (const pack of Object.values(EDITOR_LOCALE_MESSAGES) as { messages: Record<string, string> }[]) {
      expect(STUDIO_KEYS.filter((k) => !pack.messages[k])).toEqual([]);
    }
  });
});

describe("editor i18n dictionaries", () => {
  const required = requiredKeys();
  const locales = Object.entries(EDITOR_LOCALE_MESSAGES) as Array<
    [string, { label: string; messages: Record<string, string> }]
  >;

  it("collects a plausible chrome key set from the sources", () => {
    // Sanity floor so a broken regex can't silently pass an empty set.
    expect(required.size).toBeGreaterThan(80);
  });

  for (const [id, pack] of locales) {
    it(`${id}: defines every chrome key (no missing translations)`, () => {
      const missing = [...required].filter(
        (k) => !Object.prototype.hasOwnProperty.call(pack.messages, k),
      );
      expect(missing).toEqual([]);
    });
    it(`${id}: carries no orphaned keys (no stale dictionary entries)`, () => {
      const orphans = Object.keys(pack.messages).filter((k) => !required.has(k));
      expect(orphans).toEqual([]);
    });
    it(`${id}: no empty or identity placeholder values in template keys`, () => {
      for (const [k, v] of Object.entries(pack.messages) as Array<[string, string]>) {
        expect(v, `${id} → ${k}`).toBeTruthy();
        // Template keys must keep their {placeholders} intact.
        for (const ph of k.match(/\{\w+\}/g) || []) {
          expect(v).toContain(ph);
        }
      }
    });
  }
});
