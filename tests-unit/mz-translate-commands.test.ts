/* RPGAtlas — tests-unit/mz-translate-commands.test.ts
   Project Compass M1·C: the command-translation table (the spine). The SPEC
   table below is BOTH the test corpus and the human-readable spec — one row per
   RPG Maker event-command code (matrix §8, 101–657) asserting the code either
   translates to the right Atlas command or becomes an `mzTodo` placeholder /
   intentional skip. Adds focused tests for nested structure (branches / loops /
   choices / battle-result branches), move routes (§9), escape-code passthrough
   (§13), event-page conversion, and the full fixture round-trip through
   `convertProject` + a bootable-project assemble check.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import {
  assembleProject,
  convertMapEvents,
  fsSource,
  importMzProject,
  makeTranslator,
  translateCommands,
  type FsReadFns,
  type MzProjectResult,
} from "../src/editor/importers/mz";
import { ImportReport } from "../src/editor/importers/mz/report";
import type { RmCommand, RmEvent } from "../src/editor/importers/mz/raw-types";
import { isProjectLike, validateProject, type AnyCommand, type Project } from "../src/shared/schema";

// --- helpers ----------------------------------------------------------------
const c = (code: number, parameters: unknown[] = [], indent = 0): RmCommand => ({ code, indent, parameters });
function tr(list: RmCommand[]): { cmds: AnyCommand[]; report: ImportReport } {
  const report = new ImportReport();
  return { cmds: translateCommands(list, report), report };
}
const t0 = (list: RmCommand[]): AnyCommand => tr(list).cmds[0];

// ============================================================================
// The SPEC table — one row per §8 code. `expect` is one of:
//   { first: "<atlas t>" }  → cmds[0].t is that Atlas command
//   { todo: <code> }        → cmds[0] is an mzTodo preserving that raw code
//   { drop: true }          → nothing emitted (intentional skip / comment)
// ============================================================================
type Expect = { first: string } | { todo: number } | { drop: true };
interface Row { code: number; name: string; list: RmCommand[]; expect: Expect; }

const SPEC: Row[] = [
  // §8.1 messages & text
  { code: 101, name: "Show Text", list: [c(101, ["", 0, 0, 2, "Bo"]), c(401, ["Hi"])], expect: { first: "text" } },
  { code: 102, name: "Show Choices", list: [c(102, [["A", "B"], 1]), c(404)], expect: { first: "choices" } },
  { code: 103, name: "Input Number", list: [c(103, [1, 2])], expect: { first: "inputNumber" } },
  { code: 104, name: "Select Item", list: [c(104, [1, 2])], expect: { first: "selectItem" } },
  { code: 105, name: "Scrolling Text", list: [c(105, [2, false]), c(405, ["scroll"])], expect: { first: "scrollText" } },
  { code: 108, name: "Comment", list: [c(108, ["note"]), c(408, ["more"])], expect: { first: "note" } },
  // §8.2 flow control
  { code: 111, name: "Conditional Branch", list: [c(111, [0, 1, 0])], expect: { first: "if" } },
  { code: 112, name: "Loop", list: [c(112), c(413)], expect: { first: "loop" } },
  { code: 113, name: "Break Loop", list: [c(113)], expect: { first: "breakLoop" } },
  { code: 115, name: "Exit Event", list: [c(115)], expect: { first: "exitEvent" } },
  { code: 117, name: "Common Event", list: [c(117, [1])], expect: { first: "commonEvent" } },
  { code: 118, name: "Label", list: [c(118, ["x"])], expect: { first: "label" } },
  { code: 119, name: "Jump to Label", list: [c(119, ["x"])], expect: { first: "jump" } },
  // §8.3 party / progression
  { code: 121, name: "Control Switches", list: [c(121, [3, 3, 0])], expect: { first: "switch" } },
  { code: 122, name: "Control Variables", list: [c(122, [1, 1, 0, 0, 5])], expect: { first: "var" } },
  { code: 123, name: "Control Self Switch", list: [c(123, ["A", 0])], expect: { first: "selfsw" } },
  { code: 124, name: "Control Timer", list: [c(124, [0, 30])], expect: { first: "timer" } },
  { code: 125, name: "Change Gold", list: [c(125, [0, 0, 100])], expect: { first: "gold" } },
  { code: 126, name: "Change Items", list: [c(126, [1, 0, 0, 2])], expect: { first: "item" } },
  { code: 127, name: "Change Weapons", list: [c(127, [1, 0, 0, 1])], expect: { first: "item" } },
  { code: 128, name: "Change Armors", list: [c(128, [1, 0, 0, 1])], expect: { first: "item" } },
  { code: 129, name: "Change Party Member", list: [c(129, [1, 0, 0])], expect: { first: "party" } },
  // §8.4 system settings → all M2·C / M4·B / report placeholders
  { code: 132, name: "Change Battle BGM", list: [c(132, [{ name: "B" }])], expect: { first: "battleMusic" } },
  { code: 133, name: "Change Victory ME", list: [c(133, [{ name: "V" }])], expect: { first: "jingle" } }, // M4·B
  { code: 134, name: "Change Save Access", list: [c(134, [0])], expect: { first: "access" } },
  { code: 135, name: "Change Menu Access", list: [c(135, [0])], expect: { first: "access" } },
  { code: 136, name: "Change Encounter", list: [c(136, [0])], expect: { first: "access" } },
  { code: 137, name: "Change Formation Access", list: [c(137, [0])], expect: { first: "access" } },
  { code: 138, name: "Change Window Color", list: [c(138, [[0, 0, 0]])], expect: { first: "windowTone" } },
  { code: 139, name: "Change Defeat ME", list: [c(139, [{ name: "D" }])], expect: { first: "jingle" } }, // M4·B
  { code: 140, name: "Change Vehicle BGM", list: [c(140, [0, { name: "V" }])], expect: { todo: 140 } },
  // §8.5 movement & map
  { code: 201, name: "Transfer Player", list: [c(201, [0, 2, 4, 4, 2, 0])], expect: { first: "transfer" } },
  { code: 202, name: "Set Vehicle Location", list: [c(202, [0, 0, 1, 1])], expect: { first: "setVehiclePos" } }, // M4·A
  { code: 203, name: "Set Event Location", list: [c(203, [1, 0, 2, 2])], expect: { first: "eventPlace" } },
  { code: 204, name: "Scroll Map", list: [c(204, [2, 3, 4])], expect: { first: "scrollMap" } },
  { code: 205, name: "Set Movement Route", list: [c(205, [-1, { list: [c(1), c(0)], wait: true }])], expect: { first: "move" } },
  { code: 206, name: "Get on/off Vehicle", list: [c(206)], expect: { first: "vehicle" } }, // M4·A
  { code: 211, name: "Change Transparency", list: [c(211, [0])], expect: { first: "transparency" } },
  { code: 212, name: "Show Animation", list: [c(212, [-1, 3, true])], expect: { first: "playAnim" } },
  { code: 213, name: "Show Balloon Icon", list: [c(213, [-1, 1, false])], expect: { first: "balloon" } },
  { code: 214, name: "Erase Event", list: [c(214)], expect: { first: "erase" } },
  { code: 216, name: "Change Followers", list: [c(216, [0])], expect: { first: "followers" } },
  { code: 217, name: "Gather Followers", list: [c(217)], expect: { drop: true } },
  { code: 281, name: "Change Map Name Display", list: [c(281, [0])], expect: { drop: true } },
  { code: 282, name: "Change Tileset", list: [c(282, [2])], expect: { drop: true } }, // M4·A locked skip
  { code: 283, name: "Change Battle Back", list: [c(283, ["b1", "b2"])], expect: { first: "battleback" } }, // M4·A
  { code: 284, name: "Change Parallax", list: [c(284, ["p"])], expect: { first: "parallax" } }, // M4·A
  { code: 285, name: "Get Location Info", list: [c(285, [1, 5, 0, 0, 0])], expect: { first: "getLocationInfo" } },
  // §8.6 screen effects
  { code: 221, name: "Fadeout Screen", list: [c(221)], expect: { first: "fadeOut" } },
  { code: 222, name: "Fadein Screen", list: [c(222)], expect: { first: "fadeIn" } },
  { code: 223, name: "Tint Screen", list: [c(223, [[0, 0, 0, 0], 60, false])], expect: { first: "tint" } },
  { code: 224, name: "Flash Screen", list: [c(224, [[255, 255, 255, 170], 15, false])], expect: { first: "flash" } },
  { code: 225, name: "Shake Screen", list: [c(225, [5, 5, 30, true])], expect: { first: "shake" } },
  { code: 236, name: "Set Weather", list: [c(236, ["rain", 5, 60, false])], expect: { first: "weather" } },
  // §8.7 timing
  { code: 230, name: "Wait", list: [c(230, [60])], expect: { first: "wait" } },
  // §8.8 pictures
  { code: 231, name: "Show Picture", list: [c(231, [1, "P", 0, 0, 0, 0, 100, 100, 255, 0])], expect: { first: "showPic" } },
  { code: 232, name: "Move Picture", list: [c(232, [1, 0, 0, 0, 0, 100, 100, 255, 0, 30, 0])], expect: { first: "movePic" } },
  { code: 233, name: "Rotate Picture", list: [c(233, [1, 5])], expect: { first: "rotatePic" } },
  { code: 234, name: "Tint Picture", list: [c(234, [1, [0, 0, 0, 0], 60, false])], expect: { first: "tintPic" } },
  { code: 235, name: "Erase Picture", list: [c(235, [1])], expect: { first: "erasePic" } },
  // §8.9 audio & video
  { code: 241, name: "Play BGM", list: [c(241, [{ name: "Town" }])], expect: { first: "music" } },
  { code: 242, name: "Fadeout BGM", list: [c(242, [2])], expect: { first: "music" } },
  { code: 243, name: "Save BGM", list: [c(243)], expect: { first: "saveBgm" } }, // M4·B
  { code: 244, name: "Resume BGM", list: [c(244)], expect: { first: "resumeBgm" } }, // M4·B
  { code: 245, name: "Play BGS", list: [c(245, [{ name: "S" }])], expect: { first: "bgs" } }, // M4·B
  { code: 246, name: "Fadeout BGS", list: [c(246, [2])], expect: { first: "bgs" } }, // M4·B
  { code: 249, name: "Play ME", list: [c(249, [{ name: "M" }])], expect: { first: "me" } }, // M4·B
  { code: 250, name: "Play SE", list: [c(250, [{ name: "Cursor" }])], expect: { first: "se" } },
  { code: 251, name: "Stop SE", list: [c(251)], expect: { first: "stopSe" } }, // M4·B
  { code: 261, name: "Play Movie", list: [c(261, ["m"])], expect: { drop: true } },
  // §8.10 scene control
  { code: 301, name: "Battle Processing", list: [c(301, [0, 1, true, true])], expect: { first: "battle" } },
  { code: 302, name: "Shop Processing", list: [c(302, [0, 1, 0, 0])], expect: { first: "shop" } },
  { code: 303, name: "Name Input", list: [c(303, [1, 8])], expect: { first: "nameInput" } },
  { code: 351, name: "Open Menu Screen", list: [c(351)], expect: { first: "openMenu" } },
  { code: 352, name: "Open Save Screen", list: [c(352)], expect: { first: "save" } },
  { code: 353, name: "Game Over", list: [c(353)], expect: { first: "gameover" } },
  { code: 354, name: "Return to Title", list: [c(354)], expect: { first: "totitle" } },
  // §8.11 actor/party data
  { code: 311, name: "Change HP (party+const)", list: [c(311, [0, 0, 0, 0, 50, false])], expect: { first: "changeHp" } },
  { code: 312, name: "Change MP (party+const)", list: [c(312, [0, 0, 0, 0, 20])], expect: { first: "changeMp" } },
  { code: 313, name: "Change State", list: [c(313, [0, 0, 0, 1])], expect: { first: "changeState" } },
  { code: 314, name: "Recover All", list: [c(314, [0, 0])], expect: { first: "heal" } },
  { code: 315, name: "Change EXP", list: [c(315, [0, 1, 0, 0, 100])], expect: { first: "changeExp" } },
  { code: 316, name: "Change Level", list: [c(316, [0, 1, 0, 0, 1])], expect: { first: "changeLevel" } },
  { code: 317, name: "Change Parameters", list: [c(317, [0, 1, 0, 0, 0, 10])], expect: { first: "changeParam" } },
  { code: 318, name: "Change Skills", list: [c(318, [0, 1, 0, 1])], expect: { first: "changeSkill" } },
  { code: 319, name: "Change Equipment", list: [c(319, [1, 0, 1])], expect: { first: "changeEquip" } },
  { code: 320, name: "Change Name", list: [c(320, [1, "X"])], expect: { first: "changeName" } },
  { code: 321, name: "Change Class", list: [c(321, [1, 2, false])], expect: { first: "changeClass" } },
  { code: 322, name: "Change Actor Images", list: [c(322, [1, "F", 0, "C", 0])], expect: { first: "changeActorImage" } },
  { code: 323, name: "Change Vehicle Image", list: [c(323, [0, "V", 0])], expect: { first: "vehicleImage" } }, // M4·A
  { code: 324, name: "Change Nickname", list: [c(324, [1, "N"])], expect: { first: "changeNickname" } },
  { code: 325, name: "Change Profile", list: [c(325, [1, "P"])], expect: { first: "changeProfile" } },
  { code: 326, name: "Change TP", list: [c(326, [0, 1, 0, 0, 10])], expect: { first: "changeTp" } },
  // §8.12 enemy/battle in-troop — all real since M3·C
  { code: 331, name: "Change Enemy HP", list: [c(331, [0, 0, 0, 20])], expect: { first: "changeEnemyHp" } },
  { code: 332, name: "Change Enemy MP", list: [c(332, [0, 0, 0, 20])], expect: { first: "changeEnemyMp" } },
  { code: 333, name: "Change Enemy State", list: [c(333, [0, 0, 1])], expect: { first: "changeEnemyState" } },
  { code: 334, name: "Enemy Recover All", list: [c(334, [0])], expect: { first: "enemyRecoverAll" } },
  { code: 335, name: "Enemy Appear", list: [c(335, [0])], expect: { first: "enemyAppear" } },
  { code: 336, name: "Enemy Transform", list: [c(336, [0, 2])], expect: { first: "enemyTransform" } },
  { code: 337, name: "Show Battle Animation", list: [c(337, [0, 2, false])], expect: { first: "playAnim" } },
  { code: 339, name: "Force Action", list: [c(339, [0, 0, 1, 0])], expect: { first: "forceAction" } },
  { code: 340, name: "Abort Battle", list: [c(340)], expect: { first: "abortBattle" } },
  { code: 342, name: "Change Enemy TP", list: [c(342, [0, 0, 0, 10])], expect: { first: "changeEnemyTp" } },
  // §8.13 script / plugin
  // §8.13: a read-only $game* script converts to a runnable mzScript (M5·B);
  // writes/other data stay mzTodo (the dedicated M5·B tests below cover both).
  { code: 355, name: "Script", list: [c(355, ["$gameSwitches.value(1)"])], expect: { first: "mzScript" } },
  { code: 356, name: "Plugin Command (MV)", list: [c(356, ["Foo bar"])], expect: { todo: 356 } },
  { code: 357, name: "Plugin Command (MZ)", list: [c(357, ["Foo", "bar", "bar", {}])], expect: { todo: 357 } },
];

describe("SPEC: one row per MZ event-command code (matrix §8)", () => {
  it.each(SPEC)("code $code — $name", (row) => {
    const { cmds } = tr(row.list);
    if ("drop" in row.expect) {
      expect(cmds).toHaveLength(0);
    } else if ("todo" in row.expect) {
      expect(cmds[0]).toBeDefined();
      expect((cmds[0] as any).t).toBe("mzTodo");
      expect((cmds[0] as any).code).toBe(row.expect.todo);
      expect((cmds[0] as any).label).toMatch(/coming in a later update|Atlas keeps going/);
    } else {
      expect((cmds[0] as any).t).toBe(row.expect.first);
    }
  });

  it("every SPEC code is unique (no accidental dupes)", () => {
    const codes = SPEC.map((r) => r.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

// ============================================================================
// Real-translation field fidelity (the `=` rows carry data, not just a type).
// ============================================================================
describe("real translations carry their fields (matrix §8)", () => {
  it("101 Show Text folds 401 lines + MZ speaker name", () => {
    const cmd = t0([c(101, ["Face", 0, 0, 2, "Mara"]), c(401, ["Line one"]), c(401, ["Line two"])]) as any;
    expect(cmd.t).toBe("text");
    expect(cmd.name).toBe("Mara");
    expect(cmd.text).toBe("Line one\nLine two");
  });
  it("101 without a 5th param (MV) has no speaker name", () => {
    const cmd = t0([c(101, ["Face", 0, 0, 2]), c(401, ["Hi"])]) as any;
    expect(cmd.name).toBeUndefined();
  });
  it("102 Show Choices builds per-option branches (402/404)", () => {
    const cmd = t0([
      c(102, [["Yes", "No"], 1]),
      c(402, [0, "Yes"]), c(121, [5, 5, 0], 1), c(0, [], 1),
      c(402, [1, "No"]), c(0, [], 1),
      c(404),
    ]) as any;
    expect(cmd.options).toEqual(["Yes", "No"]);
    expect(cmd.branches[0][0].t).toBe("switch");
    expect(cmd.branches[0][0].id).toBe(5);
    expect(cmd.branches[1]).toEqual([]);
  });
  it("111 Conditional Branch maps common condition types", () => {
    expect((t0([c(111, [0, 2, 0])]) as any).cond).toEqual({ kind: "switch", id: 2, val: true });
    expect((t0([c(111, [0, 2, 1])]) as any).cond.val).toBe(false); // OFF
    expect((t0([c(111, [1, 3, 0, 10, 1])]) as any).cond).toEqual({ kind: "var", id: 3, cmp: ">=", val: 10 });
    expect((t0([c(111, [8, 4])]) as any).cond).toEqual({ kind: "item", itemKind: "item", id: 4 });
    expect((t0([c(111, [7, 500, 0])]) as any).cond).toEqual({ kind: "gold", cmp: ">=", val: 500 });
  });
  it("125 Change Gold translates both operand types", () => {
    expect(t0([c(125, [0, 0, 100])])).toEqual({ t: "gold", op: "add", val: 100 });
    // Operand type 1 = amount read from a variable at run time → real
    // valVarId translation (no longer an mzTodo).
    expect(t0([c(125, [0, 1, 7])])).toEqual({ t: "gold", op: "add", val: 0, valVarId: 7 });
    expect(t0([c(125, [1, 1, 7])])).toEqual({ t: "gold", op: "sub", val: 0, valVarId: 7 });
    const { report } = tr([c(125, [0, 1, 7])]);
    expect(report.lines.some((l) => l.kind === "todo")).toBe(false);
  });
  it("126/127/128 Change Items/Weapons/Armors translate variable operands", () => {
    // Operand type (p[2]) 1 = count read from a variable at run time → real
    // valVarId translation (no longer an mzTodo).
    expect(t0([c(126, [4, 0, 1, 7])])).toEqual({ t: "item", kind: "item", id: 4, op: "add", val: 0, valVarId: 7 });
    expect(t0([c(127, [2, 0, 1, 7, false])])).toEqual({ t: "item", kind: "weapon", id: 2, op: "add", val: 0, valVarId: 7 });
    expect(t0([c(128, [3, 1, 1, 9, true])])).toEqual({ t: "item", kind: "armor", id: 3, op: "sub", val: 0, valVarId: 9 });
    const { report } = tr([c(126, [4, 0, 1, 7])]);
    expect(report.lines.some((l) => l.kind === "todo")).toBe(false);
  });
  it("111 with then + else + 411/412 nests both blocks", () => {
    const cmd = t0([
      c(111, [0, 1, 0]),
      c(125, [0, 0, 10], 1),
      c(411),
      c(125, [1, 0, 5], 1),
      c(412),
    ]) as any;
    expect(cmd.then[0]).toMatchObject({ t: "gold", op: "add" });
    expect(cmd.else[0]).toMatchObject({ t: "gold", op: "sub" });
  });
  it("111 with an unmappable condition becomes mzTodo + drops bodies", () => {
    const { cmds, report } = tr([c(111, [12, "some.script()"]), c(125, [0, 0, 9], 1), c(412)]);
    expect((cmds[0] as any).t).toBe("mzTodo");
    expect((cmds[0] as any).code).toBe(111);
    expect(cmds).toHaveLength(1); // then-body dropped
    expect(report.lines.some((l) => l.kind === "todo")).toBe(true);
  });
  it("112 Loop captures its body + Break Loop", () => {
    const cmd = t0([c(112), c(113, [], 1), c(413)]) as any;
    expect(cmd.t).toBe("loop");
    expect(cmd.body[0].t).toBe("breakLoop");
  });
  it("121 Control Switches expands a range", () => {
    const cmds = tr([c(121, [2, 4, 0])]).cmds as any[];
    expect(cmds.map((x) => x.id)).toEqual([2, 3, 4]);
    expect(cmds.every((x) => x.t === "switch" && x.val === true)).toBe(true);
  });
  it("122 Control Variables: numbers, other variables, random and game data, else mzTodo", () => {
    expect(t0([c(122, [1, 1, 0, 0, 7])])).toMatchObject({ t: "var", op: "set", val: 7 });
    expect(t0([c(122, [1, 1, 1, 0, 3])])).toMatchObject({ t: "var", op: "add", val: 3 });
    expect(t0([c(122, [1, 1, 0, 2, 1, 6])])).toMatchObject({ t: "var", op: "rnd", val: 1, val2: 6 });
    expect(t0([c(122, [1, 1, 3, 0, 4])])).toEqual({ t: "var", id: 1, op: "mul", val: 4 });
    expect(t0([c(122, [1, 1, 5, 1, 9])])).toEqual({ t: "var", id: 1, op: "mod", val: 0, valVarId: 9 });
    const data = (type: number, a: number, b: number) => t0([c(122, [1, 1, 0, 3, type, a, b])]);
    expect(data(1, 7, 0)).toEqual({ t: "getData", varId: 1, what: "item", kind: "weapon", id: 7 });
    expect(data(3, 2, 0)).toEqual({ t: "getData", varId: 1, what: "hero", actorId: 2, stat: "level" });
    expect(data(3, 2, 6)).toEqual({ t: "getData", varId: 1, what: "hero", actorId: 2, stat: "atk" });
    expect(data(5, -1, 1)).toEqual({ t: "getData", varId: 1, what: "playerY" });
    expect(data(5, 4, 0)).toEqual({ t: "getData", varId: 1, what: "eventX", eventId: 4 });
    expect(data(7, 2, 0)).toEqual({ t: "getData", varId: 1, what: "gold" });
    expect((data(5, 4, 3) as any).t).toBe("mzTodo"); // a place on the screen
    expect((t0([c(122, [1, 1, 1, 3, 7, 2, 0])]) as any).t).toBe("mzTodo"); // added to what is there
    expect((t0([c(122, [1, 1, 0, 4, "Math.PI"])]) as any).t).toBe("mzTodo"); // a script
  });
  it("201 Transfer maps coords + RM facing → Atlas Dir", () => {
    expect(t0([c(201, [0, 2, 5, 6, 4, 0])])).toEqual({ t: "transfer", mapId: 2, x: 5, y: 6, dir: 1 });
    expect((t0([c(201, [1, 0, 0, 0, 0, 0])]) as any).t).toBe("mzTodo"); // variable destination
  });
  it("224 Flash maps color/opacity/duration", () => {
    expect(t0([c(224, [[255, 0, 0, 128], 20, true])])).toMatchObject({ t: "flash", color: "#ff0000", duration: 20, wait: true });
  });
  it("225 Shake + 230 Wait + 236 Weather + 250 SE carry values", () => {
    expect(t0([c(225, [7, 8, 40, false])])).toMatchObject({ t: "shake", power: 7, speed: 8, duration: 40, wait: false });
    expect(t0([c(230, [45])])).toEqual({ t: "wait", frames: 45 });
    expect(t0([c(236, ["snow", 3, 30, false])])).toEqual({ t: "weather", kind: "snow", power: 3 });
    expect(t0([c(250, [{ name: "Coin" }])])).toEqual({ t: "se", name: "asset:audio/Coin" });
  });
  it("241/242 BGM → asset key / stop-with-fade", () => {
    expect(t0([c(241, [{ name: "Field" }])])).toEqual({ t: "music", theme: "asset:audio/Field" });
    expect(t0([c(242, [3])])).toEqual({ t: "music", theme: "none", fadeMs: 3000 });
  });
  it("301 Battle Processing carries troop + escape/lose", () => {
    expect(t0([c(301, [0, 4, false, true])])).toEqual({ t: "battle", troopId: 4, escape: false, lose: true });
  });
  it("301 + 601/602/603 battle-result branches fold onto the command (M3·C)", () => {
    const { cmds } = tr([
      c(301, [0, 1, true, true]),
      c(601), c(101, ["", 0, 0, 2, ""], 1), c(401, ["win"], 1), c(0, [], 1),
      c(602), c(0, [], 1),
      c(603), c(353, [], 1), c(0, [], 1),
      c(604),
    ]);
    expect(cmds).toHaveLength(1);
    const b = cmds[0] as any;
    expect(b.t).toBe("battle");
    expect(b.onWin.map((x: any) => x.t)).toEqual(["text"]);
    expect(b.onEscape).toEqual([]);
    expect(b.onLose.map((x: any) => x.t)).toEqual(["gameover"]);
  });
  it("331–340 in-troop enemy commands carry their fields (M3·C)", () => {
    expect(t0([c(331, [0, 1, 0, 20, true])])).toEqual({ t: "changeEnemyHp", enemyIndex: 0, op: "sub", value: 20, allowKo: true });
    expect(t0([c(331, [-1, 0, 0, 20])])).toMatchObject({ enemyIndex: -1, op: "add", allowKo: false });
    expect((t0([c(331, [0, 0, 1, 5])]) as any).t).toBe("mzTodo"); // variable operand
    expect(t0([c(332, [1, 0, 0, 15])])).toEqual({ t: "changeEnemyMp", enemyIndex: 1, op: "add", value: 15 });
    expect(t0([c(333, [0, 1, 2])])).toEqual({ t: "changeEnemyState", enemyIndex: 0, op: "remove", stateId: 2 });
    expect(t0([c(334, [-1])])).toEqual({ t: "enemyRecoverAll", enemyIndex: -1 });
    expect(t0([c(335, [2])])).toEqual({ t: "enemyAppear", enemyIndex: 2 });
    expect(t0([c(336, [0, 2])])).toEqual({ t: "enemyTransform", enemyIndex: 0, enemyId: 2 });
    expect(t0([c(337, [0, 2, false])])).toEqual({ t: "playAnim", animationId: 2, target: "enemy", enemyIndex: 0, wait: true });
    expect(t0([c(337, [0, 2, true])])).toMatchObject({ enemyIndex: -1 }); // MZ targetAll
    expect(t0([c(339, [1, 2, 3, -1])])).toEqual({ t: "forceAction", side: "actor", index: 2, skillId: 3, target: -1 });
    expect(t0([c(339, [0, 1, 0, 0])])).toMatchObject({ side: "enemy", index: 1, skillId: 0 });
    expect(t0([c(340)])).toEqual({ t: "abortBattle" });
  });
  it("302 Shop gathers 302 + 605 goods", () => {
    const cmd = t0([c(302, [0, 1, 0, 0]), c(605, [1, 2, 0, 0]), c(605, [2, 3, 0, 0])]) as any;
    expect(cmd.t).toBe("shop");
    expect(cmd.goods).toEqual([{ kind: "item", id: 1 }, { kind: "weapon", id: 2 }, { kind: "armor", id: 3 }]);
  });
  it("311/312/314 change one hero or everybody, by a number or a variable", () => {
    expect(t0([c(311, [0, 0, 0, 0, 50, false])])).toEqual({ t: "changeHp", actorId: 0, op: "add", value: 50, allowKo: false });
    expect(t0([c(311, [0, 3, 1, 1, 8, true])])).toEqual({ t: "changeHp", actorId: 3, op: "sub", value: 0, valVarId: 8, allowKo: true });
    expect(t0([c(312, [0, 0, 0, 0, 20])])).toEqual({ t: "changeMp", actorId: 0, op: "add", value: 20 });
    expect((t0([c(311, [1, 3, 0, 0, 50, false])]) as any).t).toBe("mzTodo"); // the hero a variable names
    expect(t0([c(314, [0, 0])])).toEqual({ t: "heal", full: true });
    expect(t0([c(314, [0, 2])])).toEqual({ t: "heal", full: true, actorId: 2 });
  });
  it("203 Set Event Location: a place, a place from variables, or a swap", () => {
    expect(t0([c(203, [1, 0, 2, 3, 8])])).toEqual({ t: "eventPlace", eventId: 1, x: 2, y: 3, dir: 3 });
    expect(t0([c(203, [0, 1, 5, 6, 0])])).toEqual({ t: "eventPlace", eventId: 0, x: 5, y: 6, byVar: true });
    expect(t0([c(203, [1, 2, 4, 0, 0])])).toEqual({ t: "eventPlace", eventId: 1, swapId: 4 });
  });
  it("111 compares a variable with another variable", () => {
    const list = [c(111, [1, 3, 1, 4, 0]), c(0, [], 1), c(412)];
    expect((t0(list) as any).cond).toEqual({ kind: "var", id: 3, cmp: "==", val: 0, valVarId: 4 });
  });
  it("355 Script folds 655 lines into one preserved placeholder (out-of-scope stays mzTodo)", () => {
    const { cmds } = tr([c(355, ["if (a) {"]), c(655, ["  b();"]), c(655, ["}"])]);
    expect(cmds).toHaveLength(1);
    expect((cmds[0] as any).code).toBe(355);
    expect((cmds[0] as any).params[0]).toBe("if (a) {\n  b();\n}");
  });

  // ---- M5·B: read-only Script-command adapter (mig-0 D5) ----
  describe("M5·B Script adapter (read-only $game* subset, D5)", () => {
    it("a read-only $game* Script command converts to a runnable mzScript", () => {
      const { cmds, report } = tr([c(355, ["$gameVariables.value(1) + $gameSwitches.value(2)"])]);
      expect(cmds).toHaveLength(1);
      expect(cmds[0]).toEqual({ t: "mzScript", code: "$gameVariables.value(1) + $gameSwitches.value(2)" });
      expect(report.lines.some((l) => l.kind === "converted" && /reads game data/.test(l.what))).toBe(true);
    });
    it("folds its 655 continuation lines into the converted snippet", () => {
      const { cmds } = tr([c(355, ["$gameParty.gold() >= 100"]), c(655, ["  && $gameParty.size() > 1"])]);
      expect((cmds[0] as any).t).toBe("mzScript");
      expect((cmds[0] as any).code).toBe("$gameParty.gold() >= 100\n  && $gameParty.size() > 1");
    });
    it("a WRITE ($gameVariables.setValue) stays mzTodo + report (writes never convert)", () => {
      const { cmds, report } = tr([c(355, ["$gameVariables.setValue(1, 999)"])]);
      expect((cmds[0] as any).t).toBe("mzTodo");
      expect((cmds[0] as any).code).toBe(355);
      expect(report.lines.some((l) => l.kind === "todo" && l.what === "a script snippet")).toBe(true);
    });
    it("a snippet reaching another $game* ($gameActors) stays mzTodo", () => {
      expect((t0([c(355, ["$gameActors.actor(1).level"])]) as any).t).toBe("mzTodo");
    });
    it("111 Conditional-Branch Script (read-only) becomes a real mzScript branch", () => {
      const { cmds } = tr([
        c(111, [12, "$gameSwitches.value(3)"]),
        c(125, [0, 0, 5], 1), // then: gain gold
        c(411),
        c(125, [1, 0, 5], 1), // else: lose gold
        c(412),
      ]);
      expect((cmds[0] as any).t).toBe("if");
      expect((cmds[0] as any).cond).toEqual({ kind: "mzScript", code: "$gameSwitches.value(3)" });
      expect((cmds[0] as any).then[0]).toMatchObject({ t: "gold", op: "add" });
      expect((cmds[0] as any).else[0]).toMatchObject({ t: "gold", op: "sub" });
    });
    it("111 Conditional-Branch Script that writes stays mzTodo + drops bodies", () => {
      const { cmds } = tr([c(111, [12, "$gameVariables.setValue(1, 2)"]), c(125, [0, 0, 9], 1), c(412)]);
      expect((cmds[0] as any).t).toBe("mzTodo");
      expect((cmds[0] as any).code).toBe(111);
      expect(cmds).toHaveLength(1);
    });
  });

  // ---- M2·A presentation flips (matrix §8.6/§8.8, §16) ----
  it("124 Control Timer maps start/stop + seconds", () => {
    expect(t0([c(124, [0, 30])])).toEqual({ t: "timer", op: "start", seconds: 30 });
    expect(t0([c(124, [1, 0])])).toEqual({ t: "timer", op: "stop", seconds: 0 });
  });
  it("204 Scroll Map maps direction/distance/speed", () => {
    expect(t0([c(204, [8, 5, 3])])).toEqual({ t: "scrollMap", dir: "up", distance: 5, speed: 3, wait: true });
    expect((t0([c(204, [6, 2, 4])]) as any).dir).toBe("right");
  });
  it("213 Show Balloon Icon maps target + balloon id", () => {
    expect(t0([c(213, [-1, 3, false])])).toEqual({ t: "balloon", target: "player", balloonId: 3, wait: false });
    expect(t0([c(213, [0, 1, true])])).toMatchObject({ target: "this", wait: true });
    expect((t0([c(213, [7, 2, false])]) as any).target).toBe(7); // a specific event id
  });
  it("221/222 fade the screen, 223 tints it", () => {
    expect(t0([c(221)])).toEqual({ t: "fadeOut", color: "#000000", frames: 24, wait: true });
    expect(t0([c(222)])).toEqual({ t: "fadeIn", frames: 24, wait: true });
    expect(t0([c(223, [[-68, -68, 0, 68], 90, true])])).toEqual({ t: "tint", tone: [-68, -68, 0, 68], frames: 90, wait: true });
  });
  it("231 Show Picture carries slot/position/scale/opacity + an asset key", () => {
    const cmd = t0([c(231, [2, "Sign", 1, 0, 240, 180, 150, 120, 200, 1])]) as any;
    expect(cmd).toMatchObject({ t: "showPic", id: 2, origin: 1, x: 240, y: 180, scaleX: 150, scaleY: 120, opacity: 200, blend: 1 });
    expect(cmd.name).toBe("asset:pictures/sign");
  });
  it("231 with a variable-designated position reports + falls back to 0,0", () => {
    const { cmds, report } = tr([c(231, [1, "P", 0, 1, 3, 4, 100, 100, 255, 0])]);
    expect(cmds[0]).toMatchObject({ t: "showPic", x: 0, y: 0 });
    expect(report.lines.some((l) => l.what === "a picture placed by a variable")).toBe(true);
  });
  it("232/233/234/235 move/rotate/tint/erase carry their fields", () => {
    expect(t0([c(232, [1, 0, 0, 100, 50, 80, 80, 128, 2, 45, 1])])).toMatchObject({ t: "movePic", id: 1, x: 100, y: 50, scaleX: 80, opacity: 128, blend: 2, frames: 45, wait: true });
    expect(t0([c(233, [3, 7])])).toEqual({ t: "rotatePic", id: 3, speed: 7 });
    expect(t0([c(234, [2, [50, 0, 0, 0], 30, false])])).toEqual({ t: "tintPic", id: 2, tone: [50, 0, 0, 0], frames: 30, wait: false });
    expect(t0([c(235, [4])])).toEqual({ t: "erasePic", id: 4 });
  });
  it("105 Show Scrolling Text folds 405 lines with speed/noFast", () => {
    const cmd = t0([c(105, [4, true]), c(405, ["Line 1"]), c(405, ["Line 2"])]) as any;
    expect(cmd).toMatchObject({ t: "scrollText", speed: 4, noFast: true });
    expect(cmd.text).toBe("Line 1\nLine 2");
  });

  // ---- M2·B message flips (matrix §8.1/§8.10, §13, §16) ----
  it("103 Input Number → inputNumber with variable + digit count", () => {
    expect(t0([c(103, [7, 4])])).toEqual({ t: "inputNumber", varId: 7, digits: 4 });
    expect((t0([c(103, [3, 99])]) as any).digits).toBe(8); // clamped to 8
    expect((t0([c(103, [3, 0])]) as any).digits).toBe(1);  // clamped to 1
  });
  it("104 Select Item → selectItem, preserving the category param", () => {
    expect(t0([c(104, [8, 2])])).toEqual({ t: "selectItem", varId: 8, itemType: 2 });
  });
  it("303 Name Input → nameInput with actor + max length", () => {
    expect(t0([c(303, [2, 10])])).toEqual({ t: "nameInput", actorId: 2, maxChars: 10 });
    expect((t0([c(303, [1, 99])]) as any).maxChars).toBe(16); // clamped to 16
  });
  it("101 maps window background + position (only the non-defaults)", () => {
    const dim = t0([c(101, ["", 0, 1, 0, "Bo"]), c(401, ["Hi"])]) as any;
    expect(dim).toMatchObject({ t: "text", background: 1, position: 0, name: "Bo" });
    const plain = t0([c(101, ["", 0, 0, 2]), c(401, ["Hi"])]) as any;
    expect(plain.background).toBeUndefined();
    expect(plain.position).toBeUndefined();
  });

  // ---- M2·C actor/flow/system flips (matrix §8.2/§8.4/§8.5/§8.11, §16) ----
  it("118/119 label + jump carry the label name", () => {
    expect(t0([c(118, ["Loop"])])).toEqual({ t: "label", name: "Loop" });
    expect(t0([c(119, ["Loop"])])).toEqual({ t: "jump", name: "Loop" });
  });
  it("134–137 access toggles map kind + polarity (RM 'Enable' = index 0)", () => {
    expect(t0([c(134, [0])])).toEqual({ t: "access", kind: "save", enabled: true });
    expect(t0([c(135, [1])])).toEqual({ t: "access", kind: "menu", enabled: false });
    expect((t0([c(136, [0])]) as any).kind).toBe("encounter");
    expect((t0([c(137, [1])]) as any)).toMatchObject({ kind: "formation", enabled: false });
  });
  it("138 window color keeps the [r,g,b] tone", () => {
    expect(t0([c(138, [[64, 96, 128]])])).toEqual({ t: "windowTone", tone: [64, 96, 128] });
  });
  it("216 followers map show/hide (RM 'Show' = index 0)", () => {
    expect(t0([c(216, [0])])).toEqual({ t: "followers", show: true });
    expect((t0([c(216, [1])]) as any).show).toBe(false);
  });
  it("285 get location info maps info type + coordinates", () => {
    expect(t0([c(285, [3, 5, 0, 7, 9])])).toEqual({ t: "getLocationInfo", varId: 3, infoType: "region", x: 7, y: 9 });
    expect((t0([c(285, [1, 1, 0, 2, 2])]) as any).infoType).toBe("eventId");
  });
  it("313 change state maps add/remove + whole-party (actorId 0)", () => {
    expect(t0([c(313, [0, 0, 0, 4])])).toEqual({ t: "changeState", actorId: 0, op: "add", stateId: 4 });
    expect(t0([c(313, [0, 2, 1, 4])])).toEqual({ t: "changeState", actorId: 2, op: "remove", stateId: 4 });
  });
  it("315/316 exp + level map op/value; a variable amount → mzTodo", () => {
    expect(t0([c(315, [0, 1, 0, 0, 100])])).toEqual({ t: "changeExp", actorId: 1, op: "add", value: 100 });
    expect(t0([c(316, [0, 1, 1, 0, 2])])).toEqual({ t: "changeLevel", actorId: 1, op: "sub", value: 2 });
    expect((t0([c(315, [0, 1, 0, 1, 3])]) as any).t).toBe("mzTodo"); // variable operand
  });
  it("317 change parameters maps every param key — luk included (post-1.1)", () => {
    expect(t0([c(317, [0, 1, 2, 0, 0, 10])])).toEqual({ t: "changeParam", actorId: 1, param: "atk", op: "add", value: 10 });
    expect(t0([c(317, [0, 1, 7, 0, 0, 10])])).toEqual({ t: "changeParam", actorId: 1, param: "luk", op: "add", value: 10 });
  });
  it("318 change skills maps learn/forget", () => {
    expect(t0([c(318, [0, 1, 0, 8])])).toEqual({ t: "changeSkill", actorId: 1, op: "learn", skillId: 8 });
    expect((t0([c(318, [0, 1, 1, 8])]) as any).op).toBe("forget");
  });
  it("319 change equipment names RM's equipment type, where 1 is the weapon", () => {
    expect(t0([c(319, [1, 1, 5])])).toEqual({ t: "changeEquip", actorId: 1, slot: "weapon", itemId: 5 });
    expect((t0([c(319, [1, 3, 6])]) as any).slot).toBe(3);
  });
  it("320/324/325 name/nickname/profile carry text", () => {
    expect(t0([c(320, [1, "Mara"])])).toEqual({ t: "changeName", actorId: 1, name: "Mara" });
    expect(t0([c(324, [1, "The Bold"])])).toEqual({ t: "changeNickname", actorId: 1, nickname: "The Bold" });
    expect(t0([c(325, [1, "A hero."])])).toEqual({ t: "changeProfile", actorId: 1, profile: "A hero." });
  });
  it("321 change class carries the class id", () => {
    expect(t0([c(321, [1, 3, true])])).toEqual({ t: "changeClass", actorId: 1, classId: 3 });
  });
  it("322 change actor image folds name+index into a charset key", () => {
    expect(t0([c(322, [1, "Face", 0, "Hero", 2])])).toEqual({ t: "changeActorImage", actorId: 1, charset: "hero-2" });
  });
  it("a variable-designated actor (designation 1) → mzTodo", () => {
    expect((t0([c(315, [1, 5, 0, 0, 100])]) as any).t).toBe("mzTodo");
  });
});

// ============================================================================
// Move routes (§9) — via 205.
// ============================================================================
// Atlas move routes carry the whole RM palette since post-2.0 (the shared step
// machine in src/shared/move-route.ts), so these steps come across intact
// instead of being decomposed, approximated or dropped.
describe("move-route steps (matrix §9)", () => {
  const steps = (route: RmCommand[]): unknown[] =>
    (t0([c(205, [0, { list: route, wait: false }])]) as any).steps;
  it("maps the direct move/turn vocabulary", () => {
    expect(steps([c(1), c(2), c(3), c(4), c(12), c(16), c(17), c(18), c(19), c(0)]))
      .toEqual(["down", "left", "right", "up", "forward", "turn_down", "turn_left", "turn_right", "turn_up"]);
  });
  it("keeps diagonals as diagonals (no decomposition, no report line)", () => {
    const report = new ImportReport();
    const cmd = translateCommands([c(205, [0, { list: [c(5), c(8), c(0)] }])], report)[0] as any;
    expect(cmd.steps).toEqual(["downleft", "upright"]);
    expect(report.lines.some((l) => l.what === "a couple of movement details")).toBe(false);
  });
  it("carries the dynamic moves and the relative turns", () => {
    expect(steps([c(9), c(10), c(11), c(13), c(20), c(21), c(22), c(23), c(24), c(25), c(26), c(0)]))
      .toEqual(["random", "toward", "away", "back", "turn_r90", "turn_l90", "turn_180",
        "turn_random", "turn_random", "turn_toward", "turn_away"]);
  });
  it("carries the parameterized steps with their values", () => {
    expect(steps([c(14, [2, -1]), c(15, [45]), c(29, [5]), c(30, [2]), c(42, [128]), c(0)])).toEqual([
      { k: "jump", dx: 2, dy: -1 },
      { k: "wait", frames: 45 },
      { k: "speed", value: 5 },
      { k: "freq", value: 2 },
      { k: "opacity", value: 128 },
    ]);
    expect(steps([c(27, [7]), c(28, [7]), c(0)])).toEqual([
      { k: "switch", id: 7, on: true },
      { k: "switch", id: 7, on: false },
    ]);
    expect(steps([c(41, ["Actor1", 3]), c(44, [{ name: "Door" }]), c(0)])).toEqual([
      { k: "graphic", charset: "actor1-3" },
      { k: "se", name: "asset:audio/Door" },
    ]);
  });
  it("carries the on/off flags", () => {
    expect(steps([c(31), c(32), c(33), c(34), c(35), c(36), c(37), c(38), c(39), c(40), c(0)]))
      .toEqual(["walk_on", "walk_off", "step_on", "step_off", "dirfix_on", "dirfix_off",
        "through_on", "through_off", "transparent_on", "transparent_off"]);
  });
  it("still drops the two steps Atlas has no answer for, and says so", () => {
    const report = new ImportReport();
    const cmd = translateCommands([c(205, [0, { list: [c(1), c(43, [1]), c(45, ["x()"]), c(4), c(0)] }])], report)[0] as any;
    expect(cmd.steps).toEqual(["down", "up"]);
    expect(report.lines.some((l) => l.what === "a couple of movement details")).toBe(true);
  });
  it("205 aimed at another event (id>0) targets that event by id", () => {
    const cmd = t0([c(205, [3, { list: [c(1)] }])]) as any;
    expect(cmd).toMatchObject({ t: "move", target: "other", eventId: 3, steps: ["down"] });
  });
  it("carries RM's repeat / skippable route flags", () => {
    const looping = t0([c(205, [0, { list: [c(1), c(0)], repeat: true, wait: true }])]) as any;
    expect(looping).toMatchObject({ repeat: true, wait: false }); // a loop can't be waited on
    const strict = t0([c(205, [0, { list: [c(1), c(0)], wait: true }])]) as any;
    expect(strict).toMatchObject({ skippable: false, wait: true }); // RM's default
  });
});

// ============================================================================
// Escape-code passthrough (§13) — M1·C keeps message text verbatim.
// ============================================================================
describe("message escape codes pass through verbatim (matrix §13)", () => {
  it("keeps \\V \\N \\C \\I \\G untouched in the text", () => {
    const cmd = t0([c(101, ["", 0, 0, 2, ""]), c(401, ["\\N[1]: \\C[2]fire\\C[0] \\I[64] \\V[1] \\G"])]) as any;
    expect(cmd.text).toBe("\\N[1]: \\C[2]fire\\C[0] \\I[64] \\V[1] \\G");
  });
});

// ============================================================================
// mzTodo shape (decision D3).
// ============================================================================
describe("mzTodo placeholder shape (D3)", () => {
  // Code 140 (Change Vehicle BGM) stays mzTodo, so it still exercises the shape.
  it("preserves the raw code + params and carries a friendly label", () => {
    const cmd = t0([c(140, [1, 0, 2, 2])]) as any;
    expect(cmd).toMatchObject({ t: "mzTodo", code: 140 });
    expect(cmd.params).toEqual([1, 0, 2, 2]);
    expect(typeof cmd.label).toBe("string");
    expect(cmd.label.length).toBeGreaterThan(0);
  });
  it("aggregates repeats into one report line (D11) with the raw code", () => {
    const { report } = tr([c(357, []), c(357, []), c(140, [0, { name: "V" }])]);
    const state = report.lines.find((l) => l.code === 357);
    expect(state?.count).toBe(2);
    expect(report.lines.find((l) => l.code === 140)?.count).toBe(1);
  });
});

// ============================================================================
// M4·A map-feature command flips (matrix §8.5/§8.7, 202/206/282/283/284/323).
// ============================================================================
describe("M4·A map-feature commands", () => {
  it("202 converts direct and by-variable designations", () => {
    expect(t0([c(202, [2, 0, 3, 7, 9])])).toMatchObject(
      { t: "setVehiclePos", vehicle: "airship", mapId: 3, x: 7, y: 9 });
    expect(t0([c(202, [1, 1, 11, 12, 13])])).toMatchObject(
      { t: "setVehiclePos", vehicle: "ship", byVar: true, mapId: 11, x: 12, y: 13 });
  });
  it("283 maps battleback names onto asset:pictures keys + one art line", () => {
    const { cmds, report } = tr([c(283, ["Cave", "CaveWall"]), c(283, ["Cave", ""])]);
    expect(cmds[0]).toMatchObject({
      t: "battleback", back1: "asset:pictures/cave", back2: "asset:pictures/cavewall" });
    expect(cmds[1]).toMatchObject({ t: "battleback", back1: "asset:pictures/cave", back2: "" });
    expect(report.lines.filter((l) => l.what === "battle background image files").length).toBe(1);
  });
  it("284 carries loop/drift and the '!' map-lock prefix", () => {
    expect(t0([c(284, ["Sea", true, false, 2, 0])])).toMatchObject(
      { t: "parallax", key: "asset:pictures/sea", loopX: true, sx: 2 });
    expect(t0([c(284, ["!Fixed", false, false, 0, 0])])).toMatchObject({ t: "parallax", lock: true });
    expect(t0([c(284, [""])])).toMatchObject({ t: "parallax", key: "" }); // remove
  });
  it("323 builds the charset key like Change Actor Images does", () => {
    expect(t0([c(323, [0, "Vehicle", 2])])).toMatchObject(
      { t: "vehicleImage", vehicle: "boat", charset: "vehicle-2" });
  });
  it("282 is a friendly skip (M4·A locked decision), never a placeholder", () => {
    const { cmds, report } = tr([c(282, [2])]);
    expect(cmds.length).toBe(0);
    const line = report.lines.find((l) => l.code === 282);
    expect(line?.kind).toBe("skipped");
  });
});

// ============================================================================
// M4·B audio-channel command flips (matrix §8.9 + 133/139).
// ============================================================================
describe("M4·B audio-channel commands", () => {
  it("241 carries volume/pitch/pan (RM /100); editor defaults stay absent", () => {
    expect(t0([c(241, [{ name: "Town", volume: 80, pitch: 120, pan: -20 }])])).toEqual(
      { t: "music", theme: "asset:audio/Town", vol: 0.8, pitch: 1.2, pan: -0.2 });
    expect(t0([c(241, [{ name: "Town", volume: 100, pitch: 100, pan: 0 }])])).toEqual(
      { t: "music", theme: "asset:audio/Town" });
  });
  it("243/244 → saveBgm / resumeBgm", () => {
    expect(t0([c(243, [])])).toEqual({ t: "saveBgm" });
    expect(t0([c(244, [])])).toEqual({ t: "resumeBgm" });
  });
  it("245 → bgs with options; 246 → bgs stop with a timed fade", () => {
    expect(t0([c(245, [{ name: "Rain", volume: 60, pitch: 100, pan: 0 }])])).toEqual(
      { t: "bgs", key: "asset:audio/Rain", vol: 0.6 });
    expect(t0([c(246, [2])])).toEqual({ t: "bgs", key: "", fadeMs: 2000 });
  });
  it("249 → me; a keyless ME drops silently like a keyless SE", () => {
    expect(t0([c(249, [{ name: "Fanfare", volume: 90 }])])).toEqual(
      { t: "me", key: "asset:audio/Fanfare", vol: 0.9 });
    const { cmds } = tr([c(249, [{ name: "" }])]);
    expect(cmds.length).toBe(0);
  });
  it("250 carries options; 251 → stopSe", () => {
    expect(t0([c(250, [{ name: "Cursor", volume: 90, pitch: 150, pan: 40 }])])).toEqual(
      { t: "se", name: "asset:audio/Cursor", vol: 0.9, pitch: 1.5, pan: 0.4 });
    expect(t0([c(251, [])])).toEqual({ t: "stopSe" });
  });
  it("133/139 → jingle overrides; a keyless ME silences the channel", () => {
    expect(t0([c(133, [{ name: "Fanfare" }])])).toEqual(
      { t: "jingle", channel: "victory", key: "asset:audio/Fanfare" });
    expect(t0([c(139, [{ name: "" }])])).toEqual({ t: "jingle", channel: "defeat", key: "" });
  });
});

// ============================================================================
// Event-page conversion (matrix §2 events[].pages[]).
// ============================================================================
describe("map-event page conversion (matrix §2)", () => {
  const report = new ImportReport();
  const translate = makeTranslator(report);
  const ev = (pages: any[]): RmEvent => ({ id: 1, name: "E", x: 3, y: 4, pages });

  it("maps trigger / priority / through / charset / dir", () => {
    const [e] = convertMapEvents([null, ev([{
      conditions: {}, image: { characterName: "Hero", characterIndex: 2, direction: 4 },
      moveType: 1, trigger: 1, priorityType: 2, through: true, list: [c(0)],
    }])], translate, report);
    expect(e).toMatchObject({ id: 1, name: "E", x: 3, y: 4 });
    const p = e.pages[0];
    expect(p).toMatchObject({ trigger: "touch", priority: "above", through: true, moveType: "random", charset: "hero-2", dir: 1 });
  });
  it("maps page conditions (switch/var/selfswitch)", () => {
    const [e] = convertMapEvents([null, ev([{
      conditions: { switch1Valid: true, switch1Id: 7, variableValid: true, variableId: 2, variableValue: 5, selfSwitchValid: true, selfSwitchCh: "B" },
      image: {}, trigger: 0, list: [c(0)],
    }])], translate, report);
    expect(e.pages[0].cond).toEqual({ switchId: 7, varId: 2, varVal: 5, selfSw: "B" });
  });
  it("reports two-switch AND (keeps the first) and item/actor conditions", () => {
    const r = new ImportReport();
    convertMapEvents([null, ev([{
      conditions: { switch1Valid: true, switch1Id: 1, switch2Valid: true, switch2Id: 2, itemValid: true, itemId: 3 },
      image: {}, trigger: 0, list: [c(0)],
    }])], makeTranslator(r), r);
    expect(r.lines.some((l) => l.what === "two-switch page checks")).toBe(true);
    expect(r.lines.some((l) => l.what === "item/hero page checks")).toBe(true);
  });
  it("runs the page command list through the translator", () => {
    const [e] = convertMapEvents([null, ev([{
      conditions: {}, image: {}, trigger: 0,
      list: [c(117, [2]), c(0)],
    }])], translate, report);
    expect(e.pages[0].commands[0]).toEqual({ t: "commonEvent", commonEventId: 2 });
  });
});

// ============================================================================
// Full fixture round-trip + bootable project (the M1·C proof).
// ============================================================================
function walk(dir: string, base: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(abs, base));
    else out.push(relative(base, abs).replace(/\\/g, "/"));
  }
  return out;
}
const nodeFns: FsReadFns = {
  async listFiles(r) { return walk(r, r); },
  async readText(abs) { return readFileSync(abs, "utf8"); },
  async readBytes(abs) { return new Uint8Array(readFileSync(abs)); },
  join: (r, rel) => join(r, rel),
};
const fixture = (name: string): string => fileURLToPath(new URL("../tests/fixtures/" + name, import.meta.url));
const load = (name: string): Promise<MzProjectResult> => importMzProject(fsSource(fixture(name), nodeFns));
const byId = <T extends { id: number }>(arr: T[], id: number): T => arr.find((x) => x.id === id) as T;

describe("fixture round-trip: MZ 'Cove Test' events (matrix §2/§8)", () => {
  let mz: MzProjectResult;
  let mv: MzProjectResult;
  beforeAll(async () => { mz = await load("mz-project"); mv = await load("mv-project"); });

  it("common events translate their bodies", () => {
    const heal = byId(mz.db.commonEvents, 1); // Flash + Wait
    expect(heal.commands.map((x: any) => x.t)).toEqual(["flash", "wait"]);
    const rain = byId(mz.db.commonEvents, 2); // Weather + Script(→mzTodo)
    expect(rain.commands.map((x: any) => x.t)).toEqual(["weather", "mzTodo"]);
    expect((rain.commands[1] as any).code).toBe(355);
  });

  it("troop battle-event pages translate for real (M3·C: 337/331/335 + turnEnd + hidden)", () => {
    const troop = byId(mz.db.troops, 1);
    expect(troop.pages[0].commands[0]).toMatchObject({ t: "text" });
    expect(troop.pages[1].commands.map((x: any) => x.t)).toEqual(["playAnim", "changeEnemyHp", "enemyAppear"]);
    expect(troop.pages[1].commands[0]).toMatchObject({ target: "enemy", enemyIndex: 0, animationId: 2 });
    expect(troop.pages[1].commands[1]).toMatchObject({ enemyIndex: 0, op: "add", value: 20 });
    expect(troop.pages[1].commands[2]).toMatchObject({ enemyIndex: 2 });
    expect(troop.pages[1].cond.turnEnd).toBe(true);
    expect(troop.hiddenSlots).toEqual([2]); // the Crab joins mid-battle
  });

  it("Harbor map events convert (Finn dialog, Chest, ToCave transfer)", () => {
    const harbor = byId(mz.maps, 1);
    const finn = byId(harbor.events, 1);
    const cmds = finn.pages[0].commands as any[];
    expect(cmds.map((x) => x.t)).toEqual(["text", "choices", "commonEvent"]);
    expect(cmds[0].name).toBe("Finn"); // MZ speaker name
    expect(cmds[0].text).toContain("\\N[1]"); // escape codes verbatim
    expect(cmds[1].branches[0][0]).toMatchObject({ t: "switch", id: 3, val: true });
    expect(cmds[2].commonEventId).toBe(1);

    const chest = byId(harbor.events, 2);
    expect(chest.pages).toHaveLength(2);
    expect(chest.pages[0].commands.map((x: any) => x.t)).toEqual(["gold", "se", "selfsw"]);
    expect(chest.pages[0].commands[0]).toMatchObject({ t: "gold", op: "add", val: 100 });
    expect(chest.pages[1].cond).toMatchObject({ selfSw: "A" });

    const toCave = byId(harbor.events, 4);
    expect(toCave.pages[0].trigger).toBe("touch");
    expect(toCave.pages[0].commands[0]).toMatchObject({ t: "transfer", mapId: 2, x: 4, y: 4 });

    // M2·A flipped pictures: Show Picture / Wait / Erase Picture now translate.
    const sign = byId(harbor.events, 3);
    expect(sign.pages[0].commands.map((x: any) => x.t)).toEqual(["showPic", "wait", "erasePic"]);
    expect(sign.pages[0].commands[0]).toMatchObject({ t: "showPic", id: 1 });
    expect((sign.pages[0].commands[0] as any).name).toMatch(/^asset:pictures\//);
  });

  it("Cave Ambush event: battle with real result branches + script (M3·C)", () => {
    const cave = byId(mz.maps, 2);
    const ambush = byId(cave.events, 2);
    const cmds = ambush.pages[0].commands as any[];
    expect(cmds.map((x) => x.t)).toEqual(["battle", "mzTodo"]); // the script stays M5·B
    const b = cmds[0];
    expect(b).toMatchObject({ troopId: 1, escape: true, lose: true });
    expect(b.onWin.map((x: any) => x.t)).toEqual(["text", "item"]);
    expect(b.onWin[1]).toMatchObject({ kind: "item", id: 3, op: "add", val: 1 });
    expect(b.onEscape).toEqual([]);
    expect(b.onLose.map((x: any) => x.t)).toEqual(["gameover"]);
  });

  it("MV plugin command 356 and MZ 357 both become mzTodo", () => {
    const mvBanner = byId(byId(mv.maps, 1).events, 6).pages[0].commands[0] as any;
    const mzBanner = byId(byId(mz.maps, 1).events, 6).pages[0].commands[0] as any;
    expect(mvBanner).toMatchObject({ t: "mzTodo", code: 356 });
    expect(mzBanner).toMatchObject({ t: "mzTodo", code: 357 });
  });

  it("the import report never silently drops (has todo/partial lines for deferred commands)", () => {
    const whats = mz.report.lines.map((l) => l.what);
    // Pictures flipped to real commands in M2·A, but the report is still honest:
    // the picture ART needs re-adding, so a partial line stands in for it.
    expect(whats).toContain("picture image files");
    expect(whats).toContain("a script snippet");
    expect(mz.report.countOf("todo")).toBeGreaterThan(0);
  });

  it("assembles into a bootable, schema-valid project with populated events", () => {
    const base = JSON.parse(readFileSync(fixture("../../tests-e2e/fixtures/atlas-quest.json"), "utf8")) as Project;
    const proj = assembleProject(base, mz);
    expect(isProjectLike(proj)).toBe(true);
    validateProject(proj, "import"); // must not throw
    const harbor = byId(proj.maps, 1);
    expect(harbor.events.length).toBeGreaterThan(0);
    // every emitted command has a string discriminant (no undefined nodes)
    const allCmds: any[] = [];
    for (const m of proj.maps) for (const e of m.events) for (const pg of e.pages) allCmds.push(...pg.commands);
    expect(allCmds.every((x) => typeof x.t === "string")).toBe(true);
  });
});
