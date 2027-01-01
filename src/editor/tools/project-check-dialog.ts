/* RPGAtlas — src/editor/tools/project-check-dialog.ts
   Game ▸ Check My Project…: the findings of src/shared/project-check.ts as a
   list you click to go and fix, plus assets this device doesn't have.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { t } from "../i18n";
import { editorState as S } from "../editor-state";
import { h } from "../dom";
import { modal } from "../modals";
import { checkProject, type Finding } from "../../shared/project-check";
import { assetUrlSync, isAssetKey, libraryCatalog, usedAssetKeys } from "../../shared/asset-library";
import { folderForType } from "../importers/import-rules";
import { canGoTo, goToPlace } from "./go-to-place";

/** checkProject, plus pictures and sounds missing from the asset library. */
export function projectFindings(): Finding[] {
  const found = checkProject(S.proj);
  try {
    for (const key of usedAssetKeys(S.proj, libraryCatalog()))
      if (isAssetKey(key) && assetUrlSync(key) == null)
        found.unshift({
          level: "problem", place: { label: t("Assets") },
          text: t("“{replace}” is used in your game, but its file is gone. Put it in {folderForType} again.", { replace: key.replace(/^asset:[^/]+\//, ""), folderForType: folderForType(key.replace(/^asset:/, "").split("/")[0]) }),
        });
  } catch { /* no asset library in this session — the rest still counts */ }
  return found;
}

export function openProjectCheck(): void {
  const body = h("div", { class: "project-check" });
  const section = (title: string, list: Finding[]) => {
    if (!list.length) return;
    body.appendChild(h("div", { class: "subhead" }, title + " (" + list.length + ")"));
    const rows = h("div", { class: "search-results" });
    for (const f of list) {
      const link = canGoTo(f.place);
      rows.appendChild(h("div", {
        class: "search-row check-" + f.level + (link ? "" : " check-static"),
        ...(link ? { onclick() { dlg.close(); goToPlace(f.place); } } : {}),
      }, h("b", null, f.place.label), h("span", { class: "dim" }, f.text)));
    }
    body.appendChild(rows);
  };
  const run = () => {
    body.innerHTML = "";
    const found = projectFindings();
    if (!found.length) {
      body.appendChild(h("p", { class: "check-ok" }, t("✓ All good! No problems found.")));
      return;
    }
    body.appendChild(h("p", { class: "dim" }, t("Click a line to go there and fix it.")));
    section(t("Problems"), found.filter((f) => f.level === "problem"));
    section(t("Worth a look"), found.filter((f) => f.level === "tip"));
  };
  const dlg = modal({
    title: "Check My Project", wide: true, content: body, dialogKeys: true,
    buttons: [{ label: "Check Again", onClick: run }, { label: "Close", primary: true }],
  });
  run();
}
