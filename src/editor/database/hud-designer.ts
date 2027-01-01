/* RPGAtlas — Visual UI/HUD Designer.
   Authors arrange screen-relative widgets directly on a game-screen preview,
   bind text/gauges to live state, compose on-map custom menus, and place the
   message window. GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { RA, editorState as S } from "../editor-state";
import { h, field, row, tick, dbOpts, varOpts } from "../dom";
import { modal, confirmBox } from "../modals";
import { touch } from "../persistence";

const TYPE_LABELS: Record<string, string> = {
  minimap: t("Minimap"),
  quests: t("Quest tracker"),
  text: t("Bound text"),
  gauge: t("Gauge"),
  menu: t("Custom menu"),
};

const BINDINGS = [
  ["none", t("None / static text")], ["variable", t("Variable")], ["switch", t("Switch")],
  ["gold", t("Gold")], ["actorHp", t("Party leader HP")], ["actorMp", t("Party leader MP")],
  ["actorTp", t("Party leader TP")], ["actorLevel", t("Party leader level")],
  ["steps", t("Steps")], ["mapName", t("Map name")],
].map(([v, l]) => ({ v, l }));
(BINDINGS as any).stringValues = true;

function input(type: string, value: any, onChange: (value: any) => void, attrs: any = {}) {
  return h("input", {
    type, value,
    ...attrs,
    oninput(e: any) {
      const next = type === "number" || type === "range" ? Number(e.target.value) : e.target.value;
      onChange(next);
    },
  });
}

function select(value: any, options: any[], onChange: (value: any) => void) {
  const out = h("select", { onchange(e: any) { onChange(e.target.value); } });
  for (const option of options) out.appendChild(h("option", { value: option.v }, option.l));
  out.value = String(value == null ? "" : value);
  return out;
}

function checkbox(value: boolean, onChange: (value: boolean) => void) {
  return h("input", {
    type: "checkbox", ...(value ? { checked: "" } : {}),
    onchange(e: any) { onChange(!!e.target.checked); },
  });
}

export function openHudDesigner(): void {
  const system: any = S.proj.system;
  system.hudDesign = RA.normalizeHudDesign(system.hudDesign);
  const design: any = system.hudDesign;
  let selected: any = design.widgets[0] ? { kind: "widget", id: design.widgets[0].id } : { kind: "message" };

  const shell = h("div", { class: "hud-designer" });
  const toolbar = h("div", { class: "hud-design-toolbar" });
  const workspace = h("div", { class: "hud-design-workspace" });
  const screenWrap = h("div", { class: "hud-design-screen-wrap" });
  const inspector = h("div", { class: "hud-design-inspector" });
  const screen = h("div", {
    class: "hud-design-screen",
    style: `aspect-ratio:${Math.max(1, Number(system.screenWidth) || 816)} / ${Math.max(1, Number(system.screenHeight) || 624)}`,
  });
  screenWrap.appendChild(screen);
  workspace.appendChild(screenWrap);
  workspace.appendChild(inspector);
  shell.appendChild(toolbar);
  shell.appendChild(workspace);

  function changed(render = true) {
    touch();
    if (render) renderAll();
  }
  /** While someone types in a box, redraw only the picture: a rebuilt box would
   *  lose the cursor after the first letter. */
  function typed() {
    touch();
    renderScreen();
  }

  function uniqueId(type: string) {
    let n = 1;
    while (design.widgets.some((w: any) => w.id === `${type}-${n}`)) n++;
    return `${type}-${n}`;
  }

  function addWidget(type: string) {
    const widget: any = {
      id: uniqueId(type), type, x: 4, y: 4, w: type === "minimap" ? 20 : 28,
      h: type === "quests" ? 30 : type === "menu" ? 24 : 16, visible: true,
      label: TYPE_LABELS[type], binding: type === "gauge" ? "actorHp" : "none",
      max: 100, color: "#6aa6ff", questLimit: 3, menuItems: [], text: t("Value"),
    };
    if (type === "minimap") system.minimap = true;
    if (type === "menu") widget.menuItems = [{ label: t("Open menu"), action: "menu", commonEventId: 0 }];
    design.widgets.push(widget);
    selected = { kind: "widget", id: widget.id };
    changed();
  }

  function selectedWidget() {
    return selected.kind === "widget" ? design.widgets.find((w: any) => w.id === selected.id) : null;
  }

  // The minimap has a switch of its own on Database ▸ System ▸ Map systems. Its
  // "Visible" box here turns that on too, so what you see is what players get.
  const shown = (widget: any): boolean => widget.visible && (widget.type !== "minimap" || !!system.minimap);
  function show(widget: any, on: boolean) {
    widget.visible = on;
    if (on && widget.type === "minimap") system.minimap = true;
    changed();
  }

  function previewText(widget: any) {
    if (widget.type === "minimap") return t("▦  Minimap");
    if (widget.type === "quests") return t("Quests\n◆ Find the waystone\n◇ Return to the village");
    if (widget.type === "menu") return (widget.label ? widget.label + "\n" : "") + (widget.menuItems || []).map((item: any) => `[ ${item.label} ]`).join("  ");
    return `${widget.label ? widget.label + ": " : ""}${EXAMPLE[widget.binding] ? EXAMPLE[widget.binding]() : widget.text || "42"}`;
  }
  /** What a bound value might look like in the game. */
  const EXAMPLE: Record<string, () => any> = {
    gold: () => system.startGold || 0, actorLevel: () => 1, steps: () => 42, variable: () => 7, switch: () => t("ON"),
    actorHp: () => 68, actorMp: () => 24, actorTp: () => 10, mapName: () => (S.proj.maps[0] ? S.proj.maps[0].name : ""),
  };
  function preview(widget: any): any {
    if (widget.type !== "gauge") return h("div", { class: "hud-design-node-preview" }, previewText(widget));
    return h("div", { class: "hud-design-node-preview" }, `${widget.label || t("Gauge")}   68 / 100`,
      h("div", { class: "hud-design-bar" }, h("i", { style: `background:${widget.color || "#6aa6ff"}` })));
  }

  /** `node` is what the pointer grabs (the widget for a move, the little grip
   *  for a resize); `box` is the widget element whose geometry follows the
   *  drag. They used to be derived as `node.parentElement`, which is right for
   *  the grip but for a move resolved to the SCREEN preview — so dragging a
   *  widget resized and displaced the whole game-screen rectangle instead. */
  function attachDrag(node: any, target: any, kind: "move" | "resize", box: any) {
    node.addEventListener("pointerdown", (event: any) => {
      if (event.button !== 0) return;
      event.preventDefault(); event.stopPropagation();
      selected = target === design.messageWindow ? { kind: "message" } : { kind: "widget", id: target.id };
      const rect = screen.getBoundingClientRect();
      const startX = event.clientX, startY = event.clientY;
      const start = { x: target.x, y: target.y, w: target.w, h: target.h };
      node.setPointerCapture(event.pointerId);
      const move = (ev: any) => {
        const dx = ((ev.clientX - startX) / rect.width) * 100;
        const dy = ((ev.clientY - startY) / rect.height) * 100;
        if (kind === "move") {
          target.x = Math.max(0, Math.min(100 - target.w, start.x + dx));
          target.y = Math.max(0, Math.min(100 - target.h, start.y + dy));
        } else {
          target.w = Math.max(4, Math.min(100 - target.x, start.w + dx));
          target.h = Math.max(4, Math.min(100 - target.y, start.h + dy));
        }
        target.x = Math.round(target.x * 10) / 10; target.y = Math.round(target.y * 10) / 10;
        target.w = Math.round(target.w * 10) / 10; target.h = Math.round(target.h * 10) / 10;
        box.style.left = target.x + "%"; box.style.top = target.y + "%";
        box.style.width = target.w + "%"; box.style.height = target.h + "%";
      };
      const up = () => {
        node.removeEventListener("pointermove", move);
        node.removeEventListener("pointerup", up);
        changed();
      };
      node.addEventListener("pointermove", move);
      node.addEventListener("pointerup", up);
      renderInspector();
    });
  }

  /** Clicking the empty preview deselects back to the message window. */
  const clearSelection = () => { selected = { kind: "message" }; renderAll(); };

  function renderScreen() {
    screen.innerHTML = "";
    const theme = design.theme;
    screen.style.setProperty("--hud-preview-panel", theme.panel);
    screen.style.setProperty("--hud-preview-border", theme.border);
    screen.style.setProperty("--hud-preview-text", theme.text);
    screen.style.setProperty("--hud-preview-accent", theme.accent);
    for (const widget of design.widgets) {
      const node = h("div", {
        class: "hud-design-node" + (selected.kind === "widget" && selected.id === widget.id ? " sel" : "") + (shown(widget) ? "" : " hidden-widget"),
        style: `left:${widget.x}%;top:${widget.y}%;width:${widget.w}%;height:${widget.h}%`,
      }, h("div", { class: "hud-design-node-label" }, TYPE_LABELS[widget.type] || widget.type),
      preview(widget));
      const handle = h("span", { class: "hud-design-resize", title: t("Drag to resize") });
      node.appendChild(handle);
      node.addEventListener("click", (event: any) => { event.stopPropagation(); selected = { kind: "widget", id: widget.id }; renderAll(); });
      attachDrag(node, widget, "move", node);
      attachDrag(handle, widget, "resize", node);
      screen.appendChild(node);
    }
    const msg = design.messageWindow;
    const msgNode = h("div", {
      class: "hud-design-node hud-design-message" + (selected.kind === "message" ? " sel" : "") + (msg.enabled ? "" : " disabled-layout"),
      style: `left:${msg.x}%;top:${msg.y}%;width:${msg.w}%;height:${msg.h}%`,
    }, h("div", { class: "hud-design-node-label" }, t("Message window")), h("div", { class: "hud-design-node-preview" }, t("Speaker\nYour dialogue appears here…")));
    const msgHandle = h("span", { class: "hud-design-resize", title: t("Drag to resize") });
    msgNode.appendChild(msgHandle);
    msgNode.addEventListener("click", (event: any) => { event.stopPropagation(); selected = { kind: "message" }; renderAll(); });
    attachDrag(msgNode, msg, "move", msgNode); attachDrag(msgHandle, msg, "resize", msgNode);
    screen.appendChild(msgNode);
    // renderScreen runs on every drag, but `screen` is created once per
    // designer session — a fresh once-listener per render piled up on the same
    // element. One handler, replaced each time, is all this needs.
    screen.removeEventListener("click", clearSelection);
    screen.addEventListener("click", clearSelection);
  }

  /** A number box that keeps its value between `lo` and `hi`. */
  function number(target: any, key: string, lo: number, hi: number, step = 1) {
    return input("number", target[key], (v) => { target[key] = Math.max(lo, Math.min(hi, v)); typed(); }, {
      min: lo, max: hi, step, onchange(e: any) { e.target.value = target[key]; },
    });
  }

  function positionFields(target: any) {
    const place = (key: string, lo: number, hi: number) => number(target, key, lo, hi, .5);
    return row(
      field("X %", place("x", 0, 98)), field("Y %", place("y", 0, 98)),
      field("Width %", place("w", 4, 100)), field("Height %", place("h", 4, 100)),
    );
  }

  function bindingIdControl(widget: any) {
    if (widget.binding === "variable") {
      const opts: any = varOpts();
      return field("Variable", select(widget.bindingId || 0, opts, (v) => { widget.bindingId = Number(v) || 0; changed(); }));
    }
    if (widget.binding === "switch") {
      const opts = [{ v: 0, l: t("(none)") }].concat((system.switches || []).map((name: string, i: number) => ({ v: i + 1, l: `${i + 1}: ${name || "—"}` })));
      return field("Switch", select(widget.bindingId || 0, opts, (v) => { widget.bindingId = Number(v) || 0; changed(); }));
    }
    return null;
  }

  function renderMenuItems(widget: any, host: any) {
    host.appendChild(h("div", { class: "subhead" }, t("Menu commands")));
    (widget.menuItems || []).forEach((item: any, index: number) => {
      const itemRow = h("div", { class: "hud-menu-item-row" },
        input("text", item.label, (v) => { item.label = v; changed(false); }, { placeholder: t("Command label") }),
        select(item.action, [{ v: "menu", l: t("Open pause menu") }, { v: "commonEvent", l: t("Run common event") }], (v) => { item.action = v; changed(); }),
      );
      if (item.action === "commonEvent") itemRow.appendChild(select(item.commonEventId || 0, dbOpts(S.proj.commonEvents, "(none)"), (v) => { item.commonEventId = Number(v) || 0; changed(false); }));
      itemRow.appendChild(h("button", { class: "mini danger", onclick() { widget.menuItems.splice(index, 1); changed(); } }, t("Remove")));
      host.appendChild(itemRow);
    });
    host.appendChild(h("button", { class: "mini", onclick() { widget.menuItems.push({ label: t("Command"), action: "menu", commonEventId: 0 }); changed(); } }, t("+ Add command")));
  }

  function renderInspector() {
    inspector.innerHTML = "";
    if (selected.kind === "message") {
      const msg = design.messageWindow;
      inspector.appendChild(h("h3", null, t("Message window layout")));
      inspector.appendChild(tick("Use custom layout", checkbox(msg.enabled, (v) => { msg.enabled = v; changed(); })));
      inspector.appendChild(positionFields(msg));
      inspector.appendChild(row(
        field("Padding (px)", number(msg, "padding", 0, 48)),
        field("Text alignment", select(msg.textAlign, [{ v: "left", l: t("Left") }, { v: "center", l: t("Center") }, { v: "right", l: t("Right") }], (v) => { msg.textAlign = v; changed(); })),
      ));
      inspector.appendChild(h("div", { class: "dim" }, t("When enabled, this rectangle replaces the default top/middle/bottom message positions so every dialogue uses the authored layout.")));
      return;
    }
    const widget = selectedWidget();
    if (!widget) return;
    inspector.appendChild(h("h3", null, TYPE_LABELS[widget.type] || t("HUD widget")));
    inspector.appendChild(tick("Visible", checkbox(shown(widget), (v) => show(widget, v))));
    inspector.appendChild(field("Label", input("text", widget.label || "", (v) => { widget.label = v; typed(); })));
    inspector.appendChild(positionFields(widget));
    if (widget.type === "quests") {
      inspector.appendChild(field("Maximum quests", number(widget, "questLimit", 1, 10)));
    } else if (widget.type === "text" || widget.type === "gauge") {
      if (widget.type === "text") inspector.appendChild(field("Static text / prefix", input("text", widget.text || "", (v) => { widget.text = v; typed(); })));
      inspector.appendChild(field("Value binding", select(widget.binding || "none", BINDINGS, (v) => { widget.binding = v; changed(); })));
      const idControl = bindingIdControl(widget); if (idControl) inspector.appendChild(idControl);
      if (widget.type === "gauge") inspector.appendChild(row(
        field("Maximum (variables/gold)", number(widget, "max", 1, 9999999)),
        field("Fill color", input("color", widget.color || "#6aa6ff", (v) => { widget.color = v; typed(); })),
      ));
    } else if (widget.type === "menu") {
      renderMenuItems(widget, inspector);
    }
    inspector.appendChild(h("button", { class: "danger hud-delete-widget", onclick() {
      confirmBox(t("Delete {n}?", { n: TYPE_LABELS[widget.type] || "widget" }), () => {
        design.widgets = design.widgets.filter((entry: any) => entry !== widget);
        selected = design.widgets[0] ? { kind: "widget", id: design.widgets[0].id } : { kind: "message" };
        changed();
      });
    } }, t("Delete widget")));
  }

  function applyTheme(name: string) {
    design.theme = { ...RA.HUD_THEMES[name] };
    const windowColors: Record<string, string> = { atlas: "#12182e", parchment: "#3b2b1f", neon: "#071522" };
    system.windowColor = windowColors[name];
    changed();
  }

  function renderToolbar() {
    toolbar.innerHTML = "";
    toolbar.appendChild(tick("HUD visible", checkbox(design.enabled, (v) => { design.enabled = v; changed(); })));
    toolbar.appendChild(h("span", { class: "hud-toolbar-label" }, t("Add")));
    for (const type of ["minimap", "quests", "text", "gauge", "menu"]) {
      toolbar.appendChild(h("button", { class: "mini", onclick() { addWidget(type); } }, "+ " + TYPE_LABELS[type]));
    }
    toolbar.appendChild(h("span", { class: "hud-toolbar-spacer" }));
    toolbar.appendChild(h("span", { class: "hud-toolbar-label" }, t("Theme")));
    for (const name of ["atlas", "parchment", "neon"]) {
      toolbar.appendChild(h("button", { class: "mini hud-theme-button" + (design.theme.preset === name ? " sel" : ""), onclick() { applyTheme(name); } }, name[0].toUpperCase() + name.slice(1)));
    }
    toolbar.appendChild(h("button", { class: "mini", onclick() {
      confirmBox(t("Reset the HUD, message layout, and theme to the Atlas defaults?"), () => {
        const fresh = RA.defaultHudDesign();
        for (const key of Object.keys(design)) delete design[key];
        Object.assign(design, fresh);
        system.hudDesign = design;
        selected = { kind: "widget", id: "minimap" };
        changed();
      });
    } }, t("Reset")));
  }

  function renderAll() { renderToolbar(); renderScreen(); renderInspector(); }
  renderAll();
  modal({ title: "Visual UI / HUD Designer", content: shell, wide: true, resizable: true, class: "hud-designer-modal", buttons: [{ label: "Done", primary: true }] });
}
