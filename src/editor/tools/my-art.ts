/* RPGAtlas — src/editor/tools/my-art.ts
   Resource Manager ▸ Your Art: everything the person brought into this game
   through the import-assets folder, what still needs help, and a way to rename a
   thing or take it out again. Nothing is brought in here: the folder does that.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, editorState as S, editorHooks } from "../editor-state";
import { h } from "../dom";
import { modal, confirmBox } from "../modals";
import { touch } from "../persistence";
import { openSizeDialog } from "../char-size";
import { fitPicture } from "../picture-fit";
import { folderForType } from "../importers/import-rules";
import {
  assetUrlSync, discardAssets, libraryCatalog, libraryImageEntries, libraryMetas, renameAsset, usedAssetKeys,
} from "../../shared/asset-library";
import type { AssetMeta } from "../../shared/services";
import { importFolderAvailable, importProblems, revealImportAssets, runImportFolder } from "./import-folder";
import { currentMissingKeys, notifyAssetsChanged, onProjectAssetsChanged, runProjectScan, withAssetLock } from "./project-scan";

const TYPES: [string, string][] = [
  ["", "Everything"], ["characters", "Characters"], ["facesets", "Faces"], ["enemies", "Enemies"],
  ["tilesets", "Tiles"], ["pictures", "Pictures"], ["audio", "Sounds"],
];
const MOST = 400; // a cut-up sheet can be thousands of tiles

const labelOf = (m: AssetMeta) => (m.type === "audio" ? m.name : Assets.assetLabel(m.key).replace(/^asset:[^/]+\//, ""));

/** Take art out of the game. Only what nothing uses goes; returns what stayed. */
export async function takeOut(metas: AssetMeta[]): Promise<AssetMeta[]> {
  const used = usedAssetKeys(S.proj, libraryCatalog());
  const keys = metas.filter((m) => !used.has(m.key)).map((m) => m.key);
  if (keys.length) {
    await withAssetLock(() => discardAssets(keys));
    Assets.forgetExternalAssets(keys, S.proj);
    editorHooks.rebuildAll();
    touch();
    notifyAssetsChanged();
  }
  return metas.filter((m) => used.has(m.key));
}

function askName(m: AssetMeta) {
  const input = h("input", { type: "text", value: m.name, style: "width:100%" });
  modal({
    title: "Rename",
    class: "roomy",
    content: h("div", null, input, h("div", { class: "dim", style: "margin-top:8px" }, "Everything in your game that uses it follows along.")),
    buttons: [
      { label: "OK", primary: true, async onClick(close: any) {
        close();
        if (!input.value.trim()) return;
        const next = await withAssetLock(() => renameAsset(m.key, input.value, S.proj));
        if (!next || next.key === m.key) return;
        Assets.forgetExternalAssets([m.key], S.proj);
        await Assets.registerExternalAssets(libraryImageEntries(), S.proj);
        editorHooks.rebuildAll();
        touch();
        notifyAssetsChanged();
      } },
      { label: "Cancel" },
    ],
    dialogKeys: true,
  });
  setTimeout(() => { input.focus(); input.select(); }, 0);
}

