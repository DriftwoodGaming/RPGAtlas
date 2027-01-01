/* RPGAtlas — reusable Dialogue & Cutscenes authoring workspace.
   Conversation assets are trees of Line, Choice, and Cutscene nodes. The
   runtime walks them through the ordinary message/event interpreters, so the
   dedicated editor does not create a second gameplay system. GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { Assets, RA, Sfx, editorState as S } from "../editor-state";
import { faceSel } from "../art-picker";
import {
  h, tIn, nIn, sel, chk, field, row, tick, SE_OPTS,
} from "../dom";
import { modal, confirmBox } from "../modals";
import { touch } from "../persistence";
import { beginEdit, endEdit } from "../edit-scope";
import type { ScopeSpec } from "../scoped-restore";
import { cmdListWidget } from "../event-editor/command-list";
import { cmdSummary, condSummary, conditionGroupWidget } from "../event-editor/command-defs";
import { textCodeBar } from "../event-editor/text-codes";
import { flashStatus } from "../map-editor/status";

let liveRefresh: null | (() => void) = null;
const dialogueScope: ScopeSpec = {
  label: "Dialogue edit",
  get: () => S.proj,
  skip: ["maps"],
  refresh() { if (liveRefresh) liveRefresh(); },
};

function facePreview(key: string): any {
  const box = h("span", { class: "dialogue-face-preview" });
  const index = Assets.charsetIndex(key || "");
  if (index >= 0) box.appendChild(Assets.faceCanvas(index));
  else box.appendChild(h("span", { class: "dim" }, tr("No portrait")));
  return box;
}

/** A field that takes the whole width of its pane or card. */
function wideField(label: string, control: any): any {
  const el = field(label, control);
  el.classList.add("full");
  return el;
}

function targetOpts(dialogue: any): any[] {
  return [{ v: 0, l: tr("End conversation") }].concat((dialogue.nodes || []).map((node: any) => ({
    v: node.id,
    l: node.id + ": " + nodeLabel(dialogue, node),
  })));
}

function speakerOf(dialogue: any, node: any): any {
  return RA.byId(dialogue.speakers || [], Number(node.speakerId));
}

function nodeLabel(dialogue: any, node: any): string {
  if (!node) return tr("Missing node");
  if (node.kind === "choice") return tr("Choice · {slice}", { slice: String(node.text || tr("Choose…")).split("\n")[0].slice(0, 38) });
  if (node.kind === "hub") return tr("Topic Hub · {slice}", { slice: String(node.text || tr("Ask about…")).split("\n")[0].slice(0, 34) });
  if (node.kind === "cutscene") return tr("Cutscene · {n}", { n: node.label || tr("{n} commands", { n: (node.commands || []).length }) });
  const speaker = speakerOf(dialogue, node);
  return (speaker ? speaker.name + " · " : "") + String(node.text || tr("Empty line")).split("\n")[0].slice(0, 42);
}

/** The "Only if…" control shared by nodes, choice options and topics. It
 *  opens the SAME multi-condition builder the event system uses, so every
 *  operand available to Conditional Branch (self-switches, variable-vs-
 *  variable, item counts, online state…) is available here too — and, like
 *  there, several conditions can be combined with ALL/ANY.
 *  `owner.condition` is the single storage slot; absent means always. */
