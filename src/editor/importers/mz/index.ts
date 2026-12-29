/* RPGAtlas — src/editor/importers/mz/index.ts
   Project Compass M1·A: the importer-core public surface. `convertDatabase`
   turns parsed RM data into Atlas DB records + an `ImportReport`;
   `importMzDatabase` is the end-to-end intake → sniff → convert entry. Maps +
   tilesets (M1·B), the command translator (M1·C), and the wizard/report UI +
   boot (M1·D) build on this. Copyright (C) 2026 RPGAtlas contributors —
   GPL-3.0-or-later (see LICENSE). */

import type {
  Actor,
  Armor,
  Autotile,
  BattleAnimation,
  ClassDef,
  CommonEvent,
  Enemy,
  GameMap,
  Item,
  MapFolder,
  Skill,
  StateDef,
  SystemData,
  Tileset,
  Troop,
  Weapon,
} from "../../../shared/schema";
import { slotDefs, tidyGear } from "../../../shared/equip-slots";
import { ImportReport } from "./report";
import { readRawProject, type MzFileSource } from "./intake";
import { convertSystem } from "./convert-system";
import { applyTypeRules, convertActors, convertClasses, convertEnemies, convertStates } from "./convert-battlers";
import { convertArmors, convertItems, convertSkills, convertWeapons } from "./convert-items";
import { convertCommonEvents, convertTroops, type CommandTranslator } from "./convert-events";
import { convertAnimations, type AnimationFallback } from "./convert-animations";
import { makeTranslator } from "./translate-commands";
import { collectTilesetUsage, convertMaps } from "./convert-maps";
import { convertTilesets, type TerrainSource } from "./convert-tilesets";
import { convertRmPlugins, type ConvertedRmPlugin } from "./plugin-converter";
import { convertTraits } from "./traits";
import type { MzFormat, MzRawData, RmMap, RmTrait } from "./raw-types";

/** The converted Atlas database (M1·A slice). `system` is a `Partial` patch to
 *  overlay on `newProject().system` (A6); the rest are complete records. Maps +
 *  tilesets are added in M1·B; command bodies in M1·C. */
export interface MzDatabase {
  system: Partial<SystemData>;
  actors: Actor[];
  classes: ClassDef[];
  skills: Skill[];
  items: Item[];
  weapons: Weapon[];
  armors: Armor[];
  enemies: Enemy[];
  states: StateDef[];
  troops: Troop[];
  commonEvents: CommonEvent[];
  /** Converted battle animations (M4·B) — MV for real, MZ via the D4 fallback.
   *  Empty = keep the base project's defaults. */
  animations: BattleAnimation[];
}

export interface DatabaseConversion {
  format: MzFormat;
  db: MzDatabase;
  report: ImportReport;
  /** Index→key maps threaded to M1·B/M1·C (tile terrain tags, command operands). */
  elementKeyByIndex: string[];
  skillTypeKeyByIndex: string[];
  /** MZ Effekseer entries awaiting their visual fallback (resolved against the
   *  base project's animations in assembleProject — M4·B, D4). */
  animationFallbacks: AnimationFallback[];
}

/** Convert parsed RM data into Atlas DB records. `translate` fills command
 *  bodies; when omitted the real M1·C translator (`translate-commands.ts`, the
 *  spine) is built against `report` and used — pass a custom one only to
 *  override (tests). */