function pictureOf(m: AssetMeta, gone: boolean): any {
  if (gone) return h("span", { class: "res-sign" }, "⚠");
  if (m.type === "audio") return h("span", { class: "res-sign" }, "♪");
  const who = m.type === "characters" ? Assets.charsetIndex(m.key) : -1;
  if (who >= 0) return fitPicture(Assets.charFrameCanvas(who, 0, 1), 104, 104);
  return h("img", { src: assetUrlSync(m.key) || "", alt: "", loading: "lazy" });
}
export function buildMyArt(): HTMLElement {
  let query = "", type = "";
  const status = h("span", { class: "dim" });
  const help = h("div", { class: "my-problems" });
  const grid = h("div", { class: "res-grid" });
  const clean = h("button", { type: "button", class: "mini danger" }) as HTMLButtonElement;
  const folder = importFolderAvailable();

  function draw() {
    help.innerHTML = "";
    const problems = importProblems();
    if (problems.length) {
      help.appendChild(h("strong", null, problems.length === 1 ? "This file needs a little help" : "These files need a little help"));
      for (const p of problems.slice(0, 12)) help.appendChild(h("div", null, p.relPath + " — " + p.why));
      if (problems.length > 12) help.appendChild(h("div", { class: "dim" }, "…and " + (problems.length - 12) + " more"));
    }

    const all = libraryMetas();
    const used = usedAssetKeys(S.proj, libraryCatalog());
    const missing = currentMissingKeys();
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const list = all
      .filter((m) => (!type || m.type === type) && words.every((w) => (labelOf(m) + " " + m.name + " " + (m.tags || []).join(" ")).toLowerCase().includes(w)))
      .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    const spare = list.filter((m) => !used.has(m.key));

    clean.hidden = spare.length < 2;
    clean.textContent = "Remove " + spare.length + " Not Used…";
    clean.onclick = () => confirmBox(
      "Take " + spare.length + " pictures and sounds out of this game? Nothing in your game uses them. The files in import-assets stay where they are.",
      () => { void takeOut(spare); });

    grid.innerHTML = "";
    for (const m of list.slice(0, MOST)) {
      const gone = missing.has(m.key) || (m.type !== "audio" && !assetUrlSync(m.key));
      const name = labelOf(m);
      grid.appendChild(h("div", { class: "res-cell" + (gone ? " missing" : ""), "data-key": m.key },
        h("div", { class: "res-pic" }, pictureOf(m, gone)),
        h("span", { class: "res-name", title: name }, name),
        gone ? h("span", { class: "res-gone" }, "Its file is gone. Put it in " + folderForType(m.type) + " again.") : null,
        h("div", { class: "res-acts" },
          h("button", { type: "button", class: "mini", onclick: () => askName(m) }, "Rename"),
          m.type === "characters" && Assets.charsetIndex(m.key) >= 0
            ? h("button", { type: "button", class: "mini", title: "How big this character looks in your game", onclick: () => openSizeDialog(m.key) }, "Size…") : null,
          used.has(m.key)
            ? h("span", { class: "res-used", title: "Your game uses this, so it can't be removed. Choose something else there first." }, "in your game")
            : h("button", { type: "button", class: "mini danger", title: "Take this out of your game", onclick() {
              confirmBox("Take “" + name + "” out of this game? The file in import-assets stays where it is.", () => { void takeOut([m]); });
            } }, "Remove"))));
    }
    if (!list.length) {
      grid.appendChild(h("div", { class: "dim res-none" }, all.length ? "Nothing matches."
        : folder ? "Nothing here yet. Paste pictures or sounds into import-assets and come back." : "Nothing here yet."));
    }
    if (list.length > MOST) grid.appendChild(h("div", { class: "dim res-none" }, "…and " + (list.length - MOST) + " more. Search to find them."));
  }

  let soon: ReturnType<typeof setTimeout> | undefined; // a big library is too much to redraw per key
  const box = h("div", null,
    folder ? h("div", { class: "my-folder" },
      h("div", null,
        h("strong", null, "Add your own pictures and sounds"),
        h("div", { class: "dim" }, "Paste your files into the import-assets folder that fits: tilesets, actors, faces, enemies, music… They come into your game by themselves.")),
      h("div", { class: "my-folder-btns" },
        h("button", { type: "button", class: "primary", onclick() {
          revealImportAssets().catch((e: any) => { status.textContent = "Couldn't open the folder: " + ((e && e.message) || e); });
        } }, "Open import-assets Folder"),
        h("button", { type: "button", class: "mini", async onclick() {
          status.textContent = "Looking…";
          const kept = await runProjectScan();
          const res = await runImportFolder();
          const n = (res ? res.added + res.updated + res.back : 0) + (kept ? kept.added + kept.changed : 0);
          status.textContent = n ? "Found " + n + " new or changed." : "Nothing new.";
          draw();
        } }, "Look Again"),
        status)) : null,
    help,
    h("div", { class: "res-top" },
      h("input", { type: "search", placeholder: "Search…", "aria-label": "Search", oninput(e: any) {
        query = e.target.value;
        clearTimeout(soon);
        soon = setTimeout(draw, 120);
      } }),
      h("select", { "aria-label": "Show", onchange(e: any) { type = e.target.value; draw(); } },
        ...TYPES.map(([value, label]) => h("option", { value }, label))),
      clean),
    grid) as HTMLElement;
  draw();
  // Follow the folder while this tab is on screen.
  let shown = false;
  const stop = onProjectAssetsChanged(() => {
    if (box.isConnected) { shown = true; draw(); } else if (shown) stop();
  });
  requestAnimationFrame(() => { shown = true; });
  return box;
}
