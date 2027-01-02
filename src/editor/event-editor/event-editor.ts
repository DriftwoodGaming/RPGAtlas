/* RPGAtlas — src/editor/event-editor/event-editor.ts
   The full event editor modal: page tabs (rename/reorder/copy/paste), the
   three-pane IDE (conditions/appearance/behaviour · command list · inspector),
   per-page command undo/redo, and OK/Cancel commit of the working clone.
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 2):
   logic unchanged, closure vars routed through editor-state.ts. The header
   event glyph (ICONS.event) is imported directly from icons.ts (Package 3);
   the editorHooks.eventIcon slot it used to read through is dissolved.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { Assets, DataDefaults, RA, t, editorState as S } from "../editor-state";
import { characterSel } from "../art-picker";
import { ICONS } from "../icons";
import {
  h, tIn, sel, chk, nIn, tick, esc,
  dbOpts, switchOpts, varOpts, cmpOpts, DIR_OPTS, stringSelOpts, choiceWord,
} from "../dom";
import { modalRoot, modal, confirmBox } from "../modals";
import { touch } from "../persistence";
import { renderMap } from "../map-editor/map-render";
import { pushUndo } from "../map-editor/history";
import { flashStatus } from "../map-editor/status";
import { buildCmdRows, cmdListWidget, commandNumber, nthCommand } from "./command-list";
import { cmdSummary, mountForm } from "./command-defs";
import { graphEditorWidget } from "./graph-editor";
import { compileGraph, decompileCommands } from "../../shared/event-graph";
import { shownPose } from "../../shared/event-page";
import { PLAY_SPEEDS, PLAY_TICKS, PLAY_WAYS } from "../../shared/picture-play";
import { characterBillboard } from "../../shared/billboard";
import { CHASE_RANGE } from "../../shared/chase";
import { characterArt, followGame, wayPicker } from "../billboard-choice";
import { mapEnemyBody } from "./map-enemy";
import { sizeButton } from "../char-size";
import { fitPicture } from "../picture-fit";

  // ============================ event editor ============================
  // onCommitNew (optional): for a brand-new, not-yet-inserted event, called on OK after the edited
  // clone is written back — inserts it into the map. Omitted when editing an existing event.
  // at (optional): the page to open on, and one of its commands to select in the list.
  export function openEventEditor(evOriginal: any, onCommitNew?: any, at: { page?: number; cmd?: any } = {}) {
    const ev = RA.clone(evOriginal);
    let pageIdx = ev.pages[at.page || 0] ? at.page || 0 : 0;
    let pageList: any = null; // the command list (or graph) on screen

    // Per-page command undo/redo, keyed by page object; discarded with `ev` when the editor closes.
    const cmdHist = new Map();                 // page -> { undo, redo }
    function histFor(p: any): any {
      let hst = cmdHist.get(p);
      if (!hst) { hst = { undo: [], redo: [] }; cmdHist.set(p, hst); }
      return hst;
    }
    const curPage = () => ev.pages[pageIdx];
    // Entries capture commands AND the Atlas Graph together (Phase 4): a graph
    // edit recompiles commands, so undoing one without the other would desync.
    const pageShot = () => RA.clone({ commands: curPage().commands, graph: curPage().graph || null });
    function cmdSnapshot() {                    // call before mutating the current page's commands/graph
      const hst = histFor(curPage());
      hst.undo.push(pageShot());
      if (hst.undo.length > 60) hst.undo.shift();
      hst.redo.length = 0;
    }
    function cmdStep(from: any, to: any) {
      const hst = histFor(curPage());
      if (!hst[from].length) { flashStatus(from === "undo" ? tr("Nothing to undo") : tr("Nothing to redo")); return false; }
      hst[to].push(pageShot());
      const shot = RA.clone(hst[from].pop());   // re-clone so the archived entry stays immutable
      curPage().commands = shot.commands;
      if (shot.graph) curPage().graph = shot.graph; else delete curPage().graph;
      touch();
      return true;
    }
    const undoApi = {
      snapshot: cmdSnapshot,
      undo: () => cmdStep("undo", "redo"),
      redo: () => cmdStep("redo", "undo"),
    };
    // Editor-wide keys (selection ≠ focus): Ctrl+Z/Y/Shift+Z undo/redo commands, Delete removes
    // the highlighted page (the command list handles its own Delete), and 1–9 jump to a page.
    // Defers to native field editing; inert while a nested Add/Edit dialog is the topmost modal.
    let evOverlay: any = null;
    function onEvKey(e: any) {
      if (modalRoot().lastElementChild !== evOverlay) return;
      if (pageMenuEl) return;                    // a page context menu is open — let it own the keys
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      // The command list and the graph canvas own their own Delete/keys.
      const inCmdList = t && t.closest && (t.closest(".cmdlist") || t.closest(".graph-wrap"));
      if (e.ctrlKey || e.metaKey) {
        if (e.code === "KeyZ" && e.shiftKey) { e.preventDefault(); if (undoApi.redo()) redrawPage(); }
        else if (e.code === "KeyZ") { e.preventDefault(); if (undoApi.undo()) redrawPage(); }
        else if (e.code === "KeyY") { e.preventDefault(); if (undoApi.redo()) redrawPage(); }
        return;
      }
      if (e.code === "Delete" && !inCmdList) {
        e.preventDefault(); deletePage(pageIdx); return;
      }
      if (e.key >= "1" && e.key <= "9" && !inCmdList) {   // jump to page 1–9 if it exists
        const p = +e.key - 1;
        if (p < ev.pages.length) { e.preventDefault(); pageIdx = p; redrawTabs(); redrawPage(); }
      }
    }
    document.addEventListener("keydown", onEvKey);

    const head = h("div", { class: "event-head" });
    const tabs = h("div", { class: "tabs" });
    const pageBox = h("div", { class: "event-pagebox" });
    // Center-pane view per page: "list" | "graph". Pages with a graph default
    // to the graph; the List view is then a read-only compiled preview.
    const viewPref = new Map();

    function deletePage(i: any) {
      if (ev.pages.length <= 1) return;
      const del = () => {
        ev.pages.splice(i, 1);
        if (pageIdx > i) pageIdx--;
        pageIdx = Math.min(pageIdx, ev.pages.length - 1);
        redrawTabs(); redrawPage();
      };
      const n = ev.pages[i].commands.length;   // confirm only if there are commands to lose (can't be undone)
      if (n) confirmBox((n === 1 ? tr("This page has {n} command that will be permanently lost. Delete this page?", { n }) : tr("This page has {n} commands that will be permanently lost. Delete this page?", { n })), del);
      else del();
    }
    function addPageAt(i: any) { ev.pages.splice(i, 0, DataDefaults.newPage()); pageIdx = i; redrawTabs(); redrawPage(); }
    function copyPage(i: any) { S.clipPage = RA.clone(ev.pages[i]); flashStatus(tr("Copied page {n}", { n: i + 1 })); }
    function pastePage(i: any) { if (!S.clipPage) return; ev.pages.splice(i + 1, 0, RA.clone(S.clipPage)); pageIdx = i + 1; redrawTabs(); redrawPage(); }
    function movePage(i: any, d: any) {
      const j = i + d;
      if (j < 0 || j >= ev.pages.length) return;
      ev.pages.splice(j, 0, ev.pages.splice(i, 1)[0]);
      pageIdx = j; redrawTabs(); redrawPage();
    }

    // Page tabs: rename (double-click or menu), right-click menu, and drag-reorder.
    let pageMenuEl: any = null, dragPageFrom: any = null, editingPage: any = null;
    function startRename(i: any) { editingPage = i; redrawTabs(); }
    function commitRename(i: any, value: any) { ev.pages[i].name = value.trim(); editingPage = null; touch(); redrawTabs(); redrawPage(); }
    function closePageMenu() {
      if (!pageMenuEl) return;
      pageMenuEl.remove(); pageMenuEl = null;
      document.removeEventListener("mousedown", onPageMenuOutside, true);
      document.removeEventListener("keydown", onPageMenuKey, true);
    }
    function onPageMenuOutside(e: any) { if (pageMenuEl && !pageMenuEl.contains(e.target)) closePageMenu(); }
    function onPageMenuKey(e: any) { if (e.key === "Escape") { e.preventDefault(); closePageMenu(); } }
    function openPageMenu(e: any, i: any) {
      e.preventDefault();
      const x = e.clientX, y = e.clientY, last = ev.pages.length - 1;
      pageIdx = i; redrawTabs(); redrawPage();   // right-click selects the tab first
      closePageMenu();
      const menu = h("div", { class: "menu-drop" });
      const item = (label: any, on: any, fn: any) => menu.appendChild(h("div", {
        class: "menu-item" + (on ? "" : " disabled"),
        onclick() { if (!on) return; closePageMenu(); fn(); },
      }, h("span", { class: "mi-label" }, label)));
      const sep = () => menu.appendChild(h("div", { class: "menu-sep" }));
      item(tr("Add page"), true, () => addPageAt(i + 1));   // to the right, like Paste
      item(tr("Rename"), true, () => startRename(i));
      item(tr("Move left"), i > 0, () => movePage(i, -1));
      item(tr("Move right"), i < last, () => movePage(i, 1));
      sep();
      item(tr("Copy"), true, () => copyPage(i));
      item(tr("Paste"), !!S.clipPage, () => pastePage(i));
      item(tr("Delete"), ev.pages.length > 1, () => deletePage(i));
      document.body.appendChild(menu);
      menu.style.left = Math.max(4, Math.min(x, window.innerWidth - menu.offsetWidth - 4)) + "px";
      menu.style.top = Math.max(4, Math.min(y, window.innerHeight - menu.offsetHeight - 4)) + "px";
      pageMenuEl = menu;
      document.addEventListener("mousedown", onPageMenuOutside, true);
      document.addEventListener("keydown", onPageMenuKey, true);
    }
    function clearTabDrops() { tabs.querySelectorAll(".drop-left, .drop-right").forEach((b: any) => b.classList.remove("drop-left", "drop-right")); }
    function redrawTabs() {
      tabs.innerHTML = "";
      tabs.appendChild(h("button", { class: "mini tab-add", title: tr("Add a page"), onclick() { ev.pages.push(DataDefaults.newPage()); pageIdx = ev.pages.length - 1; redrawTabs(); redrawPage(); } }, "+"));
      ev.pages.forEach((_: any, i: any) => {
        if (editingPage === i) {                  // inline rename: an input replaces the tab button
          const inp = h("input", { class: "tab-rename", value: ev.pages[i].name || "",
            onkeydown(e: any) {
              if (e.key === "Enter") { e.preventDefault(); commitRename(i, inp.value); }
              else if (e.key === "Escape") { e.preventDefault(); editingPage = null; redrawTabs(); }
            },
            onblur() { if (editingPage === i) commitRename(i, inp.value); },
          });
          tabs.appendChild(inp);
          setTimeout(() => { inp.focus(); inp.select(); }, 0);
          return;
        }
        const btn = h("button", {
          class: i === pageIdx ? "sel" : "",
          onclick() { pageIdx = i; redrawTabs(); redrawPage(); },
          ondblclick() { startRename(i); },
          oncontextmenu(e: any) { openPageMenu(e, i); },
        }, ev.pages[i].name || (tr("Page {n}", { n: i + 1 })));
        btn.draggable = true;
        btn.addEventListener("dragstart", (e: any) => { dragPageFrom = i; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", "page"); btn.classList.add("dragging"); });
        btn.addEventListener("dragend", () => { btn.classList.remove("dragging"); clearTabDrops(); dragPageFrom = null; });
        btn.addEventListener("dragover", (e: any) => {
          if (dragPageFrom === null || dragPageFrom === i) return;
          e.preventDefault(); e.dataTransfer.dropEffect = "move"; clearTabDrops();
          const r = btn.getBoundingClientRect();
          btn.classList.add(e.clientX - r.left < r.width / 2 ? "drop-left" : "drop-right");
        });
        btn.addEventListener("dragleave", () => btn.classList.remove("drop-left", "drop-right"));
        btn.addEventListener("drop", (e: any) => {
          if (dragPageFrom === null || dragPageFrom === i) return;
          e.preventDefault();
          const r = btn.getBoundingClientRect();
          let to = e.clientX - r.left < r.width / 2 ? i : i + 1;
          const from = dragPageFrom; dragPageFrom = null; clearTabDrops();
          if (from < to) to--;                   // the removed page shifts later indices down
          ev.pages.splice(to, 0, ev.pages.splice(from, 1)[0]);
          pageIdx = to; redrawTabs(); redrawPage();
        });
        tabs.appendChild(btn);
      });
    }
    function redrawPage() {
      const pg = ev.pages[pageIdx];
      pageBox.innerHTML = "";
      // ---- right pane: live inspector (Show Text inline; placeholder otherwise) ----
      const inspector = h("div", { class: "event-inspector" });
      let mountedCmd: any = null, dirtySinceMount = false, selfCommitting = false;
      // eslint-disable-next-line prefer-const -- assigned later (after `commit` closes over it); kept `let` verbatim
      let cw: any;   // command-list widget, assigned below; inline commits trigger cw.redraw()
      function showPlaceholder() {
        mountedCmd = null;
        inspector.innerHTML = "";
        inspector.appendChild(h("div", { class: "ev-insp-empty" },
          t("Select a command to edit here, or double-click any command to edit in the dialog.")));
      }
      function mountInspector(c: any) {
        mountedCmd = c; dirtySinceMount = false;
        inspector.innerHTML = "";
        const formBox = h("div", { class: "ev-insp-form" });
        const apply = mountForm(c, formBox);   // reuse the command's own form builder verbatim
        inspector.appendChild(formBox);
        if (!formBox.childNodes.length)        // no-parameter commands (erase/save/gameover/totitle)
          formBox.appendChild(h("div", { class: "ev-insp-empty" }, t("This command has no parameters.")));
        if (c.t === "choices" || c.t === "if" || c.t === "loop") // nested branches are authored in the tree / via ports, not here
          inspector.appendChild(h("div", { class: "ev-insp-hint" },
            t(pg.graph ? "Branches connect via the node's output ports." : "Branch contents are edited in the command list.")));
        function commit() {
          if (!dirtySinceMount) { undoApi.snapshot(); dirtySinceMount = true; }  // one undo step per mount
          apply();
          selfCommitting = true;
          // Refresh the command's list-row summary (same identity → no remount).
          if (cw.refresh) cw.refresh(c); else cw.redraw();
          selfCommitting = false;
        }
        formBox.addEventListener("input", commit);
        formBox.addEventListener("change", commit);
      }
      // Selection → inspector. Same command during our own inline commit is a no-op (keeps
      // focus); the same command from any OTHER cause (modal edit, undo/redo) force-remounts
      // so the inspector re-reads a fresh working copy and never overwrites external edits.
      function onSelect(cmd: any) {
        if (cmd) {
          if (cmd === mountedCmd && selfCommitting) return;
          mountInspector(cmd);
        } else {
          showPlaceholder();
        }
      }
      showPlaceholder();

      // ---- left pane: Conditions + Appearance + Behaviour (always expanded) ----
      function section(title: any, bodyKids: any, badge?: any) {
        const secHead = h("div", { class: "ev-sec-head" }, h("span", { class: "ev-sec-title" }, t(title)), badge || null);
        return h("div", { class: "ev-section" }, secHead, h("div", { class: "ev-sec-body" }, ...bodyKids));
      }

      // Shared label-left / control-right row, used by Conditions, Appearance, and Behaviour.
      function propRow(label: any, control: any) {
        return h("div", { class: "prop-row" }, h("span", { class: "prop-label" }, t(label)), h("div", { class: "prop-ctrl" }, control));
      }

      const condBadge = h("span", { class: "ev-badge" });
      function refreshConditions() {
        const n = (pg.cond.switchId ? 1 : 0) + (pg.cond.varId ? 1 : 0) + (pg.cond.selfSw ? 1 : 0)
          + (pg.cond.questId ? 1 : 0) + (pg.cond.objectiveQuestId ? 1 : 0) + (pg.cond.timeBand ? 1 : 0);
        condBadge.textContent = n ? tr("{n} active", { n }) : "";
        condBadge.style.display = n ? "" : "none";
      }
      // Day/night page gate (Phase 5): "(any)" = the pre-Phase-5 behavior.
      function timeBandOpts() {
        const o: any = [
          { v: "", l: tr("(any time)") },
          { v: "morning", l: tr("Morning (5–10)") },
          { v: "day", l: tr("Day (10–17)") },
          { v: "evening", l: tr("Evening (17–21)") },
          { v: "night", l: tr("Night (21–5)") },
        ];
        o.stringValues = true;
        return o;
      }
      // Quest objective condition: the objective dropdown depends on the chosen quest, so it
      // rebuilds whenever the objective-quest selection changes (preserved from the quest system).
      const objWrap = h("div", { class: "prop-ctrl" });
      function redrawObjectiveList() {
        const q = RA.byId(S.proj.quests, pg.cond.objectiveQuestId);
        const opts = [{ v: 0, l: tr("(none)") }].concat(((q && q.objectives) || []).map((obj: any, i: any) => ({ v: i, l: (i + 1) + ": " + (obj.label || choiceWord(obj.kind || "event")) })));
        objWrap.innerHTML = "";
        objWrap.appendChild(sel(pg.cond, "objectiveIndex", opts));
      }
      redrawObjectiveList();
      const condSection = section(tr("Conditions"), [
        h("div", { class: "prop-rows" },
          propRow(tr("Switch"), sel(pg.cond, "switchId", switchOpts(), refreshConditions)),
          propRow(tr("Variable"), h("div", { class: "cond-var" },
            sel(pg.cond, "varId", varOpts(), refreshConditions),
            // A page that never chose a comparison uses ≥, so show that, not an empty box.
            sel({ get cmp() { return pg.cond.cmp || ">="; }, set cmp(v: any) { pg.cond.cmp = v; } }, "cmp", cmpOpts(), refreshConditions),
            nIn(pg.cond, "varVal"))),
          propRow(tr("Self-Switch"), sel(pg.cond, "selfSw",
            [{ v: "", l: tr("(none)") }, { v: "A", l: "A" }, { v: "B", l: "B" }, { v: "C", l: "C" }, { v: "D", l: "D" }],
            refreshConditions)),
          propRow(tr("Quest"), sel(pg.cond, "questId", dbOpts(S.proj.quests, "(none)"), refreshConditions)),
          propRow(tr("Status"), sel(pg.cond, "questStatus", stringSelOpts(["inactive", "active", "completed", "failed", "abandoned"]))),
          propRow(tr("Obj. quest"), sel(pg.cond, "objectiveQuestId", dbOpts(S.proj.quests, "(none)"),
            () => { refreshConditions(); redrawObjectiveList(); })),
          h("div", { class: "prop-row" }, h("span", { class: "prop-label" }, t("Objective")), objWrap),
          propRow(tr("Obj. is"), sel(pg.cond, "objectiveStatus", stringSelOpts(["incomplete", "completed"]))),
          propRow(tr("Time of day"), sel(pg.cond, "timeBand", timeBandOpts(), refreshConditions))),
      ], condBadge);
      refreshConditions();

      const preview = h("span", { class: "char-preview" });
      function redrawPreview() {
        preview.innerHTML = "";
        const ci = Assets.charsetIndex(pg.charset);
        if (ci >= 0) preview.appendChild(fitPicture(Assets.charFrameCanvas(ci, pg.dir || 0, shownPose(pg, Assets.charsets[ci])), 144, 144));
      }
      redrawPreview();
      const way = wayPicker(pg, "billboard", followGame(characterBillboard(S.proj.system)),
        () => characterBillboard(S.proj.system, pg), () => characterArt(pg.charset, pg.dir));
      const size = sizeButton(() => pg.charset || "", redrawPreview);
      // A door opens once, a lever is pulled once: the moment the event turns to this page.
      const plays = { get way() { return pg.play || ""; }, set way(v: string) { if (v) pg.play = v; else { delete pg.play; delete pg.playTicks; } },
        get ticks() { return pg.playTicks || PLAY_TICKS; }, set ticks(n: number) { if (Number(n) === PLAY_TICKS) delete pg.playTicks; else pg.playTicks = Number(n); } };
      const speeds = PLAY_SPEEDS.some((s) => s.v === plays.ticks) ? PLAY_SPEEDS.slice() : [...PLAY_SPEEDS, { v: plays.ticks, l: tr("{ticks} frames", { ticks: plays.ticks }) }];
      const playSpeed = propRow(tr("Speed"), sel(plays, "ticks", speeds));
      const playRow = propRow(tr("When it turns to this page"), sel(plays, "way", [{ v: "", l: tr("The picture just changes") }, ...PLAY_WAYS.map((w) => ({ v: w.id, l: w.label }))], () => { playSpeed.hidden = !pg.play; redrawPreview(); }));
      playRow.title = tr("Doors, levers and gates: the pictures play once, from the first to the last. A gate that disappears stops blocking the way when it is open.");
      playSpeed.hidden = !pg.play;
      const appSection = section(tr("Appearance"), [
        h("div", { class: "appearance-row" },
          h("div", { class: "prop-rows appearance-fields" },
            propRow(tr("Graphic"), characterSel(pg, "charset", () => { redrawPreview(); way.refresh(); size.refresh(); })),
            propRow(tr("Size"), size.control),
            propRow(tr("Facing"), sel(pg, "dir", DIR_OPTS, redrawPreview)),
            propRow(tr("Pose"), sel(pg, "pose", [{ v: "", l: tr("Usual") }, { v: 0, l: tr("First picture") }, { v: 1, l: tr("Middle picture") }, { v: 2, l: tr("Last picture") }, { v: "move", l: tr("Keep moving") }], redrawPreview)),
            playRow, playSpeed,
            propRow(tr("On 3D maps"), way.control), way.about),
          preview),
      ]);
      // Only a chaser needs to know how far it sees; 5 tiles goes without saying.
      const range = { get v() { return pg.chaseRange || CHASE_RANGE; }, set v(n: number) { if (n > 0 && n !== CHASE_RANGE) pg.chaseRange = n; else delete pg.chaseRange; } };
      const sees = propRow(tr("Sees this far"), nIn(range, "v", 1, 30));
      sees.title = tr("How many tiles away it notices the player. Give it the Player touch trigger, and catching the player runs its commands.");
      sees.hidden = pg.moveType !== "chase";
      // An enemy of Action Combat has its own way to move (see below).
      const movement = h("div", { class: "prop-rows" },
        propRow(tr("Movement"), sel(pg, "moveType", [{ v: "fixed", l: tr("Fixed") }, { v: "random", l: tr("Random") }, { v: "chase", l: tr("Chase the player") }], () => { sees.hidden = pg.moveType !== "chase"; })),
        sees,
        // Wander leash (post-2.0). 0 keeps the old "wander anywhere"
        // behaviour, so every existing page reads exactly as it did.
        propRow(tr("Max wander"), nIn(pg, "maxDistance", 0, 99)),
        h("div", { class: "dim" },
          tr("Max wander: how many tiles this event may get from where you placed it. 0 means no limit. A wandering shopkeeper with 3 stays in their shop.")));
      const behSection = section(tr("Behaviour"), [
        h("div", { class: "prop-rows" },
          propRow(tr("Trigger"), sel(pg, "trigger", [
            { v: "action", l: tr("Action button") }, { v: "touch", l: tr("Player touch") },
            { v: "auto", l: tr("Autorun") }, { v: "parallel", l: tr("Parallel") }])),
          movement,
          propRow(tr("Priority"), sel(pg, "priority", [{ v: "below", l: tr("Below player") }, { v: "same", l: tr("Same as player") }, { v: "above", l: tr("Above player") }])),
          tick("Through", chk(pg, "through"), "Nothing blocks it, and it blocks nothing.")),
      ]);
      pg.combat = Object.assign(RA.defaultActionCombat(), pg.combat || {});
      const fights = !!pg.combat.enabled;
      const enemySection = section(tr("Enemy on the map"), mapEnemyBody(pg, redrawPage), fights ? h("span", { class: "ev-badge" }, tr("Action Combat")) : null);
      enemySection.classList.add("ev-enemy");
      if (fights) movement.replaceWith(h("div", { class: "dim" }, tr("It walks and fights by itself, as chosen under Enemy on the map.")));

      const left = h("div", { class: "event-ide-col event-ide-left" }, enemySection, condSection, appSection, behSection);

      // ---- center pane: command list OR Atlas Graph (Phase 4) ----
      const mode = pg.graph ? (viewPref.get(pg) || "graph") : "list";

      // Read-only rendering of the compiled commands while a graph owns the page.
      function compiledPreview() {
        const rowsBox = h("div", { class: "cmdlist cmd-readonly" });
        const rows: any[] = [];
        buildCmdRows(pg.commands, 0, rows);
        rows.forEach((r2: any) => {
          if (r2.slot) return;
          rowsBox.appendChild(h("div", {
            class: "cmdrow" + (r2.label ? " branch" : ""),
            style: "padding-left:" + (8 + r2.depth * 18) + "px",
          }, r2.label ? r2.label : "◆ " + cmdSummary(r2.cmd)));
        });
        if (!pg.commands.length) rowsBox.appendChild(h("div", { class: "ev-insp-empty" }, t("The graph compiles to no commands yet.")));
        const el = h("div", { class: "cmdlist-wrap" },
          h("div", { class: "cmdbtns" },
            h("div", { class: "cmdbanner-title" }, h("span", null, t("Commands")), h("span", { class: "ev-cmd-count" }, "(" + pg.commands.length + ")"),
              pg.combat.enabled && pg.combat.runs ? h("span", { class: "dim" }, tr("run when it is beaten")) : null),
            h("div", { class: "ev-ro-note" }, t("Compiled from the graph — read-only"))),
          rowsBox);
        return { el, redraw() {} };
      }

      function toGraphView() {
        if (!pg.graph) {
          undoApi.snapshot();
          pg.graph = decompileCommands(pg.commands);
          // recompile immediately: normalizes the list (e.g. branch arrays
          // always present) so graph and commands are in lockstep from here on
          pg.commands = compileGraph(pg.graph).commands;
          touch();
        }
        viewPref.set(pg, "graph");
        redrawPage();
      }
      function toListView() { viewPref.set(pg, "list"); redrawPage(); }
      function detachGraph() {
        confirmBox(t("Remove the graph and edit the compiled commands directly? Node positions and comments will be lost."), () => {
          undoApi.snapshot();
          delete pg.graph;
          viewPref.delete(pg);
          touch();
          redrawPage();
        });
      }

      const viewBar = h("div", { class: "ev-viewtoggle" },
        h("div", { class: "ev-viewtoggle-seg" },
          h("button", { class: "mini" + (mode === "list" ? " sel" : ""), onclick: toListView }, t("List")),
          h("button", { class: "mini" + (mode === "graph" ? " sel" : ""), title: pg.graph ? "" : t("Convert this page to an Atlas Graph (lossless)"), onclick: toGraphView }, t("Graph"))),
        pg.graph ? h("button", { class: "mini ev-detach", onclick: detachGraph }, t("Convert to list…")) : null);

      cw = pg.graph && mode === "graph"
        ? graphEditorWidget(() => ev.pages[pageIdx], undoApi, onSelect)
        : pg.graph ? compiledPreview()
        : cmdListWidget(() => ev.pages[pageIdx].commands, undoApi, onSelect, pg.combat.enabled && pg.combat.runs ? tr("run when it is beaten") : "");
      pageList = cw;
      // The host keeps the "center column has no intrinsic height" contract:
      // the widget absolute-fills it, the view bar sits above in normal flow.
      const center = h("div", { class: "event-ide-col event-ide-center" },
        viewBar, h("div", { class: "ev-center-host" }, cw.el));

      // ---- right pane: inspector ----
      const right = h("div", { class: "event-ide-col event-ide-right" }, inspector);

      pageBox.appendChild(h("div", { class: "event-ide" }, left, center, right));
    }

    const evIcon = h("span", { class: "event-icon" });
    evIcon.innerHTML = ICONS.event;   // the person glyph used by the Event tool in the main editor
    const closeX = h("button", { class: "event-close", title: t("Close") }, "✕");
    head.appendChild(h("div", { class: "event-topbar" },
      h("div", { class: "event-topbar-id" },
        evIcon,
        tIn(ev, "name", "event-name-input")),
      tabs,
      closeX));
    head.appendChild(pageBox);
    redrawTabs(); redrawPage();

    // Footer: map position pinned far left, OK/Cancel right-aligned like every other dialog.
    const okBtn = h("button", { class: "primary" }, t("OK"));
    const cancelBtn = h("button", null, t("Cancel"));
    const footer = h("div", { class: "modal-btns event-footer" },
      h("div", { class: "ef-left" },
        h("span", { class: "event-pos-foot" },
          h("span", { class: "epf-label" }, t("Map Position:")),
          h("span", { class: "epf-val" }, ev.x + ", " + ev.y))),
      h("div", { class: "ef-right" }, okBtn, cancelBtn));

    const evModal = modal({
      title: tr("Event — {name}", { name: esc(evOriginal.name) }),
      content: head,
      wide: true,
      class: "roomy event-modal",
      draft: true, // everything in here edits `ev`, the clone; OK writes it back
      dismissable: false,
      onClose() { closePageMenu(); document.removeEventListener("keydown", onEvKey); },
      footer,
    });
    okBtn.onclick = () => {
      pushUndo("Event edit");
      Object.assign(evOriginal, ev);
      if (onCommitNew) onCommitNew(evOriginal);   // new event: insert into the map now (not before)
      touch(); renderMap(); evModal.close();
    };
    cancelBtn.onclick = () => evModal.close();
    if (at.cmd && pageList.show) pageList.show(nthCommand(curPage().commands, commandNumber(evOriginal.pages[pageIdx].commands, at.cmd)));
    evOverlay = evModal.el.parentElement;
    closeX.onclick = () => evModal.close();   // ✕ in the header = Cancel (discard the working clone)
  }
