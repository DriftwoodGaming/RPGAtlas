import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// A data: URL has no folder, so a module's own "./" imports are inlined first.
async function moduleUrl(relativePath) {
  let source = await fs.readFile(path.join(root, relativePath), "utf8");
  for (const [whole, from] of [...source.matchAll(/ from "(\.[^"]+)"/g)]) {
    const url = await moduleUrl(path.join(path.dirname(relativePath), from));
    source = source.replace(whole, ` from "${url}"`);
  }
  return "data:text/javascript;base64," + Buffer.from(source).toString("base64");
}
const importBrowserModule = async (relativePath) => import(await moduleUrl(relativePath));
// Some runtime files (e.g. runtime/messages.js) are loaded as classic <script>s in the
// browser and export via the window global rather than ESM exports. Evaluate those the
// same way the browser does, with a window shim, and return what they hung off it.
async function importClassicScript(relativePath, sandbox = {}) {
  const source = await fs.readFile(path.join(root, relativePath), "utf8");
  const context = vm.createContext({ window: {}, console, ...sandbox });
  vm.runInContext(source, context, { filename: relativePath });
  return context.window;
}
const {
  buildStandaloneGame,
  exportProjectFile,
  loadStoredProject,
  safeFileName,
  saveProject,
} = await importBrowserModule("js/editor/project-io.js");
const { createMessageSystem } = await importClassicScript("js/runtime/messages.js");
const {
  createEditorI18n,
  EDITOR_LOCALE_STORAGE_KEY,
  normalizeEditorLocale,
} = await importBrowserModule("js/editor/i18n.js");

class MemoryStorage {
  constructor(entries = {}) {
    this.entries = new Map(Object.entries(entries));
  }
  getItem(key) {
    return this.entries.has(key) ? this.entries.get(key) : null;
  }
  setItem(key, value) {
    this.entries.set(key, String(value));
  }
  removeItem(key) {
    this.entries.delete(key);
  }
}

assert.equal(normalizeEditorLocale("fr-CA"), "fr");
assert.equal(normalizeEditorLocale("unknown"), "en");
assert.equal(normalizeEditorLocale("pt-BR"), "pt");
assert.equal(normalizeEditorLocale("it-IT"), "it");
assert.equal(normalizeEditorLocale("ru-RU"), "ru");
assert.equal(normalizeEditorLocale("ja-JP"), "ja");
assert.equal(normalizeEditorLocale("ko_KR"), "ko");
assert.equal(normalizeEditorLocale("zh"), "zh-cn");
assert.equal(normalizeEditorLocale("zh-CN"), "zh-cn");
assert.equal(normalizeEditorLocale("zh-Hans-SG"), "zh-cn");
assert.equal(normalizeEditorLocale("zh-TW"), "zh-tw");
assert.equal(normalizeEditorLocale("zh-Hant-HK"), "zh-tw");
const localeStorage = new MemoryStorage();
const i18n = createEditorI18n({ storage: localeStorage, browserLocale: "es-MX" });
assert.equal(i18n.locale, "es");
assert.equal(i18n.t("Save Project"), "Guardar proyecto");
assert.equal(i18n.t("Untranslated editor text"), "Untranslated editor text");
assert.equal(
  i18n.t("Heights — painting {value} with {tool}", { value: 3, tool: "Lápiz" }),
  "Heights — painting 3 with Lápiz",
);
i18n.setLocale("de-DE");
assert.equal(i18n.locale, "de");
assert.equal(i18n.t("Maps"), "Karten");
assert.equal(localeStorage.getItem(EDITOR_LOCALE_STORAGE_KEY), "de");
assert.deepEqual(
  i18n.locales().map((locale) => locale.id),
  ["en", "es", "fr", "de", "ja", "zh-tw", "zh-cn", "pt", "ko", "it", "ru"],
);

const storage = new MemoryStorage({
  driftwood_project: JSON.stringify({ meta: { engine: "driftwood" }, system: {} }),
});
const migrated = loadStoredProject(storage, (project) => ({
  ...project,
  meta: { engine: "rpgatlas", version: 3 },
}));
assert.equal(migrated.meta.engine, "rpgatlas");
assert.ok(storage.getItem("rpgatlas_project"));
assert.equal(storage.getItem("driftwood_project"), null);

saveProject(storage, { meta: { engine: "rpgatlas" } });
assert.match(storage.getItem("rpgatlas_project"), /rpgatlas/);
assert.equal(safeFileName("My: Game!", "fallback"), "My_Game");

