/* RPGAtlas — tests-unit/stock-project.ts
   A new project as js/data.js makes it, for tests that need the built-in database.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

let made = "";
let api: any = null;
/** RA and DataDefaults, run on their own with a stand-in for the pictures. */
export function dataScript(): { RA: any; DataDefaults: any } {
  if (api) return api;
  const box: any = { console, Assets: { T: new Proxy({}, { get: () => 1 }), charsetIndex: () => 0 } };
  box.window = box;
  runInContext(readFileSync("js/data.js", "utf8") + "\n;window.api = { RA, DataDefaults };", createContext(box));
  return (api = box.api);
}
/** A fresh copy each time, with this realm's arrays and objects. */
export function stockProject(): any {
  if (!made) made = JSON.stringify(dataScript().DataDefaults.newProject());
  return JSON.parse(made);
}
