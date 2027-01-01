/* RPGAtlas — tests-unit/helpers/collect-words.ts
   Finds every English text the code translates, by reading the source: the
   texts given to t(), tr(), say() and phrase(), and those given to the helpers
   that translate by themselves (field labels, window titles, button names, menu
   commands, undo steps). words.test.ts compares them with src/words/. */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const root = join(__dirname, "..", "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

/** Helpers of other files that translate what they are given, and which argument
 *  it is. Helpers inside one file are found by themselves. */
const HELPERS: Record<string, number[]> = { field: [0], tick: [0, 2], group: [0], hint: [0], pushUndo: [0], editPieces: [0], editLook: [0], commit: [0], groupTitle: [0], dbOpts: [1], typeSelOpts: [1], pictureSel: [2], statePicker: [2], animationPicker: [2] };
/** Files whose command tables are translated when a menu is drawn. */
const COMMANDS = /editor\/(workspace|dock\/panels|studio\/commands)\.ts$/;
/** Tables of texts that are translated where they are shown. */
const TABLES = /^(LAYER_LABELS|TOOL_LABELS|KIND_LABEL|CATEGORY_LABEL_KEY|WAY_NAME|WAY_HINT|BALLOON_NAMES|TITLE|KIND_NAME|IDLE_WORDS|FIGHT_WORDS|ATTACK_WORDS|STAT_NAMES|TEXT_SCALE_STEPS|CATEGORIES|PRED_KINDS|ACT_KINDS|COPY|GROUPS|STEP_WORDS|FACE_WORDS|OWN|PLUGIN_VERDICT_WORD|PAD_WORDS|CHOICE_WORDS)$/;

function sources(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((f) => {
    const p = dir + "/" + f;
    return statSync(join(root, p)).isDirectory() ? sources(p) : /\.(ts|js)$/.test(f) && !/\.d\.ts$/.test(f) ? [p] : [];
  });
}

/** The texts an argument can be: "a", or both of `x ? "a" : "b"`. */
function texts(n: ts.Node | undefined): string[] {
  if (!n) return [];
  if (ts.isStringLiteralLike(n)) return [n.text];
  if (ts.isParenthesizedExpression(n)) return texts(n.expression);
  if (ts.isConditionalExpression(n)) return [...texts(n.whenTrue), ...texts(n.whenFalse)];
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.BarBarToken) return texts(n.right);
  return [];
}

/** Every text inside a table: its values, never its keys. */
function textsInside(n: ts.Node): string[] {
  if (ts.isStringLiteralLike(n)) return [n.text];
  // { v: a code, l: its name }.
  if (ts.isPropertyAssignment(n)) return n.name.getText() === "v" ? [] : textsInside(n.initializer);
  // A pair of texts is a code and its name.
  if (ts.isArrayLiteralExpression(n) && n.elements.length === 2 && n.elements.every(ts.isStringLiteralLike) && ts.isArrayLiteralExpression(n.parent)) return textsInside(n.elements[1]);
  if (ts.isArrayLiteralExpression(n) && n.elements.length === 2 && ts.isCallExpression(n.elements[1])) return textsInside(n.elements[1]);
  // What a rule compares or tests is never shown.
  if (ts.isBinaryExpression(n) && /^[!=]==?$/.test(n.operatorToken.getText())) return [];
  const out: string[] = [];
  ts.forEachChild(n, (c) => { if (!ts.isTypeNode(c) && !ts.isArrowFunction(c)) out.push(...textsInside(c)); });
  return out;
}

/** The functions in this file that hand one of their own arguments to the
 *  translator: name → which arguments. */
function ownHelpers(sf: ts.SourceFile, own: RegExp): Map<string, Set<number>> {
  const helpers = new Map<string, Set<number>>();
  const nameOf = (f: ts.Node): string => {
    if (ts.isFunctionDeclaration(f) && f.name) return f.name.text;
    const p = f.parent;
    return p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name) ? p.name.text : "";
  };
  for (let again = true; again;) {
    again = false;
    (function walk(n: ts.Node): void {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
        const called = n.expression.text;
        const at = own.test(called) ? [0] : [...(helpers.get(called) || []), ...(Object.hasOwn(HELPERS, called) ? HELPERS[called] : [])];
        for (const i of at) {
          let arg: ts.Node | undefined = n.arguments[i];
          if (arg && ts.isBinaryExpression(arg)) arg = arg.left;
          if (!arg || !ts.isIdentifier(arg)) continue;
          for (let f: ts.Node | undefined = n.parent; f; f = f.parent) {
            if (!ts.isFunctionLike(f)) continue;
            const where = f.parameters.findIndex((p) => p.name.getText(sf) === (arg as ts.Identifier).text);
            if (where < 0) continue;
            const name = nameOf(f);
            if (name && !own.test(name)) {
              const list = helpers.get(name) || helpers.set(name, new Set()).get(name)!;
              if (!list.has(where)) { list.add(where); again = true; }
            }
            break;
          }
        }
      }
      ts.forEachChild(n, walk);
    })(sf);
  }
  return helpers;
}

export type Found = Map<string, Set<string>>;

/** English text → the files it is in. */
export function collectWords(): Found {
  const found: Found = new Map();
  const add = (text: string, file: string) => {
    const key = text.trim();
    if (!/[A-Za-z]{2}/.test(key.replace(/\{\w+\}/g, ""))) return;
    (found.get(key) || found.set(key, new Set()).get(key)!).add(file);
  };
  const files = [...sources("src/editor"), ...sources("src/shared"), ...sources("src/engine"), "js/quests.js", "js/journal-view.js"];
  for (const file of files) {
    const src = read(file), editor = file.startsWith("src/editor/");
    const own = editor ? /^(t|tr|say)$/ : /say as phrase/.test(src) ? /^phrase$/ : /words(\.js)?"|deps\.say/.test(src) ? /^say$/ : /^$/;
    const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
    const helpers = ownHelpers(sf, own);
    (function walk(n: ts.Node): void {
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && TABLES.test(n.name.text) && n.initializer) for (const x of textsInside(n.initializer)) add(x, file);
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
        const name = n.expression.text;
        if (own.test(name)) for (const x of texts(n.arguments[0])) add(x, file);
        for (const i of [...(helpers.get(name) || []), ...(editor && Object.hasOwn(HELPERS, name) ? HELPERS[name] : [])]) for (const x of texts(n.arguments[i])) add(x, file);
      }
      if (editor && ts.isPropertyAssignment(n)) {
        const key = n.name.getText(sf), list = n.parent.parent;
        const inModal = key === "title" && !!list && ts.isCallExpression(list) && /^(modal|floatPanel)$/.test(list.expression.getText(sf));
        let inButtons = false;
        for (let x: ts.Node | undefined = n.parent; x && !ts.isBlock(x); x = x.parent) if (ts.isPropertyAssignment(x) && x.name.getText(sf) === "buttons") inButtons = true;
        if (inModal || (key === "label" && inButtons) || (/^(label|tip|title)$/.test(key) && COMMANDS.test(file))) for (const x of texts(n.initializer)) add(x, file);
      }
      ts.forEachChild(n, walk);
    })(sf);
  }
  for (const m of read("index.html").matchAll(/data-i18n(?:-title)?="([^"]+)"/g)) add(m[1].replace(/&amp;/g, "&"), "index.html");
  return found;
}