const originalShowSaveFilePicker = globalThis.showSaveFilePicker;
try {
  let pickerOptions = null;
  const pickerWrites = [];
  globalThis.showSaveFilePicker = async (options) => {
    pickerOptions = options;
    return {
      name: "Chosen_Project.json",
      async createWritable() {
        return {
          async write(blob) {
            pickerWrites.push(await blob.text());
          },
          async close() {
            pickerWrites.push("closed");
          },
        };
      },
    };
  };
  const pickedExport = await exportProjectFile({
    meta: { engine: "rpgatlas" },
    system: { title: "Picker: Quest!" },
  });
  assert.equal(pickerOptions.suggestedName, "Picker_Quest.json");
  assert.equal(pickerOptions.startIn, "downloads");
  assert.deepEqual(pickerOptions.types[0].accept, { "application/json": [".json"] });
  assert.deepEqual(pickedExport, { method: "picker", fileName: "Chosen_Project.json" });
  assert.match(pickerWrites[0], /"title": "Picker: Quest!"/);
  assert.equal(pickerWrites[1], "closed");

  globalThis.showSaveFilePicker = async () => {
    const error = new Error("cancelled");
    error.name = "AbortError";
    throw error;
  };
  assert.deepEqual(
    await exportProjectFile({ system: { title: "Cancel Test" } }),
    { cancelled: true, fileName: "Cancel_Test.json" },
  );
} finally {
  globalThis.showSaveFilePicker = originalShowSaveFilePicker;
}

const messages = createMessageSystem({
  Assets: {},
  el() {},
  esc(value) {
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  },
  getPlugins: () => ({
    textProcessors: [(html) => html.replace("Gold", "<b>Gold</b>")],
  }),
  getProject: () => ({
    actors: [{ id: 2, name: "Mira" }],
    system: { currency: "Gold" },
  }),
  getState: () => ({ vars: { 4: 12 }, gold: 90 }),
  getUiLayer() {},
  pushUI() {},
  removeUI() {},
});
assert.equal(messages.convertText("\\n[2] has \\v[4]."), "Mira has 12.");
assert.equal(messages.richText("\\g"), "90 <b>Gold</b>");

// The engine no longer ships as a fetchable classic script; the standalone
// export inlines the single-file player bundle (PLAYER_BUNDLE_FILE) that the
// Vite atlas-player-bundle plugin produces. Bundle src/engine/main.ts here with
// esbuild the same way the plugin does, and serve it from the fetch shim so the
// export template exercises the real bundled engine (not a stub).
const { build } = await import("esbuild");
const playerBundle = (await build({
  entryPoints: [path.join(root, "src", "engine", "main.ts")],
  bundle: true,
  format: "iife",
  minify: false,
  write: false,
  platform: "browser",
  logLevel: "silent",
})).outputFiles[0].text;

const originalFetch = globalThis.fetch;
const originalFileReader = globalThis.FileReader;
globalThis.fetch = async (resource) => {
  const url = String(resource);
  // Match how a built/dist editor fetches the player bundle (relative filename).
  if (url === "player-bundle.js" || url.endsWith("/player-bundle.js")) {
    return new Response(playerBundle, { status: 200 });
  }
  const filePath = path.join(root, url.replace(/\//g, path.sep));
  try {
    const bytes = await fs.readFile(filePath);
    return new Response(bytes, { status: 200 });
  } catch {
    return new Response("", { status: 404 });
  }
};
globalThis.FileReader = class {
  readAsDataURL(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = "data:application/octet-stream;base64," +
        Buffer.from(buffer).toString("base64");
      this.onload();
    }, (error) => {
      this.error = error;
      this.onerror();
    });
  }
};

try {
  const game = await buildStandaloneGame(
    { system: { title: "Module Test" } },
    { exportUsedExternalAssets: async () => [] },
  );
  assert.equal(game.baseName, "Module_Test");
  // messages.js ships as a classic script that hangs createMessageSystem off window
  // (matching index.html/play.html); engine.js then runs as a module and reads it.
  assert.match(game.html, /window\.createMessageSystem = createMessageSystem;/);
  assert.match(game.html, /<script type="module">/);
  if (process.env.RPGATLAS_WRITE_STANDALONE_SMOKE) {
    await fs.writeFile(path.join(root, "tests", "standalone-smoke.html"), game.html);
  }
} finally {
  globalThis.fetch = originalFetch;
  globalThis.FileReader = originalFileReader;
}

console.log("Module tests passed.");
