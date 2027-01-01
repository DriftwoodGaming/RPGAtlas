/* RPGAtlas — src/editor/database/ui-look.ts
   Database ▸ System ▸ Windows & fonts: the fonts, the window color, the colors
   of HP, MP, TP and EXP, and the pictures on the bars, with a small window from
   the game beside them. The window wears the game's own stylesheet inside a
   shadow root, as the Show Text preview does. GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { Assets, RA, editorState as S } from "../editor-state";
import { pictureSel } from "../art-picker";
import { esc, field, h, nIn, rangeIn, row, sel } from "../dom";
import { touch } from "../persistence";
import { BAR_STYLES, DEFAULT_BAR_STYLE, barStyle } from "../../shared/bar-art";
import { styleStage } from "../../shared/stage-style";
import { DEFAULT_UI_COLORS, VITALS, uiPalette, type UiColorKey, type Vital } from "../../shared/ui-colors";
import { PLAY_CSS } from "../event-editor/message-preview";

/** A hero's card with bars, as the main menu and the Status menu show it. */
function sample(): { el: HTMLElement; refresh(): void } {
  const view = h("div", { class: "look-view" });
  const stage = h("div", { id: "stage", style: "visibility:hidden" });
  const layer = h("div", { class: "uilayer" });
  const css = h("link", { rel: "stylesheet", href: PLAY_CSS, onload() { stage.style.visibility = ""; } });
  const page = h("body");
  stage.append(h("div", { class: "look-ground" }), layer);
  page.appendChild(stage);
  view.attachShadow({ mode: "open" }).append(css, h("style", null,
    "html,body{height:auto;overflow:visible;background:none}" +
    ".look-ground{position:absolute;inset:0;background:radial-gradient(circle at 78% 22%,#ffe9a8 0 5%,transparent 6%),repeating-linear-gradient(100deg,#5d9a4e 0 22px,#6bab59 22px 44px)}" +
    ".uilayer{position:relative!important;inset:auto!important;width:auto!important;height:auto!important;padding:14px}" +
    ".look-win{position:relative;display:grid;gap:9px}.look-top{display:flex;gap:12px;align-items:center}.look-top .mn-cardbars{flex:1;display:grid;gap:7px}"), page);

  const id = (S.proj.system.party || [])[0];
  const hero: any = RA.byId(S.proj.actors, id) || S.proj.actors[0] || { name: "Hero" };
  const gauge = (kind: Vital, name: string, now: number, most: number) =>
    '<span class="mn-gauge v-' + kind + '"><span class="mn-dim">' + name + '</span><span class="mn-track"><i style="width:' + (now / most) * 100 +
    "%;background-color:var(--" + kind + '-bar)"></i></span><span class="mn-num">' + now + "/" + most + "</span></span>";
  const win = h("div", { class: "win look-win" });
  win.innerHTML = '<div class="look-top"><span class="aface"></span><div class="mn-cardbars"><div class="mn-cardtop"><b>' + esc(hero.name) + '</b><span class="lv">Lv 7</span></div>' +
    gauge("hp", "HP", 172, 210) + gauge("mp", "MP", 48, 80) + gauge("tp", t("TP"), 35, 100) + gauge("exp", t("EXP"), 310, 480) + "</div></div>" +
    '<div class="msg-text">These are the words of a message.</div>';
  const face = Assets.charsetIndex(hero.charset);
  if (face >= 0) win.querySelector(".aface")!.appendChild(Assets.faceCanvas(face));
  layer.appendChild(win);
  const refresh = () => {
    styleStage(stage, layer, S.proj.system);
    Object.assign(stage.style, { position: "relative", left: "0", top: "0", width: "100%", height: "auto", transform: "none", boxShadow: "none" });
  };
  refresh();
  return { el: view, refresh };
}

export function uiLookSettings(): any {
  const s: any = S.proj.system;
  const preview = sample();
  const changed = () => { touch(); preview.refresh(); };
  const fonts: any = RA.FONTS.slice();
  fonts.stringValues = true;

  /** Only a color that differs from the built-in one is written down. */
  function setColor(key: UiColorKey, value: string | null): void {
    const own = { ...(s.uiColors || {}) };
    if (!value || value.toLowerCase() === DEFAULT_UI_COLORS[key]) delete own[key];
    else own[key] = value.toLowerCase();
    if (Object.keys(own).length) s.uiColors = own;
    else delete s.uiColors;
    changed();
  }
  const boxes: [UiColorKey, any][] = [];
  const colorBox = (key: UiColorKey, label: string) => {
    const box = h("input", { type: "color", "data-color": key, "aria-label": label, value: uiPalette(s.uiColors)[key], oninput(e: any) { setColor(key, e.target.value); } });
    boxes.push([key, box]);
    return box;
  };
  const colors = h("div", { class: "look-colors" },
    h("span"), h("span", { class: "dim" }, t("Words")), h("span", { class: "dim" }, t("Bar")),
    ...VITALS.flatMap((v) => [
      h("span", null, h("b", null, v.name), h("span", { class: "dim" }, " " + v.about)),
      colorBox(`${v.key}Text`, t("{name} words", { name: v.name })), colorBox(`${v.key}Bar`, t("{name} bar", { name: v.name })),
    ]));

  const styles: any = BAR_STYLES.map((b) => ({ v: b.key, l: b.name }));
  styles.stringValues = true;
  // Absent = the built-in choice, so only a change is written down.
  const bars = {
    get style() { return barStyle(s.barStyle).key; }, set style(v: string) { if (v === DEFAULT_BAR_STYLE) delete s.barStyle; else s.barStyle = v; },
    get picture() { return s.barPicture || ""; }, set picture(v: string) { if (v) s.barPicture = v; else delete s.barPicture; },
  };

  const windowColor = h("input", {
    type: "color", value: RA.normalizeWindowColor(s.windowColor),
    oninput(e: any) { s.windowColor = RA.normalizeWindowColor(e.target.value); changed(); },
  });
  const left = h("div", null,
    h("div", { class: "subhead", style: "margin-top:0" }, t("Words and windows")),
    row(field("Message font", sel(s, "fontText", fonts)), field("Menu font", sel(s, "fontMenu", fonts))),
    row(field("Font size (px)", nIn(s, "fontSize", 8, 48)), field("Window opacity", rangeIn(s, "windowOpacity", 0, 100, "%")), field("Window color", windowColor)),
    h("div", { class: "dim" }, t("Players can choose their own window color and transparency in the game's Options.")),
    h("div", { class: "subhead" }, t("Colors of HP, MP, TP and EXP")),
    colors,
    h("button", { class: "mini", onclick() { for (const [key, box] of boxes) { box.value = DEFAULT_UI_COLORS[key]; setColor(key, null); } } }, t("Back to the built-in colors")),
    h("div", { class: "subhead" }, t("Bars")),
    row(field("Picture on the bars", sel(bars, "style", styles)),
      field("My own picture (optional)", pictureSel(bars, "picture", "(none)", {}, () => preview.refresh()))),
    h("div", { class: "dim" }, t("Your own picture is repeated along the bar, as tall as the bar, and takes on the bar's color. Light grey pictures work best.")));
  // Fonts, sizes and lists save themselves; the sample follows them.
  left.addEventListener("input", () => preview.refresh());
  left.addEventListener("change", () => preview.refresh());
  return h("div", { class: "look-set" }, left, h("div", { class: "look-side" }, h("div", { class: "subhead", style: "margin-top:0" }, t("In the game")), preview.el));
}