function conditionCell(owner: any, redraw: () => void, alwaysLabel: string): any {
  const has = !!owner.condition;
  function open() {
    const group = conditionGroupWidget(owner.condition, {
      matchLabel: tr("Use this when"),
      emptyLabel: tr("No conditions yet — {alwaysLabel}. Add one below to control it.", { alwaysLabel }),
    });
    modal({
      title: "Only if…",
      class: "roomy",
      content: group.el,
      wide: true, // the inline condition builder needs the room
      buttons: [
        { label: "OK", primary: true, onClick(close: any) {
          const value = group.value();
          if (value) owner.condition = value; else delete owner.condition;
          touch(); close(); redraw();
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }
  return h("span", { class: "dialogue-cond-cell" },
    h("span", { class: has ? "dialogue-cond-text" : "dim" }, has ? tr("if {condSummary}", { condSummary: condSummary(owner.condition) }) : alwaysLabel),
    h("button", { class: "mini", onclick: open }, has ? tr("Edit…") : tr("Only if…")),
    has ? h("button", { class: "mini danger", onclick() { delete owner.condition; touch(); redraw(); } }, "✕") : null);
}

function openSpeakerManager(dialogue: any, after: () => void): void {
  const content = h("div", { class: "dialogue-speakers" });
  function redraw() {
    content.innerHTML = "";
    content.appendChild(h("div", { class: "dim" }, tr("Speakers provide a reusable display name and default portrait. Individual lines can override the portrait.")));
    for (const speaker of dialogue.speakers || []) {
      const preview = facePreview(speaker.portrait);
      content.appendChild(h("div", { class: "dialogue-speaker-row" },
        field("Name", tIn(speaker, "name")),
        field("Portrait", faceSel(speaker, "portrait", () => redraw())),
        preview,
        h("button", { class: "mini danger", onclick() {
          dialogue.speakers.splice(dialogue.speakers.indexOf(speaker), 1);
          for (const node of dialogue.nodes || []) if (node.speakerId === speaker.id) node.speakerId = 0;
          touch(); redraw(); after();
        } }, tr("Remove"))));
    }
    content.appendChild(h("button", { class: "primary", onclick() {
      dialogue.speakers.push({ id: RA.nextId(dialogue.speakers), name: "Speaker", portrait: "" });
      touch(); redraw(); after();
    } }, tr("+ Add Speaker")));
  }
  redraw();
  modal({ title: "Dialogue Speakers", class: "roomy", wide: true, content, onClose: after });
}

function openPreview(dialogue: any): void {
  const content = h("div", { class: "dialogue-preview" });
  let nodeId = Number(dialogue.startNodeId) || 0;
  function show(id: number) {
    nodeId = id;
    content.innerHTML = "";
    const node = RA.byId(dialogue.nodes || [], nodeId);
    if (!node) {
      content.appendChild(h("div", { class: "dialogue-preview-end" }, tr("End of conversation")));
      return;
    }
    if (node.condition) content.appendChild(h("div", { class: "dialogue-preview-condition" }, tr("Preview assumes this node's condition is true.")));
    if (node.kind === "cutscene") {
      content.appendChild(h("div", { class: "dialogue-preview-cutscene" },
        h("b", null, node.label || tr("Cutscene commands")),
        h("div", { class: "dim" }, tr("{n} event command(s)", { n: (node.commands || []).length })),
        ...(node.commands || []).slice(0, 6).map((command: any) => h("div", { class: "dialogue-preview-command" }, cmdSummary(command)))));
      content.appendChild(h("button", { class: "primary", onclick: () => show(Number(node.nextId) || 0) }, tr("Continue")));
      return;
    }
    const speaker = speakerOf(dialogue, node);
    const portrait = node.portrait || (speaker && speaker.portrait) || "";
    const bubble = h("div", { class: "dialogue-preview-bubble" },
      facePreview(portrait),
      h("div", { class: "dialogue-preview-copy" },
        h("b", null, speaker ? speaker.name : tr("Narrator")),
        h("div", { class: "dialogue-preview-text" }, node.text || (node.kind === "choice" ? tr("Choose…") : "")),
        node.key ? h("code", null, node.key) : null));
    content.appendChild(bubble);
    if (node.voice) content.appendChild(h("button", { class: "mini", onclick: () => Sfx.play(node.voice) }, tr("▶ Voice cue")));
    if (node.kind === "hub") {
      // The preview shows the whole pool (conditions are assumed true) in the
      // order the player would see it, so the priority ordering is checkable
      // without launching the game.
      const pool = (dialogue.topics || []).slice()
        .sort((a: any, b: any) => (Number(b.priority) || 0) - (Number(a.priority) || 0));
      const cap = Number(node.maxTopics) || 0;
      for (const topic of (cap > 0 ? pool.slice(0, cap) : pool)) {
        content.appendChild(h("button", { class: "dialogue-preview-choice", onclick: () => show(Number(topic.nextId) || 0) },
          (topic.condition ? tr("{n} (if…)", { n: topic.text || tr("Topic") }) : topic.text || tr("Topic"))));
      }
      if (!pool.length) content.appendChild(h("div", { class: "dim" }, tr("No topics in this dialogue's pool yet.")));
      const exitText = node.exitText == null ? tr("Leave") : String(node.exitText);
      if (exitText) content.appendChild(h("button", { onclick: () => show(Number(node.nextId) || 0) }, exitText));
    } else if (node.kind === "choice") {
      const options = node.options || [];
      if (!options.length) content.appendChild(h("button", { onclick: () => show(Number(node.nextId) || 0) }, tr("Continue")));
      for (const option of options) content.appendChild(h("button", { class: "dialogue-preview-choice", onclick: () => show(Number(option.nextId) || Number(node.nextId) || 0) },
        (option.condition ? tr("{n} (if…)", { n: option.text || tr("Choice") }) : option.text || tr("Choice"))));
    } else {
      content.appendChild(h("button", { class: "primary", onclick: () => show(Number(node.nextId) || 0) }, tr("Continue")));
    }
  }
  show(nodeId);
  modal({ title: tr("Dialogue Preview · {name}", { name: dialogue.name }), class: "roomy", wide: true, content });
}

function generateKeys(dialogue: any): void {
  const slug = String(dialogue.name || "dialogue").toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "") || "dialogue";
  for (const node of dialogue.nodes || []) {
    if ((node.kind === "line" || node.kind === "choice" || node.kind === "hub") && !node.key) node.key = "dialogue." + slug + "." + node.id;
    if (node.kind === "choice") {
      (node.options || []).forEach((option: any, index: number) => {
        if (!option.key) option.key = "dialogue." + slug + "." + node.id + ".choice." + (index + 1);
      });
    }
  }
  // Topics live on the asset rather than a node, so they key off the pool.
  for (const topic of dialogue.topics || []) {
    if (!topic.key) topic.key = "dialogue." + slug + ".topic." + topic.id;
  }
  touch();
  flashStatus(tr("Generated missing dialogue localization keys"));
}

export function openDialogueWorkspace(initialDialogueId?: number, initialNodeId?: number): void {
  S.proj.dialogues = Array.isArray(S.proj.dialogues) ? S.proj.dialogues : [];
  const wrap = h("div", { class: "dialogue-workspace" });
  const assetPane = h("aside", { class: "dialogue-assets" });
  const treePane = h("section", { class: "dialogue-tree-pane" });
  const inspector = h("aside", { class: "dialogue-inspector" });
  wrap.append(assetPane, treePane, inspector);
  let dialogue: any = RA.byId(S.proj.dialogues, Number(initialDialogueId)) || S.proj.dialogues[0] || null;
  let node: any = dialogue && (RA.byId(dialogue.nodes, Number(initialNodeId)) || RA.byId(dialogue.nodes, dialogue.startNodeId));

  function selectDialogue(next: any) {
    dialogue = next;
    node = dialogue ? RA.byId(dialogue.nodes, dialogue.startNodeId) || dialogue.nodes[0] || null : null;
    redraw();
  }

  function addDialogue() {
    const next = RA.defaultDialogue();
    next.id = RA.nextId(S.proj.dialogues);
    next.name = "Dialogue " + next.id;
    S.proj.dialogues.push(next);
    touch(); selectDialogue(next);
  }

  function addNode(kind: string) {
    if (!dialogue) return;
    const id = RA.nextId(dialogue.nodes);
    const speakerId = (node && node.speakerId) || 0; // the same person goes on talking
    const next: any = kind === "choice"
      ? { id, kind, speakerId, portrait: "", voice: "", text: tr("What will you say?"), key: "", nextId: 0, options: [{ text: tr("Choice"), key: "", nextId: 0 }] }
      : kind === "hub"
        ? { id, kind, speakerId, portrait: "", voice: "", text: tr("What do you want to ask about?"), key: "", nextId: 0, exitText: tr("Leave"), includeIds: [], maxTopics: 0 }
        : kind === "cutscene"
          ? { id, kind, label: "Cutscene commands", commands: [], nextId: 0 }
          : { id, kind: "line", speakerId, portrait: "", voice: "", text: tr("New dialogue line."), key: "", nextId: 0 };
    // A brand-new hub with nothing to offer is a dead end, so seed the pool.
    if (kind === "hub") {
      dialogue.topics = Array.isArray(dialogue.topics) ? dialogue.topics : [];
      if (!dialogue.topics.length) dialogue.topics.push({ id: 1, text: tr("New topic"), key: "", nextId: 0 });
    }
    dialogue.nodes.push(next);
    if (!dialogue.startNodeId) dialogue.startNodeId = id;
    // A new part continues the one that is open. Topics lead to
    // answers of their own (writeAnswer), so a hub is not touched.
    else if (node && !node.nextId && node.kind !== "hub") node.nextId = id;
    node = next;
    touch(); redraw();
  }

  /** Open the answer to a topic or a choice, making an empty one the first time.
   *  After a topic's answer the player is back at the list of topics. */
  function openAnswer(asked: any) {
    const from = node, there = RA.byId(dialogue.nodes, Number(asked.nextId));
    if (there) { node = there; redraw(); return; }
    const id = RA.nextId(dialogue.nodes);
    node = { id, kind: "line", speakerId: from.speakerId || 0, portrait: from.portrait || "", voice: "", text: "", key: "", nextId: 0 };
    dialogue.nodes.push(node);
    asked.nextId = id;
    touch(); redraw();
    inspector.querySelector("textarea")?.focus();
  }
  const answerButton = (asked: any) => h("button", { class: "mini", onclick: () => openAnswer(asked) },
    RA.byId(dialogue.nodes, Number(asked.nextId)) ? tr("Open the answer") : tr("✎ Write the answer"));

  function deleteNode(target: any) {
    if (!dialogue || !target) return;
    dialogue.nodes.splice(dialogue.nodes.indexOf(target), 1);
    for (const other of dialogue.nodes) {
      if (other.nextId === target.id) other.nextId = 0;
      for (const option of other.options || []) if (option.nextId === target.id) option.nextId = 0;
    }
    // Topics route to nodes too, so a deleted node must not leave one dangling.
    for (const topic of dialogue.topics || []) if (topic.nextId === target.id) topic.nextId = 0;
    if (dialogue.startNodeId === target.id) dialogue.startNodeId = dialogue.nodes[0] ? dialogue.nodes[0].id : 0;
    node = RA.byId(dialogue.nodes, dialogue.startNodeId) || dialogue.nodes[0] || null;
    touch(); redraw();
  }

  function redrawAssets() {
    assetPane.innerHTML = "";
    assetPane.appendChild(h("div", { class: "dialogue-pane-title" }, tr("Dialogue Assets")));
    assetPane.appendChild(h("button", { class: "primary", onclick: addDialogue }, tr("+ New Dialogue")));
    const list = h("div", { class: "dialogue-asset-list" });
    for (const entry of S.proj.dialogues) list.appendChild(h("button", {
      class: "dialogue-asset" + (entry === dialogue ? " sel" : ""), onclick: () => selectDialogue(entry),
    }, h("b", null, entry.name || tr("Dialogue")), h("span", { class: "dim" }, tr("{n} nodes", { n: (entry.nodes || []).length }))));
    if (!S.proj.dialogues.length) list.appendChild(h("div", { class: "dim dialogue-empty" }, tr("Create a reusable conversation or cutscene to begin.")));
    assetPane.appendChild(list);
  }

  function redrawTree() {
    treePane.innerHTML = "";
    if (!dialogue) {
      treePane.appendChild(h("div", { class: "dialogue-empty" }, tr("No dialogue asset selected.")));
      return;
    }
    const nameInput = tIn(dialogue, "name");
    nameInput.addEventListener("input", redrawAssets);
    treePane.appendChild(h("div", { class: "dialogue-asset-head" },
      field("Asset name", nameInput),
      h("button", { onclick: () => openSpeakerManager(dialogue, redraw) }, tr("Speakers…")),
      h("button", { onclick() { generateKeys(dialogue); redraw(); } }, tr("Generate keys")),
      h("button", { class: "primary", onclick: () => openPreview(dialogue) }, tr("▶ Preview")),
      h("button", { class: "danger", onclick() {
        confirmBox(tr("Delete dialogue \"{name}\"? Play Dialogue commands that reference it will become empty references.", { name: dialogue.name }), () => {
          S.proj.dialogues.splice(S.proj.dialogues.indexOf(dialogue), 1); touch(); selectDialogue(S.proj.dialogues[0] || null);
        });
      } }, tr("Delete"))));
    treePane.appendChild(wideField(tr("Production notes"), tIn(dialogue, "description")));
    treePane.appendChild(h("div", { class: "dialogue-node-toolbar" },
      h("b", null, tr("Conversation tree")),
      h("button", { onclick: () => addNode("line") }, tr("+ Line")),
      h("button", { onclick: () => addNode("choice") }, tr("+ Choice")),
      h("button", { onclick: () => addNode("hub") }, tr("+ Topic Hub")),
      h("button", { onclick: () => addNode("cutscene") }, tr("+ Cutscene"))));
    const tree = h("div", { class: "dialogue-tree" });
    const rendered = new Set<number>();
    const visiting = new Set<number>();
    // A topic's answer ends back at its list of topics; anything else ends the talk.
    const renderBranch = (id: number, depth: number, branchLabel?: string, end = tr("End")) => {
      if (!id) {
        tree.appendChild(h("div", { class: "dialogue-end", style: "--depth:" + depth }, branchLabel ? branchLabel + " → " + end : end));
        return;
      }
      const current = RA.byId(dialogue.nodes, id);
      if (!current) {
        tree.appendChild(h("div", { class: "dialogue-end warning", style: "--depth:" + depth }, tr("Missing node #{id}", { id })));
        return;
      }
      if (visiting.has(id) || rendered.has(id)) {
        tree.appendChild(h("button", { class: "dialogue-node-ref", style: "--depth:" + depth, onclick: () => { node = current; redraw(); } }, (branchLabel ? tr("{branchLabel} → ↪ Node {id}", { branchLabel, id }) : tr("↪ Node {id}", { id }))));
        return;
      }
      visiting.add(id); rendered.add(id);
      const speaker = speakerOf(dialogue, current);
      const card = h("button", {
        class: "dialogue-node-card " + current.kind + (current === node ? " sel" : ""),
        style: "--depth:" + depth,
        onclick: () => { node = current; redraw(); },
      },
      h("span", { class: "dialogue-node-id" }, (current.id === dialogue.startNodeId ? tr("START · #{id}", { id: current.id }) : "#" + current.id)),
      branchLabel ? h("span", { class: "dialogue-branch-label" }, branchLabel) : null,
      h("b", null, current.kind === "cutscene" ? (current.label || tr("Cutscene"))
        : current.kind === "choice" ? tr("Choice")
        : current.kind === "hub" ? tr("Topic Hub")
        : (speaker ? speaker.name : tr("Narrator"))),
      h("span", null, current.kind === "cutscene" ? tr("{n} command(s)", { n: (current.commands || []).length }) : String(current.text || "").split("\n")[0].slice(0, 70)),
      current.condition ? h("span", { class: "dialogue-node-badge" }, tr("Conditional")) : null,
      current.voice ? h("span", { class: "dialogue-node-badge" }, tr("Voice")) : null,
      current.key ? h("code", null, current.key) : null);
      tree.appendChild(card);
      if (current.kind === "choice") {
        const options = current.options || [];
        if (!options.length) renderBranch(Number(current.nextId) || 0, depth + 1, tr("No options"), end);
        // The label carries the guard, so a glance at the tree says which
        // options are conditional — the same "(if…)" cue the command list uses.
        options.forEach((option: any) => renderBranch(Number(option.nextId) || Number(current.nextId) || 0, depth + 1,
          (option.condition ? tr("{n} (if {condSummary})", { n: option.text || tr("Choice"), condSummary: condSummary(option.condition) }) : option.text || tr("Choice")), end));
      } else if (current.kind === "hub") {
        // A hub's branches are its dialogue's topics, in the order the player
        // will see them (priority first) — plus wherever "leave" goes.
        const pool = (dialogue.topics || []).slice()
          .sort((a: any, b: any) => (Number(b.priority) || 0) - (Number(a.priority) || 0));
        if (!pool.length) tree.appendChild(h("div", { class: "dialogue-end warning", style: "--depth:" + (depth + 1) }, tr("No topics yet — add one in the inspector")));
        for (const topic of pool) {
          renderBranch(Number(topic.nextId) || 0, depth + 1,
            "❓ " + (topic.text || tr("Topic"))
            + (Number(topic.priority) ? " [p" + topic.priority + "]" : "")
            + (topic.once ? " " + tr("(once)") : "")
            + (topic.condition ? " " + tr("(if {what})", { what: condSummary(topic.condition) }) : ""), tr("↩ Back to the topics"));
        }
        for (const id2 of current.includeIds || []) {
          const extra = RA.byId(S.proj.dialogues, Number(id2));
          tree.appendChild(h("div", { class: "dialogue-end", style: "--depth:" + (depth + 1) },
            (extra ? tr("+ topics from {name}", { name: extra.name }) : tr("+ topics from missing dialogue #{id2}", { id2 }))));
        }
        renderBranch(Number(current.nextId) || 0, depth + 1, current.exitText || tr("Leave"), end);
      } else renderBranch(Number(current.nextId) || 0, depth, undefined, end);
      visiting.delete(id);
    };
    renderBranch(Number(dialogue.startNodeId) || 0, 0);
    const unreachable = dialogue.nodes.filter((entry: any) => !rendered.has(entry.id));
    if (unreachable.length) {
      tree.appendChild(h("div", { class: "dialogue-unreachable-title" }, tr("Unlinked nodes")));
      for (const entry of unreachable) tree.appendChild(h("button", { class: "dialogue-node-card unlinked" + (entry === node ? " sel" : ""), onclick: () => { node = entry; redraw(); } }, "#" + entry.id + " · " + nodeLabel(dialogue, entry)));
    }
    treePane.appendChild(tree);
  }

  /** The top line of a choice or topic card: its number, and a remove button. */
  function cardHead(title: string, remove: () => void): any {
    return h("div", { class: "dialogue-card-head" }, h("b", null, title),
      h("button", { class: "mini danger", title: tr("Remove {title}", { title }), onclick() { remove(); touch(); redraw(); } }, "✕"));
  }

  let shownNode: any = null;
  function redrawInspector() {
    inspector.innerHTML = "";
    if (node !== shownNode) { inspector.scrollTop = 0; shownNode = node; } // another node starts at its top
    inspector.appendChild(h("div", { class: "dialogue-pane-title" }, tr("Node Inspector")));
    if (!dialogue || !node) {
      inspector.appendChild(h("div", { class: "dim dialogue-empty" }, tr("Select a node to edit its dialogue, routing, conditions, portrait, voice, or cutscene commands.")));
      return;
    }
    inspector.appendChild(h("div", { class: "dialogue-inspector-actions" },
      h("button", { class: node.id === dialogue.startNodeId ? "sel" : "", onclick() { dialogue.startNodeId = node.id; touch(); redraw(); } }, node.id === dialogue.startNodeId ? tr("✓ Start node") : tr("Make start")),
      h("button", { class: "danger", onclick: () => confirmBox(tr("Delete node #{id}?", { id: node.id }), () => deleteNode(node)) }, tr("Delete node"))));
    inspector.appendChild(wideField(tr("Run this node when"), conditionCell(node, () => { redrawInspector(); redrawTree(); }, "always")));
    if (node.kind === "cutscene") {
      inspector.appendChild(wideField(tr("Label"), tIn(node, "label")));
      inspector.appendChild(wideField(tr("After commands"), sel(node, "nextId", targetOpts(dialogue), redrawTree)));
      inspector.appendChild(h("div", { class: "subhead" }, tr("Event commands")));
      inspector.appendChild(h("div", { class: "dim" }, tr("Use the same movement, camera, pictures, audio, waits, switches, and other commands available on event pages and Atlas Graph.")));
      node.commands = Array.isArray(node.commands) ? node.commands : [];
      inspector.appendChild(cmdListWidget(() => node.commands, { snapshot() {} }).el);
      return;
    }
    const speakers = [{ v: 0, l: tr("Narrator / no speaker") }].concat((dialogue.speakers || []).map((speaker: any) => ({ v: speaker.id, l: speaker.name })));
    const voices: any = SE_OPTS();
    voices.unshift({ v: "", l: tr("(none)") });
    inspector.appendChild(field("Speaker", sel(node, "speakerId", speakers, redraw)));
    inspector.appendChild(row(field("Portrait override", faceSel(node, "portrait", redrawInspector)), facePreview(node.portrait || (speakerOf(dialogue, node) || {}).portrait || "")));
    inspector.appendChild(row(field("Voice cue", sel(node, "voice", voices)), node.voice ? h("button", { class: "mini", onclick: () => Sfx.play(node.voice) }, "▶") : null));
    const isHub = node.kind === "hub";
    const textarea = h("textarea", { rows: node.kind === "choice" || isHub ? 3 : 6, oninput(e: any) { node.text = e.target.value; touch(); redrawTree(); } }, node.text || "");
    inspector.appendChild(h("div", { class: "fld full" },
      h("span", null, node.kind === "choice" ? tr("Prompt") : isHub ? tr("Prompt shown above the topic list (optional)") : tr("Dialogue text")),
      textCodeBar(textarea), textarea));
    inspector.appendChild(wideField(tr("Localization key"), tIn(node, "key")));
    inspector.appendChild(wideField(node.kind === "choice" ? tr("Fallback when no option is linked")
      : isHub ? tr("After leaving the topic list") : tr("Next node"), sel(node, "nextId", targetOpts(dialogue), redrawTree)));
    if (node.kind === "choice") {
      inspector.appendChild(h("div", { class: "subhead" }, tr("Player choices")));
      node.options = Array.isArray(node.options) ? node.options : [];
      const options = h("div", { class: "dialogue-choice-options" });
      node.options.forEach((option: any, index: number) => options.appendChild(h("div", { class: "dialogue-choice-row" },
        cardHead(tr("Choice {n}", { n: index + 1 }), () => node.options.splice(index, 1)),
        wideField(tr("Text"), tIn(option, "text")),
        wideField(tr("Goes to"), sel(option, "nextId", targetOpts(dialogue), redraw)),
        answerButton(option),
        // Per-option show condition — the Dialogue System's own "Only if…",
        // matching Show Choices on event pages.
        wideField(tr("Show this option"), conditionCell(option, () => { redrawInspector(); redrawTree(); }, tr("always shown"))),
        wideField(tr("Localization key"), tIn(option, "key")))));
      options.appendChild(h("button", { onclick() { node.options.push({ text: tr("Choice"), key: "", nextId: 0 }); touch(); redraw(); } }, tr("+ Add choice")));
      inspector.appendChild(options);
      inspector.appendChild(h("div", { class: "dim" },
        tr("An option whose condition isn't met is left out of the list; the rest keep their own targets. If every option is hidden the node falls through to its fallback.")));
    }
    if (isHub) redrawHubInspector();
  }

  /** The Topic Hub inspector: the hub's own settings, then the dialogue's
   *  topic pool. Topics are edited HERE rather than in the tree because the
   *  point of the model is that they are a flat list — you add one and it
   *  shows up, instead of wiring it into a branch. */
  function redrawHubInspector() {
    inspector.appendChild(row(
      field("\"Stop asking\" option (blank = none)", tIn(node, "exitText")),
      field("Show at most (0 = all)", nIn(node, "maxTopics", 0, 99))));
    // Topic pools borrowed from other dialogue assets: a shared "Guild
    // topics" asset can hang off every guild member's hub.
    node.includeIds = Array.isArray(node.includeIds) ? node.includeIds : [];
    const others = S.proj.dialogues.filter((entry: any) => entry !== dialogue);
    const includes = h("div", { class: "minilist" });
    node.includeIds.forEach((id: any, index: number) => {
      const entry = RA.byId(S.proj.dialogues, Number(id));
      includes.appendChild(h("div", { class: "minirow" },
        h("span", null, entry ? entry.name : tr("Missing dialogue #{id}", { id })),
        h("button", { class: "mini danger", onclick() { node.includeIds.splice(index, 1); touch(); redrawInspector(); } }, "✕")));
    });
    if (others.length) {
      const picker = { id: 0 };
      includes.appendChild(h("div", { class: "minirow" },
        sel(picker, "id", [{ v: 0, l: tr("(pick a dialogue)") }].concat(others.map((entry: any) => ({ v: entry.id, l: entry.name })))),
        h("button", { class: "mini", onclick() {
          if (picker.id && !node.includeIds.includes(picker.id)) { node.includeIds.push(picker.id); touch(); redrawInspector(); }
        } }, tr("+ Include"))));
    }
    inspector.appendChild(h("div", { class: "fld" }, h("span", null, tr("Also offer topics from")), includes));

    inspector.appendChild(h("div", { class: "subhead" }, tr("Topic pool ({n})", { n: (dialogue.topics || []).length })));
    inspector.appendChild(h("div", { class: "dim" },
      tr("Every topic whose condition is met is offered in one list, highest priority first. Topics belong to the whole dialogue, so any hub in it (or any hub that includes it) can offer them.")));
    dialogue.topics = Array.isArray(dialogue.topics) ? dialogue.topics : [];
    const topics = h("div", { class: "dialogue-topics" });
    dialogue.topics.forEach((topic: any, index: number) => topics.appendChild(h("div", { class: "dialogue-topic-row" },
      cardHead(tr("Topic {n}", { n: index + 1 }), () => dialogue.topics.splice(index, 1)),
      wideField(tr("Topic"), tIn(topic, "text")),
      field("Goes to", sel(topic, "nextId", targetOpts(dialogue), redraw)),
      answerButton(topic),
      field("Priority", nIn(topic, "priority", -99, 99)),
      tick("Ask once", chk(topic, "once"), "Once the player picks it, it is gone for the rest of that save."),
      wideField(tr("Offer this topic"), conditionCell(topic, () => { redrawInspector(); redrawTree(); }, tr("always offered"))),
      wideField(tr("Localization key"), tIn(topic, "key")))));
    topics.appendChild(h("button", { onclick() {
      dialogue.topics.push({ id: RA.nextId(dialogue.topics), text: tr("New topic"), key: "", nextId: 0 });
      touch(); redraw();
    } }, tr("+ Add topic")));
    inspector.appendChild(topics);
  }

  function redraw() { redrawAssets(); redrawTree(); redrawInspector(); }
  liveRefresh = redraw;
  redraw();
  beginEdit(dialogueScope);
  modal({
    title: "Dialogue & Cutscenes",
    content: wrap,
    class: "roomy dialogue-modal",
    dismissable: false,
    onClose() { liveRefresh = null; endEdit(); },
    buttons: [{ label: "Close", primary: true }],
  });
}
