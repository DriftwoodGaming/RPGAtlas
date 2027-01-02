"use strict";

// The message text codes (js/runtime/messages.js). createMessageSystem is a classic
// script exposed on `window`; we load it in a vm with stub deps and assert richText()
// expands the whole set of codes. The typewriter's DOM-driven pacing (which consumes the
// .msg-ctl markers asserted here) is proven in the player e2e where a real DOM exists.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const context = vm.createContext({ console, window: {} });
vm.runInContext(fs.readFileSync("js/runtime/messages.js", "utf8"), context, { filename: "js/runtime/messages.js" });
let codesOn = true; // the \c, \i and [b] switch of a game

const state = {
  vars: { 1: 42, 5: 7 },
  gold: 250,
  party: [{ name: "Mara", actorId: 1 }, { name: "Finn", actorId: 2 }],
};
const project = {
  items: [{ id: 3, name: "Fish & Chips", icon: 24 }], weapons: [{ id: 2, name: "Iron Sword", icon: 48 }], armors: [], skills: [{ id: 5, name: "Heal", icon: 0 }],
  system: { currency: "G" }, actors: [{ id: 1, name: "Mara" }, { id: 2, name: "Finn" }] };

const picture = (i, c) => `<span class="${c}" data-icon="${i}"></span>`;
const ms = context.window.createMessageSystem({
  Assets: { iconHtml: picture },
  RA: { iconNamed: (name) => (name === "Gold Coin" ? 91500 : undefined) },
  el: () => ({}),
  esc: (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  getPlugins: () => ({ textProcessors: [] }),
  colorOfCode: (code) => (code === "2" ? "#ffd86a" : code === "14" ? "#ffe08a" : "#ffffff"), drawsLooks: () => codesOn,
  getProject: () => project,
  getState: () => state,
  getUiLayer: () => ({}),
  pushUI() {},
  removeUI() {},
});
const rt = (s) => ms.richText(s);

// --- substitution codes ------------------------------------------------------
assert.equal(rt("HP \\v[1]"), "HP 42", "\\v[n] → variable value");
assert.equal(rt("\\n[1]"), "Mara", "\\n[n] → actor name");
assert.equal(rt("\\p[2]"), "Finn", "\\p[n] → nth party member's name");
assert.equal(rt("\\g"), "250 G", "\\g → gold + currency");

// --- gold badge (\$) ---------------------------------------------------------
assert.match(rt("Have \\$!"), /<span class="msg-gold">250 G<\/span>/, "\\$ → inline gold badge");

// --- relative size stack (\{ \}) --------------------------------------------
assert.match(rt("a\\{big\\}norm"), /<span style="font-size:24px">big<\/span>norm/, "\\{ opens a bigger size, \\} closes it");
assert.match(rt("\\}small"), /<span style="font-size:12px">small<\/span>/, "\\} alone shrinks the text");

// ...and that works in a game where colors, icons and tags are switched off.
codesOn = false;
assert.equal(rt("a\\{big\\}"), 'a<span style="font-size:24px">big</span>', "\\{ works with the codes off");
assert.equal(rt("\\c[2][b]x[/b]\\i[3]"), "\\c[2][b]x[/b]\\i[3]", "the others stay as they are typed");
codesOn = true;

// --- treasure: a picture and a name -------------------
assert.equal(rt("Found \\item[3] \u00d72!"), "Found " + picture(24, "msg-icon") + "Fish &amp; Chips \u00d72!", "\\item[n] \u2192 icon and name");
assert.equal(rt("\\weapon[2]\\skill[5]"), picture(48, "msg-icon") + "Iron Sword" + picture(0, "msg-icon") + "Heal", "icon 0 is an icon too");
assert.equal(rt("\\gold[50], and \\g"), picture(91500, "msg-icon") + "50 G, and 250 G", "\\gold[n] \u2192 a coin and an amount; \\g still means the party's gold");
assert.equal(rt("\\armor[9]!"), "!", "something deleted from the Database leaves no code behind");
assert.equal(rt("\\\\item[3]"), "\\item[3]", "an escaped backslash guards it");

// --- pacing / flow markers (typed by the typewriter) -------------------------
assert.match(rt("a\\.b"), /<span class="msg-ctl" data-wait="15"><\/span>/, "\\. → ¼s wait marker");
assert.match(rt("a\\|b"), /<span class="msg-ctl" data-wait="60"><\/span>/, "\\| → 1s wait marker");
assert.match(rt("a\\!b"), /<span class="msg-ctl" data-btn="1"><\/span>/, "\\! → wait-for-button marker");
assert.match(rt("a\\>b"), /<span class="msg-ctl" data-instant="1"><\/span>/, "\\> → instant-on marker");
assert.match(rt("a\\<b"), /<span class="msg-ctl" data-instant="0"><\/span>/, "\\< → instant-off marker");
assert.match(rt("a\\^"), /<span class="msg-ctl" data-nowait="1"><\/span>/, "\\^ → no-input-wait marker");

// --- MZ extras (\px \py \fs) -------------------------------------------------
assert.equal(rt("\\px[40]\\py[10]hi"), "hi", "\\px / \\py positioning is stripped");
// \fs sets the size for the rest of the message, so it opens a size span (no close).
assert.match(rt("\\fs[28]big"), /<span style="font-size:28px">big/, "\\fs[n] sets the font size");

// --- literal backslash (\\) --------------------------------------------------
assert.equal(rt("a\\\\b"), "a\\b", "\\\\ renders one literal backslash");
assert.equal(rt("\\\\v[1]"), "\\v[1]", "an escaped backslash guards the next code from expanding");

// --- colour + icons -------------------------------
assert.match(rt("\\c[2]hot\\c[0]"), /<span style="color:#ffd86a">hot<\/span>/, "\\c[n] colours");
assert.match(rt("\\c[14]x"), /<span style="color:#ffe08a">x<\/span>/, "extended palette index (MZ range) resolves");
assert.match(rt("\\i[12]"), /class="msg-icon" data-icon="12"/, "\\i[n] draws an icon");

// --- name box reuses richText (speaker names expand codes too) ---------------
assert.equal(rt("\\n[2]"), "Finn", "name-box text runs through the same code expansion");

// --- codes may overlap: each one ends only what it started --------------------
const span = (css, text) => '<span style="' + css + '">' + text + "</span>";
const GOLD = "color:#ffd86a", BOLD = "font-weight:700", ITALIC = "font-style:italic";
assert.equal(rt("the [b]\\c[2]Renamer[/b] slime\\c[0]."),
  "the " + span(GOLD + ";" + BOLD, "Renamer") + span(GOLD, " slime") + ".", "[/b] ends the bold and leaves the color on");
assert.equal(rt("\\c[2]a[b]b\\c[0]c[/b]d"), span(GOLD, "a") + span(GOLD + ";" + BOLD, "b") + span(BOLD, "c") + "d", "\\c[0] leaves the bold on");
assert.equal(rt("[b]a[i]b[/b]c[/i]"), span(BOLD, "a") + span(BOLD + ";" + ITALIC, "b") + span(ITALIC, "c"), "bold and italic cross");
assert.equal(rt("[color=red]a\\c[2]b[/color]c\\c[0]d"), span("color:red", "a") + span(GOLD, "b") + span(GOLD, "c") + "d", "[/color] and \\c do not end each other");
assert.equal(rt("\\C[2]hot\\C[0]"), span(GOLD, "hot"), "RPG Maker's capital \\C works");
assert.equal(rt("\\{[b]big\\} small[/b]"), '<span style="font-size:24px">' + span(BOLD, "big") + "</span>" + span(BOLD, " small"), "sizes and bold cross");
assert.equal(rt("[size=12]a\\{b\\}c[/size]"), span("font-size:12px", 'a<span style="font-size:24px">b</span>c'), "a later size counts");
assert.equal(rt("[b]Take \\item[3][/b]"), span(BOLD, "Take " + picture(24, "msg-icon") + "Fish &amp; Chips"), "pictures stay in one piece");
assert.equal(rt("[/b]a[b]b"), "a" + span(BOLD, "b"), "a code without its other half does no harm");

// --- underline and strikethrough; a key name is not a code -------------------
assert.equal(rt("[u]a[s]b[/u]c[/s]"), span("text-decoration:underline", "a") + span("text-decoration:underline line-through", "b") + span("text-decoration:line-through", "c"), "[u] and [s]");
assert.equal(rt("Press [S] to save"), "Press [S] to save", "[S] alone is the name of a key");
assert.equal(rt("\\[b] is bold"), "[b] is bold", "\\[ is a bracket");
assert.doesNotMatch(rt('[color=red;position:fixed]x[/color]'), /position:fixed;|style="[^"]*position/, "a color is only a color");

// --- \fs is closed again, and \{ steps from it --------------------------------
assert.equal(rt("\\fs[28]a\\{b\\}c"), '<span style="font-size:28px">a</span><span style="font-size:34px">b</span><span style="font-size:28px">c</span>', "\\{ is bigger than the size that was set");
state.vars[9] = 5;
assert.equal(rt("\\v[\\v[9]]"), "7", "a variable can say which variable");

// --- names are only names, and the newest one counts --------------------------
state.party[0].name = "\\c[2]<b>[b]&";
assert.equal(rt("\\n[1], \\p[1]"), "\\c[2]&lt;b&gt;[b]&amp;, \\c[2]&lt;b&gt;[b]&amp;", "codes in a player's name are not run");
state.party.shift();
state.heroNames = { 1: "Nia" };
assert.equal(rt("\\n[1] \\n[2]"), "Nia Finn", "a renamed hero keeps the name outside the party");

console.log("Message escape-code renderer tests passed.");
