/* RPGAtlas — tests-unit/export-exe.test.ts
   The message the editor sends to the desktop side to make a Windows game. Rust
   reads it in src-tauri/src/game_export.rs (parse_package), which has the
   matching tests; this pins the layout both sides rely on. GPL-3.0-or-later. */

import { describe, expect, it } from "vitest";
import { packGame } from "../src/editor/export-exe";

describe("packGame", () => {
  const bytes = packGame({
    path: "C:/Games/ドラゴン.exe", title: "ドラゴン", width: 816, height: 624,
    icons: [{ size: 16, png: new Uint8Array([1, 2]) }, { size: 256, png: new Uint8Array([3, 4, 5]) }],
    windowIcon: new Uint8Array([9, 9, 9, 9]),
    html: "<p>é</p>",
  });
  const length = new DataView(bytes.buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)));

  it("starts with the length of a JSON header in UTF-8", () => {
    expect(header).toEqual({
      path: "C:/Games/ドラゴン.exe", title: "ドラゴン", width: 816, height: 624,
      icons: [{ size: 16, bytes: 2 }, { size: 256, bytes: 3 }], windowIconBytes: 4,
    });
  });

  it("then carries the icons, the window icon and the page, back to back", () => {
    const rest = bytes.subarray(4 + length);
    expect([...rest.subarray(0, 9)]).toEqual([1, 2, 3, 4, 5, 9, 9, 9, 9]);
    expect(new TextDecoder().decode(rest.subarray(9))).toBe("<p>é</p>");
  });
});
