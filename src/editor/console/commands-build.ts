/* RPGAtlas — src/editor/console/commands-build.ts
   Console commands: build & export. Thin fronts over the exact same builders
   the File ▸ Export Standalone Game… dialog uses, so the two can never drift.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import {
  exportStandaloneHtmlFile, exportWebZip, exportWindowsGame, saveNow,
} from "../persistence";
import { registerConsoleCommand, done, fail, text } from "./registry";

const BUILD_HINT = [
  text("What do you want to build?"),
  text("  build web    itch.io-ready .zip — installable, replayable offline", "dim"),
  text("  build html   one self-contained .html file, runs anywhere", "dim"),
  text("  build exe    one Windows .exe that opens in its own window", "dim"),
];

registerConsoleCommand({
  name: "build",
  group: "Build",
  summary: "Show the available build targets",
  usage: "build",
  run: () => done(BUILD_HINT, { targets: ["web", "html", "exe"] }),
});

registerConsoleCommand({
  name: "build web",
  group: "Build",
  summary: "Export the game as a web zip (itch.io-ready, offline-capable PWA)",
  usage: "build web",
  async run() {
    saveNow();
    await exportWebZip();
    return done([
      text("✓ Web zip built and downloaded.", "ok"),
      text("Upload it straight to itch.io (HTML5 game) or any static host — players can install it as an app and replay offline.", "dim"),
    ], { target: "web", ok: true });
  },
});

registerConsoleCommand({
  name: "build html",
  group: "Build",
  summary: "Export the game as one standalone .html file",
  usage: "build html",
  async run() {
    saveNow();
    await exportStandaloneHtmlFile();
    return done([
      text("✓ Standalone HTML built.", "ok"),
      text("One file, no server needed — send it to anyone; it opens in their browser.", "dim"),
    ], { target: "html", ok: true });
  },
});

registerConsoleCommand({
  name: "build exe",
  group: "Build",
  summary: "Export the game as a Windows .exe with its own window",
  usage: "build exe",
  async run() {
    saveNow();
    let name: string | null;
    try {
      name = await exportWindowsGame();
    } catch (e: any) {
      return fail("EXE build failed: " + ((e && e.message) || e));
    }
    if (!name) return done([text("Cancelled. Nothing was built.", "dim")], { target: "exe", ok: false });
    return done([
      text("✓ Windows game built: " + name, "ok"),
      text("It isn't signed, so Windows may warn players the first time: More info, then Run anyway.", "dim"),
    ], { target: "exe", ok: true });
  },
});
