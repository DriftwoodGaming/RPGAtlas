/* RPGAtlas — tests-unit/browser-ui.test.ts
   Keys that would reload, print or leave the page. GPL-3.0-or-later. */
import { describe, expect, it } from "vitest";
import { isBrowserKey } from "../src/platform/browser-ui";

const key = (k: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) =>
  isBrowserKey({ key: k, ctrlKey: false, metaKey: false, altKey: false, ...mods });

describe("the browser's own keys", () => {
  it("are recognised", () => {
    for (const k of ["r", "R", "p", "f", "s", "F5"]) expect(key(k, { ctrlKey: true }), k).toBe(true);
    for (const k of ["F3", "F5", "F7"]) expect(key(k), k).toBe(true);
    expect(key("ArrowLeft", { altKey: true })).toBe(true);
  });
  it("leave typing and editing alone", () => {
    for (const k of ["c", "x", "v", "a", "z", "y"]) expect(key(k, { ctrlKey: true }), k).toBe(false);
    for (const k of ["r", "p", "ArrowLeft", "Enter", "F11"]) expect(key(k), k).toBe(false);
  });
});
