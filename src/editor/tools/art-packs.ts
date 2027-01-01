/* RPGAtlas — src/editor/tools/art-packs.ts
   Resource Manager ▸ Art Packs: ready-made sets of tiles, people and sounds that
   come with RPGAtlas (img/packs) or from a list on the web, added to the open
   game with one click. Pack art is tagged "pack:<id>".
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { Assets, editorState as S, editorHooks } from "../editor-state";
import { h } from "../dom";
import { modal, confirmBox } from "../modals";
import { touch } from "../persistence";
import { importAssets, libraryImageEntries, libraryMetas, replaceAsset, type ImportItem } from "../../shared/asset-library";
import type { AssetMeta } from "../../shared/services";
import { takeOut } from "./my-art";
import { notifyAssetsChanged, withAssetLock } from "./project-scan";

/** Extra pack lists (kept on this computer, not in the project). */
const REGISTRY_LS_KEY = "rpgatlas_pack_registries";
const BUILT_IN = "img/packs/index.json";

interface PackFile { type: AssetMeta["type"]; name: string; url: string; kind?: string; tags?: string[] }
interface PackDef {
  id: string;
  name: string;
  desc?: string;
  license?: string;
  preview?: string;
  files: PackFile[];
  /** Which list it came from (file addresses start there). */
  base: string;
}

function extraRegistries(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(REGISTRY_LS_KEY) || "[]");
    return Array.isArray(list) ? list.filter((u) => typeof u === "string") : [];
  } catch {
    return [];
  }
}

async function fetchRegistry(url: string): Promise<PackDef[]> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(url + " → " + res.status);
  const parsed = await res.json();
  return (Array.isArray(parsed && parsed.packs) ? parsed.packs : [])
    .filter((p: any) => p && p.id && Array.isArray(p.files))
    .map((p: any) => ({ ...p, base: url }));
}

const addressIn = (pack: PackDef, url: string) => new URL(url, new URL(pack.base, location.href)).href;
const partsOf = (pack: PackDef) => libraryMetas().filter((m) => (m.tags || []).includes("pack:" + pack.id));
const sizeText = (n: number) => (n >= 1048576 ? t("{n} MB", { n: (n / 1048576).toFixed(1) }) : t("{n} KB", { n: Math.max(1, Math.round(n / 1024)) }));

async function install(pack: PackDef, say: (msg: string) => void): Promise<void> {
  const items: ImportItem[] = [];
  for (const file of pack.files) {
    say(t("Fetching {n} of {n2}…", { n: items.length + 1, n2: pack.files.length }));
    const res = await fetch(addressIn(pack, file.url));
    if (!res.ok) throw new Error(file.url + " → " + res.status);
    items.push({
      blob: await res.blob(), name: file.url.replace(/^.*\//, ""), exactName: file.name, type: file.type, kind: file.kind,
      tags: [`pack:${pack.id}`, ...(file.tags || [])],
    });
  }
  say(t("Adding to your game…"));
  await withAssetLock(async () => {
    // A newer version of a file already here takes its place, so maps keep it.
    const mine = partsOf(pack), fresh: ImportItem[] = [];
    for (const item of items) {
      const old = mine.find((m) => m.type === item.type && m.name === item.exactName);
      if (old) await replaceAsset(old.key, item.blob);
      else fresh.push(item);
    }
    await importAssets(fresh);
  });
  await Assets.registerExternalAssets(libraryImageEntries(), S.proj);
  editorHooks.rebuildAll();
  touch();
  notifyAssetsChanged();
}

export function buildArtPacks(): HTMLElement {
  const grid = h("div", { class: "pack-grid" });
  const notes = h("div", { class: "dim" });

  function card(pack: PackDef): any {
    const mine = partsOf(pack);
    const status = h("span", { class: "dim" });
    const bytes = mine.reduce((sum, m) => sum + (m.bytes || 0), 0);
    const add = h("button", { type: "button", class: "primary", async onclick() {
      add.disabled = true;
      try {
        await install(pack, (msg) => { status.textContent = msg; });
        redraw();
      } catch (e: any) {
        status.textContent = t("That didn't work: {n}. You can try again.", { n: (e && e.message) || e });
        add.disabled = false;
      }
    } }, mine.length ? t("Add Again") : t("Add to My Game")) as HTMLButtonElement;
    return h("div", { class: "pack-card", "data-pack": pack.id },
      pack.preview ? h("img", { class: "pack-preview", src: addressIn(pack, pack.preview), alt: t("{name} preview", { name: pack.name }) }) : null,
      h("strong", null, pack.name),
      h("div", { class: "dim pack-meta" }, (bytes ? t("{n} · {n2} of {n3} in your game · {sizeText}", { n: pack.license || "?", n2: mine.length, n3: pack.files.length, sizeText: sizeText(bytes) }) : t("{n} · {n2} of {n3} in your game", { n: pack.license || "?", n2: mine.length, n3: pack.files.length }))),
      pack.desc ? h("div", { class: "dim" }, pack.desc) : null,
      status,
      h("div", { class: "res-acts" }, add,
        mine.length ? h("button", { type: "button", class: "mini danger", onclick() {
          confirmBox(t("Take “{name}” out of this game? Anything your game uses stays.", { name: pack.name }), async () => {
            const stayed = await takeOut(mine);
            redraw();
            notes.textContent = stayed.length ? (stayed.length === 1 ? t("{n} stayed because your game uses it.", { n: stayed.length }) : t("{n} stayed because your game uses them.", { n: stayed.length })) : "";
          });
        } }, t("Remove")) : null));
  }

  let packs: PackDef[] = [];
  function redraw() {
    grid.innerHTML = "";
    for (const pack of packs) grid.appendChild(card(pack));
    if (!packs.length) grid.appendChild(h("div", { class: "dim" }, t("No packs found.")));
  }
  async function load() {
    packs = [];
    const problems: string[] = [];
    for (const url of [BUILT_IN, ...extraRegistries()]) {
      try { packs.push(...await fetchRegistry(url)); } catch (e: any) { problems.push(t("Couldn't read {n}", { n: (e && e.message) || e })); }
    }
    notes.textContent = problems.join(" ");
    redraw();
  }
  function addList() {
    const input = h("input", { type: "text", placeholder: "https://…/index.json", style: "width:100%" });
    modal({
      title: "Add a Pack List",
      class: "roomy",
      content: h("div", null, input, h("div", { class: "dim", style: "margin-top:8px" }, t("The web address of a list of packs. RPGAtlas remembers it on this computer."))),
      buttons: [
        { label: "OK", primary: true, onClick(close: any) {
          close();
          const url = input.value.trim();
          if (!url) return;
          localStorage.setItem(REGISTRY_LS_KEY, JSON.stringify([...extraRegistries(), url]));
          void load();
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
    setTimeout(() => input.focus(), 0);
  }

  grid.appendChild(h("div", { class: "dim" }, t("Loading…")));
  void load();
  return h("div", null,
    h("div", { class: "res-top" },
      h("span", { class: "dim" }, t("Ready-made art you can add with one click. It then shows up in the same lists as everything else.")),
      h("button", { type: "button", class: "mini", onclick: addList }, t("Add a Pack List…"))),
    grid, notes) as HTMLElement;
}