export function convertDatabase(
  raw: MzRawData,
  report: ImportReport = new ImportReport(),
  translate?: CommandTranslator,
): DatabaseConversion {
  const doTranslate = translate ?? makeTranslator(report);
  const sys = convertSystem(raw.system, report);
  const classes = convertClasses(raw.classes, report, sys.elementKeyByIndex, sys.skillTypeKeyByIndex);
  // Actors convert AFTER classes: a two-weapon class changes what slot 2 holds.
  const types = sys.system.types!;
  const actors = convertActors(raw.actors, classes, report, sys.elementKeyByIndex, sys.skillTypeKeyByIndex, types.equipTypes);
  const skills = convertSkills(raw.skills, report, sys.elementKeyByIndex, sys.skillTypeKeyByIndex);
  const items = convertItems(raw.items, report);
  const gearTraits = (owner: string, rows: RmTrait[] | undefined) =>
    convertTraits(rows, { elementKeyByIndex: sys.elementKeyByIndex, skillTypeKeyByIndex: sys.skillTypeKeyByIndex, report, area: "Equipment", owner });
  const weapons = convertWeapons(raw.weapons, gearTraits);
  const armors = convertArmors(raw.armors, gearTraits);
  applyTypeRules(classes, actors, raw, { weapons, armors, weaponTypes: types.weaponTypes, armorTypes: types.armorTypes });
  // RM lets a project start a hero with a cap in the shield slot; each piece goes where it belongs.
  for (const a of actors) tidyGear({ system: sys.system, weapons, armors }, a, slotDefs({ system: sys.system }, !!a.weapon2Id), () => true);
  const enemies = convertEnemies(raw.enemies, report, sys.elementKeyByIndex, sys.skillTypeKeyByIndex);
  const states = convertStates(raw.states, report, sys.elementKeyByIndex, sys.skillTypeKeyByIndex);
  const commonEvents = convertCommonEvents(raw.commonEvents, report, doTranslate);
  const troops = convertTroops(raw.troops, report, doTranslate);
  // M4·B: animations — MV sheets convert for real, MZ entries carry their
  // timings + a fallback marker (resolved in assembleProject, D4).
  const anims = convertAnimations(raw, report);

  return {
    format: raw.format,
    db: { system: sys.system, actors, classes, skills, items, weapons, armors, enemies, states, troops, commonEvents, animations: anims.animations },
    report,
    elementKeyByIndex: sys.elementKeyByIndex,
    skillTypeKeyByIndex: sys.skillTypeKeyByIndex,
    animationFallbacks: anims.fallbacks,
  };
}

export interface MzImportResult extends DatabaseConversion {
  /** The parsed raw data (assets/plugins/format) for M1·B+ to keep converting. */
  raw: MzRawData;
}

/** End-to-end: intake → sniff → parse → convert database. */
export async function importMzDatabase(
  source: MzFileSource,
  translate?: CommandTranslator,
): Promise<MzImportResult> {
  const report = new ImportReport();
  const raw = await readRawProject(source, report);
  const conv = convertDatabase(raw, report, translate);
  return { ...conv, raw };
}

/** The converted project (M1·B slice): the M1·A database plus maps, tilesets,
 *  autotile groups, synthesized map folders, and the `project.assets.tiles`
 *  id-map that couples this step's map layers to M1·D's real tile slicing. */
export interface MzProjectConversion extends DatabaseConversion {
  maps: GameMap[];
  autotiles: Autotile[];
  tilesets: Tileset[];
  mapFolders: MapFolder[];
  /** `project.assets.tiles` seed — stable `asset:tilesets/…` key → Atlas id. */
  assetTiles: Record<string, number>;
  /** Atlas terrain group id → the RM sheet block its picture comes from. */
  terrainSources: Record<number, TerrainSource>;
  /** RM add-ons converted into Atlas plugin shells (credits + settings kept,
   *  original code inert) — `assembleProject` appends them to the project. */
  convertedPlugins: ConvertedRmPlugin[];
}

/** Convert database + tilesets + maps in one pass over the parsed raw data.
 *  `translate` (M1·C) fills event/command bodies; absent = structural shells. */
