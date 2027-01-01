/* RPGAtlas — src/editor/scoped-restore.ts
   Pure core of the unified undo's scoped snapshots (Phase 3 Stage F).
   A "scope" names a live container inside the project document (the whole
   project minus its maps for the Database dialog, one map object for Map
   Properties). cloneScoped captures its JSON state; restoreScoped writes a
   captured state back INTO the same live container in place, recursively, so
   every object/array reference other modules hold (S.proj, S.proj.items, a
   map's layers) survives an undo. No imports — unit-tested in isolation.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

export interface ScopeSpec {
  label: string;        // Edit-menu / tooltip descriptor ("Database edit")
  /** The LIVE container the scope covers (array or object). For a partial scope
   *  `data` is the snapshot at hand: nothing outside its keys is needed. */
  get(data?: any): any;
  skip?: string[];      // top-level keys left untouched (["maps"] for the project scope)
  partial?: boolean;    // get() is a flat list of values; undo puts back only those an edit changed
  /** A scope that keeps its own account of its edits: what the values changed since
   *  the last call said before, or null. Then nothing is copied or compared, which
   *  would be felt while typing in a big project. */
  changes?(): any;
  refresh?(): void;     // UI redraw after an undo/redo restores this scope
}

// JSON round-trip clone — same semantics as RA.clone (drops undefined, plain data only).
const clone = (v: any) => (v == null ? v : JSON.parse(JSON.stringify(v)));

/** Snapshot the scope's current data (skipped keys excluded). */
export function cloneScoped(scope: ScopeSpec, data?: any): any {
  const src = scope.get(data);
  if (!scope.skip || !scope.skip.length || Array.isArray(src)) return clone(src);
  const out: any = {};
  for (const k of Object.keys(src)) if (!scope.skip.includes(k)) out[k] = src[k];
  return clone(out);
}

/** Cheap structural equality for the commit-time "did anything change" check. */
export function sameScoped(a: any, b: any) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** What an undo entry has to remember of `before`. A partial scope keeps only the
 *  values that changed, so undoing it leaves later work elsewhere alone. */
export function changedPart(scope: ScopeSpec, before: any, now: any): any {
  if (!scope.partial) return before;
  return Object.fromEntries(Object.entries(before).filter(([k, v]) => now[k] !== v));
}

/** The scope's current state, as far as an undo entry covers it. */
export function cloneCovered(scope: ScopeSpec, data: any): any {
  if (!scope.partial) return cloneScoped(scope);
  return Object.fromEntries(Object.entries(cloneScoped(scope, data)).filter(([k]) => k in data));
}

/** Write a captured snapshot back into the scope's live container, in place. */
export function restoreScoped(scope: ScopeSpec, data: any) {
  restoreInto(scope.get(data), clone(data), scope.skip || []);
}

/** Recursive in-place restore: arrays are replaced wholesale; objects keep
    their identity — extra keys deleted, shared keys descended into, the rest
    assigned. `skip` applies to the top level only. */
export function restoreInto(target: any, data: any, skip: string[] = []) {
  if (Array.isArray(target)) {
    target.length = 0;
    target.push(...data);
    return;
  }
  for (const k of Object.keys(target)) {
    if (!skip.includes(k) && !(k in data)) delete target[k];
  }
  for (const k of Object.keys(data)) {
    if (skip.includes(k)) continue;
    const t = target[k], d = data[k];
    if (t && d && typeof t === "object" && typeof d === "object" &&
        Array.isArray(t) === Array.isArray(d)) {
      restoreInto(t, d);
    } else {
      target[k] = d;
    }
  }
}
