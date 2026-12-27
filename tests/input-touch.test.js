"use strict";

// Headless tests for the on-screen buttons' side of js/runtime/input.js:
// press()/release() behave like one more held device, a press goes to the menu
// or the map but never both, and losing focus lets go. Same vm harness as
// tests/input-focus.test.js.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const context = vm.createContext({ console, Assets: { T: {} }, window: {} });
for (const f of ["js/plugins.js", "js/data.js", "js/runtime/input.js"])
  vm.runInContext(fs.readFileSync(f, "utf8"), context, { filename: f });
const createInputSystem = vm.runInContext("createInputSystem", context);
const RA = vm.runInContext("RA", context);

function make() {
  const win = {};
  const st = { menu: false, nav: [] };
  const Input = createInputSystem({
    defaultBindings: JSON.parse(JSON.stringify(RA.defaultInput())),
    document: { hidden: false, addEventListener() {} },
    window: { addEventListener: (t, fn) => { win[t] = fn; } },
    navigator: {},
    isMenuOpen: () => st.menu,
    onMenuNav: (a, repeat) => st.nav.push(a + (repeat ? "*" : "")),
  });
  Input.attachDOM();
  return { Input, st, blur: () => win.blur() };
}

test("a held direction moves the player until released", () => {
  const { Input } = make();
  Input.press("left");
  Input.poll();
  assert.equal(Input.dir(false), 1);
  Input.press("up");
  assert.equal(Input.dir(true), 6);
  Input.release("left");
  Input.release("up");
  assert.equal(Input.dir(true), -1);
  assert.equal(Input.activeDevice(), "touch");
});

test("a press reaches the menu or the map, never both", () => {
  const { Input, st } = make();
  Input.press("ok");
  Input.poll();
  assert.equal(Input.consume("ok"), true);
  assert.deepEqual(st.nav, []);
  Input.release("ok");
  st.menu = true;
  Input.press("ok");
  Input.poll();
  assert.equal(Input.consume("ok"), false);
  assert.deepEqual(st.nav, ["ok"]);
});

test("holding scrolls a menu by direction but never repeats OK", () => {
  const { Input, st } = make();
  st.menu = true;
  Input.press("down");
  Input.press("ok");
  for (let i = 0; i < 30; i++) Input.poll();
  assert.deepEqual(st.nav, ["down", "ok", "down*", "down*", "down*"]);
});

test("losing focus lets go of everything", () => {
  const { Input, blur } = make();
  Input.press("right");
  blur();
  Input.poll();
  assert.equal(Input.pressed("right"), false);
});

test("tap: one press for the menu or the map, with nothing left held", () => {
  const { Input, st } = make();
  Input.tap("cancel");
  assert.equal(Input.pressed("cancel"), false);
  Input.poll();
  assert.equal(Input.consume("cancel"), true);
  st.menu = true;
  Input.tap("cancel");
  Input.poll();
  assert.equal(Input.consume("cancel"), false);
  assert.deepEqual(st.nav, ["cancel"]);
  // The mouse doesn't change which device the key pictures are for.
  assert.equal(Input.activeDevice(), "keyboard");
});

test("tap: Cancel gets out of a rebind and goes no further", () => {
  const { Input, st } = make();
  st.menu = true;
  let got = "waiting";
  Input.beginCapture("keyboard", (r) => { got = r; });
  Input.tap("ok");
  assert.equal(got, "waiting");
  Input.tap("cancel");
  assert.equal(got, null);
  assert.deepEqual(st.nav, []);
});