export function convertProject(
  raw: MzRawData,
  report: ImportReport = new ImportReport(),
  translate?: CommandTranslator,
): MzProjectConversion {
  // One translator instance for DB command bodies AND map event pages, so all
  // command report lines aggregate through the same `report`.
  const doTranslate = translate ?? makeTranslator(report);
  const dbConv = convertDatabase(raw, report, doTranslate);
  const rawMaps = raw.maps || [];
  const usage = collectTilesetUsage(rawMaps);
  const ts = convertTilesets(raw.tilesets || [], usage, report);
  const rawById = new Map<number, RmMap>(rawMaps.map((m) => [m.id ?? 0, m]));
  const { maps, folders } = convertMaps(raw.mapInfos || [], rawById, ts, report, doTranslate);
  return {
    ...dbConv,
    report,
    maps,
    autotiles: ts.autotiles,
    tilesets: ts.tilesets,
    mapFolders: folders,
    assetTiles: ts.assetTiles,
    terrainSources: ts.terrainSources,
    // The plugin converter: every js/plugins.js add-on becomes an Atlas plugin
    // shell — credits + settings carried, original source inert reference.
    convertedPlugins: convertRmPlugins(raw.plugins, raw.pluginSources),
  };
}

export interface MzProjectResult extends MzProjectConversion {
  raw: MzRawData;
}

/** End-to-end: intake → sniff → parse → convert database + tilesets + maps. */
export async function importMzProject(
  source: MzFileSource,
  translate?: CommandTranslator,
): Promise<MzProjectResult> {
  const report = new ImportReport();
  const raw = await readRawProject(source, report);
  const conv = convertProject(raw, report, translate);
  return { ...conv, raw };
}

// Re-exports (the module's public API).
export { ImportReport } from "./report";
export type { ReportLine, ReportKind } from "./report";
export { sniffFormat } from "./sniff";
export type { SniffInput, SniffResult } from "./sniff";
export {
  decryptAsset,
  encryptAsset,
  parseEncryptionKey,
  isEncryptedAssetPath,
  restoredPath,
  ENC_HEADER,
} from "./decrypt";
export {
  objectSource,
  fileListSource,
  fsSource,
  readRawProject,
  parsePluginsJs,
} from "./intake";
export type { MzFileSource, FsReadFns } from "./intake";
export type { CommandTranslator } from "./convert-events";
export { translateCommands, makeTranslator } from "./translate-commands";
export { convertMapEvents } from "./convert-map-events";
export type { MzFormat, MzRawData } from "./raw-types";
export {
  decodeRmTileId,
  decodeFlags,
  isRmAutotile,
  autotileKind,
  familyOfKind,
  TID,
} from "./tile-ids";
export { convertAnimations, resolveAnimationFallbacks, animBucketOf } from "./convert-animations";
export type { AnimationFallback, AnimationsConversion } from "./convert-animations";
export { convertTilesets, IMPORT_TILE_BASE } from "./convert-tilesets";
export type { TilesetsConversion, TilesetUsage } from "./convert-tilesets";
export { collectTilesetUsage, convertMap, convertMapData, convertMaps, MAX_REGION } from "./convert-maps";
export { assembleProject } from "./assemble";
// M1·D — the DOM-free wizard core + the zip intake helper.
export { runRmImport, buildImportReportDoc } from "./import-run";
export type { RmImportOutcome, ImportProgress, ImportProgressFn } from "./import-run";
export { readZip } from "./zip-read";
// M6·A — pure report-format helpers (text export + re-import delta).
export { reportDocToText, countOf, SUMMARY_LABELS, reimportDelta, PLUGIN_VERDICT_WORD } from "./report-format";
export type { ReimportDelta } from "./report-format";
// M5·A — the plugin manifest guidance table.
export { guidePlugin, buildPluginReport, normalizePluginName, GUIDANCE } from "./plugin-guidance";
export type { PluginVerdict, PluginGuide } from "./plugin-guidance";
// The RM → Atlas plugin converter (credits + settings kept, code inert).
export {
  convertRmPlugin,
  convertRmPlugins,
  parseRmPluginMeta,
  analyzeRmPluginSource,
  MAX_EMBED_SOURCE,
} from "./plugin-converter";
export type { ConvertedRmPlugin, RmPluginMeta, RmPluginParamMeta, RmPluginCommandMeta } from "./plugin-converter";
