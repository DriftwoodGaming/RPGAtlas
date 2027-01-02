/* RPGAtlas — src/editor/tools/script-text.ts
   The words a player reads that sit inside JavaScript: a Script command that
   says `deed("You fed the cat.")`, or a plugin with its own windows. They
   are found without running anything, and can be changed without touching the
   code around them. An unchanged script comes back letter for letter.

   Values the code puts into a sentence are shown by name in braces:
   `Paid ${money(sum)} to ${who}.` reads "Paid {sum} to {who}."
   Pure data in, data out — no DOM. GPL-3.0-or-later (see LICENSE). */

/** Code as written, or a text that may be changed. */
type Part = string | ScriptText;
type Quote = "\"" | "'" | "`";
/** One character of a literal: as written, and as read. Or a `${…}` inside it. */
interface Unit { raw: string; text: string; hole?: Part[] }

export class ScriptText {
  /** What the author sees and changes. */
  value: string;
  readonly original: string;
  /** The names in braces that the game fills in. */
  readonly holes: string[] = [];
  /** It may well be a name the code needs, not something to read. */
  unsure = false;
  private byName = new Map<string, Part[]>();

  constructor(private units: Unit[], private quote: Quote, private html: boolean) {
    let value = "";
    for (const u of units) {
      if (!u.hole) { value += u.text; continue; }
      const name = this.nameFor(render(u.hole));
      this.holes.push(name);
      this.byName.set(name, u.hole);
      value += "{" + name + "}";
    }
    this.value = this.original = html ? value.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&") : value;
  }

  /** `money(sum)` is called "sum"; anything longer gets a number. */
  private nameFor(code: string): string {
    const m = /^\s*(?:[\w$.]+\()?\s*(?:[\w$]+\.)*([A-Za-z_$][\w$]*)\s*\)?\s*$/.exec(code);
    const base = m ? m[1] : String(this.holes.length + 1);
    let name = base;
    for (let n = 2; this.byName.has(name); n++) name = base + n;
    return name;
  }

  /** The texts inside its `${…}` parts ("Short by", "Left over"). */
  inner(): Part[] { return this.units.flatMap((u) => u.hole || []); }

  code(): string {
    if (this.value === this.original)
      return this.units.map((u) => (u.hole ? "${" + render(u.hole) + "}" : u.raw)).join("");
    let out = "", words = "";
    for (const bit of this.value.split(/(\{[^{}]+\})/)) {
      const hole = bit[0] === "{" ? this.byName.get(bit.slice(1, -1)) : undefined;
      if (!hole) { words += bit; continue; }
      out += this.escape(words) + "${" + render(hole) + "}";
      words = "";
    }
    return out + this.escape(words);
  }

  private escape(text: string): string {
    let s = text.replace(/\r/g, "");
    if (this.html) s = s.replace(/&(?!#?\w+;)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
    s = s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    return this.quote === "`" ? s.replace(/`/g, "\\`").replace(/\$\{/g, "\\${") : s.split(this.quote).join("\\" + this.quote);
  }
}

const render = (parts: Part[]): string => parts.map((p) => (typeof p === "string" ? p : p.code())).join("");

/** A script, taken apart. Change a text's `value`, then ask for `code()`. */
export class ScriptDoc {
  readonly texts: ScriptText[] = [];
  private parts: Part[];
  constructor(readonly source: string) {
    try { this.parts = new Scanner(source).run(); } catch { this.parts = [source]; }
    const gather = (parts: Part[]) => {
      for (const p of parts) if (typeof p !== "string") { this.texts.push(p); gather(p.inner()); }
    };
    gather(this.parts);
  }
  code(): string { return render(this.parts); }
}

// ---- telling words from code ----
const KEY_NAMES = /^(Arrow|Key|Digit|Page|Numpad)[A-Z]|^(Enter|Escape|Tab|Shift|Control|Alt|Space|Backspace|Delete|Home|End|Meta)$/;
/** Properties that hold names for the code. */
const CODE_PROPS = new Set(("id key keys type kind class cls className tag src href style cssText css font fontFamily color background face glad missed " +
  "want mood moods charset se sound music theme icon image picture event action mode dir align textAlign position display transform transition cursor url path file").split(" "));
/** Properties that hold words to read, even a single small one. */
const TEXT_PROPS = new Set("label title text line lines message msg note desc description caption hint name unit intro thanks voice say more sign placeholder".split(" "));
/** Functions whose words the player never sees. */
const CODE_CALLS = new Set(("querySelector querySelectorAll getElementById getElementsByClassName createElement addEventListener removeEventListener " +
  "getContext setAttribute getAttribute removeAttribute toggle closest matches log warn error info debug Error TypeError RangeError require import " +
  "getItem setItem removeItem getPropertyValue setProperty registerCommand RegExp dispatchEvent Event split").split(" "));
const MATCH_CALLS = new Set("includes startsWith endsWith indexOf has".split(" "));

interface Context { prop: string; call: string; joined: boolean }

/** true = words to read, false = code, null = could be either. */
export function readsLikeText(s: string, at: Context = { prop: "", call: "", joined: false }): boolean | null {
  const text = s.trim();
  if (!/\p{L}/u.test(text)) return false;
  if (CODE_PROPS.has(at.prop) || CODE_CALLS.has(at.call) || text === "use strict") return false;
  if (/[^ -\u024f]/.test(text.replace(/[^\p{L}]/gu, ""))) return true; // Japanese, Russian…
  // Style sheets, shaders, file names, markup left over from a cut tag.
  if (/^[a-z-]+\s*:\S/.test(text) || /;\s*[a-z-]+\s*:/.test(text) || /\{[^}]*[:;][^}]*\}|=>|\)\s*\{|;\s*\n/.test(text)) return false;
  if (!/\s/.test(text)) {
    if (/^[#.]?[\w$-]+([./:#][\w$-]+)*$/.test(text) && /[\w$][./:#-][\w$-]/.test(text) && !/^[A-Z][a-z]+-[a-z]+$/.test(text)) return false;
    const word = text.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
    if (KEY_NAMES.test(word)) return false;
    if (/[.!?…]$/.test(text) && /^["'“‘(.…]*\p{L}/u.test(text)) return true;
    if (/^\p{Lu}[\p{Ll}'’]+(-\p{Ll}+)?$/u.test(word)) return true;
    if (TEXT_PROPS.has(at.prop) && !/[_\d]/.test(word)) return true;
    return /^\p{Lu}+$/u.test(word) && word.length > 1 ? null : false;
  }
  if (/\b\d*\.?\d+(px|em|rem|vh|vw|ms|deg)\b/.test(text) || /,\s*(sans-)?serif\b|\d% \d|%\)$/.test(text)) return false;
  if (TEXT_PROPS.has(at.prop)) return true;
  const words = text.split(/\s+/);
  if (/^["'“‘([{.…\d]*\p{Lu}/u.test(text) || /[\p{L}"'”’)][.!?,…]+(\s|["'”’)]|$)/u.test(text)) return true;
  if (words.some((w) => /[_=<>]|^[a-z]+-[a-z-]+$|^[.#]/.test(w))) return false;
  return words.length > 2 || at.joined ? true : null;
}

// ---- reading JavaScript ----
const BEFORE_REGEX = new Set("return typeof case in of delete void throw new else do await yield instanceof".split(" "));
interface Token { kind: "word" | "mark" | "value"; text: string; /** `)` of an if, while or for */ head?: boolean }
interface Open { mark: string; call: string; prop: string }

class Scanner {
  private i = 0;
  private seen: Token[] = [];
  private open: Open[] = [];
  /** Words the code compares with: changing them could break it. */
  private compared = new Set<string>();
  private prefixes: string[] = [];
  private all: ScriptText[] = [];
  constructor(private src: string) {}

  run(): Part[] {
    const parts = this.code(false);
    if (this.i < this.src.length) throw new Error("unbalanced");
    for (const t of this.all) {
      const s = t.original.trim();
      if (this.compared.has(s) || this.prefixes.some((p) => s.startsWith(p))) t.unsure = true;
    }
    return parts;
  }

  private back(n: number): Token { return this.seen[this.seen.length - n] || { kind: "mark", text: "" }; }

  /** Code up to the end, or to the `}` that closes a `${`. */
  private code(inHole: boolean): Part[] {
    const { src } = this, parts: Part[] = [];
    let from = this.i, depth = 0;
    const cut = () => { if (this.i > from) parts.push(src.slice(from, this.i)); };
    while (this.i < src.length) {
      const c = src[this.i];
      if (/\s/.test(c)) { this.i++; continue; }
      if (c === "/" && (src[this.i + 1] === "/" || src[this.i + 1] === "*")) { this.comment(); continue; }
      if (c === "\"" || c === "'" || c === "`") {
        cut();
        parts.push(...this.literal(c));
        from = this.i;
        continue;
      }
      const word = /[\p{L}\d_$]+/uy;
      word.lastIndex = this.i;
      const m = word.exec(src);
      if (m) { this.i += m[0].length; this.seen.push({ kind: "word", text: m[0] }); continue; }
      if (c === "/" && this.regexNext()) { this.regex(); continue; }
      if (c === "}" && inHole && !depth) { cut(); return parts; }
      if (c === "{") depth++;
      if (c === "}") depth--;
      const mark = (/^(?:[=!]==?|=>|\?\.|\?\?|\.\.\.)/.exec(src.slice(this.i, this.i + 3)) || [c])[0];
      this.i += mark.length;
      let head = false;
      if ("([{".includes(mark)) {
        const call = mark === "(" && this.back(1).kind === "word" ? this.back(1).text : "";
        this.open.push({ mark, call, prop: this.propOf() });
      } else if (")]}".includes(mark)) {
        const was = this.open.pop();
        head = !!was && mark === ")" && /^(if|while|for)$/.test(was.call);
      }
      this.seen.push({ kind: "mark", text: mark, head });
    }
    if (inHole) throw new Error("unfinished");
    cut();
    return parts;
  }

  private comment(): void {
    const line = this.src[this.i + 1] === "/", end = this.src.indexOf(line ? "\n" : "*/", this.i + 2);
    this.i = end < 0 ? this.src.length : end + (line ? 1 : 2);
  }

  private regexNext(): boolean {
    const p = this.back(1);
    if (p.kind === "value") return false;
    return p.kind === "word" ? BEFORE_REGEX.has(p.text) : p.text !== "]" && (p.text !== ")" || !!p.head);
  }
  private regex(): void {
    let set = false;
    for (this.i++; this.i < this.src.length; this.i++) {
      const c = this.src[this.i];
      if (c === "\n") throw new Error("unfinished");
      if (c === "\\") this.i++;
      else if (c === "[") set = true;
      else if (c === "]") set = false;
      else if (c === "/" && !set) break;
    }
    this.i++;
    this.seen.push({ kind: "value", text: "/" });
  }

  /** "label" in `{ label: here }` and in `box.label = here`. */
  private propOf(): string {
    const mark = this.back(1).text, name = this.back(2);
    if (mark === ":" && name.kind !== "mark" && /^[{,]$/.test(this.back(3).text)) return name.text;
    return mark === "=" && name.kind === "word" && this.back(3).text === "." ? name.text : "";
  }

  private literal(quote: Quote): Part[] {
    const around = this.open[this.open.length - 1] || { mark: "", call: "", prop: "" };
    // A list keeps the name it was given: lines: ["One", "Two"].
    const prop = this.propOf() || (around.mark === "[" ? around.prop : "");
    const before = this.back(1), second = this.back(2), start = this.i;
    const units = this.units(quote);
    const flat = units.map((u) => (u.hole ? "\uFFFC" : u.text)).join("");
    this.seen.push({ kind: "value", text: flat });

    const rest = /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*([=!]==?|[\s\S])?/.exec(this.src.slice(this.i, this.i + 400));
    const next = (rest && rest[1]) || "";
    const isKey = next === ":" && /^[{,]$/.test(before.text);
    const isIndex = before.text === "[" && (second.kind === "word" ? !BEFORE_REGEX.has(second.text) : /^[)\]]$/.test(second.text));
    const matched = around.mark === "(" && MATCH_CALLS.has(around.call);
    const compared = /^[=!]==?$/.test(before.text) || /^[=!]==?$/.test(next) || before.text === "case" || matched;
    if (compared && flat.trim()) {
      this.compared.add(flat.trim());
      if (around.call === "startsWith" && matched) this.prefixes.push(flat.trim());
    }
    const plain: Part[] = [this.src.slice(start, this.i)];
    // Code inside `${…}` can hold words of its own, whatever this literal is.
    const asCode = (us: Unit[]): Part[] => us.flatMap((u) => (u.hole ? ["${", ...u.hole, "}"] : [u.raw]));
    if (isKey || isIndex) return units.some((u) => u.hole) ? [quote, ...asCode(units), quote] : plain;

    const where: Context = {
      prop, call: around.mark === "(" ? around.call : "",
      joined: before.text === "+" || next === "+" || units.some((u) => u.hole),
    };
    const out: Part[] = [quote];
    for (const run of splitTags(units, flat)) {
      const text = run.units.map((u) => (u.hole ? "" : u.text)).join("");
      const verdict = run.tag ? false : readsLikeText(text, run.html ? { prop: "", call: "", joined: true } : where);
      if (verdict === false) { out.push(...asCode(run.units)); continue; }
      // Spaces at the ends hold a sentence together, and can't be seen: keep them.
      let a = 0, z = run.units.length;
      while (a < z && !run.units[a].hole && !run.units[a].text.trim()) a++;
      while (z > a && !run.units[z - 1].hole && !run.units[z - 1].text.trim()) z--;
      const piece = new ScriptText(run.units.slice(a, z), quote, run.html);
      piece.unsure = verdict === null;
      this.all.push(piece);
      out.push(...asCode(run.units.slice(0, a)), piece, ...asCode(run.units.slice(z)));
    }
    out.push(quote);
    return out;
  }

  /** Reads a literal into single characters, and steps past it. */
  private units(quote: Quote): Unit[] {
    const { src } = this, units: Unit[] = [];
    this.i++;
    while (src[this.i] !== quote) {
      const c = src[this.i];
      if (c === undefined || (c === "\n" && quote !== "`")) throw new Error("unfinished");
      if (c === "$" && quote === "`" && src[this.i + 1] === "{") {
        this.i += 2;
        const open = this.open;
        this.open = [];
        this.seen.push({ kind: "mark", text: "(" });
        const hole = this.code(true);
        this.open = open;
        this.i++;
        units.push({ raw: "", text: "", hole });
        continue;
      }
      const m = c === "\\" ? /\\(?:u\{[\da-f]+\}|u[\da-f]{4}|x[\da-f]{2}|\r\n|[\s\S])/iy : /[\s\S]/uy;
      m.lastIndex = this.i;
      const raw = (m.exec(src) || [c])[0];
      units.push({ raw, text: c === "\\" ? unescape(raw) : raw });
      this.i += raw.length;
    }
    this.i++;
    return units;
  }
}

const LETTERS: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", "0": "\0" };
function unescape(raw: string): string {
  const code = /^\\[ux]\{?([\da-f]+)\}?$/i.exec(raw);
  if (code && raw.length > 2) return String.fromCodePoint(Math.min(0x10ffff, parseInt(code[1], 16)));
  return raw[1] === "\n" || raw[1] === "\r" ? "" : LETTERS[raw[1]] ?? raw.slice(1);
}

/** Cuts a literal at its HTML tags, so that only the words between them are offered. */
function splitTags(units: Unit[], flat: string): { units: Unit[]; tag: boolean; html: boolean }[] {
  const tags = [...flat.matchAll(/^["'][^<>]*>|<\/?[a-z][^<>]*(?:>|$)/gi)];
  if (!tags.length) return [{ units, tag: false, html: false }];
  const at: number[] = []; // the unit each character came from
  units.forEach((u, n) => { for (let k = 0; k < (u.hole ? 1 : u.text.length); k++) at.push(n); });
  const out: { units: Unit[]; tag: boolean; html: boolean }[] = [];
  let from = 0;
  const upTo = (end: number, tag: boolean) => {
    if (end > from) out.push({ units: units.slice(from, end), tag, html: true });
    from = Math.max(from, end);
  };
  for (const t of tags) {
    upTo(at[t.index], false);
    upTo(at[t.index + t[0].length] ?? units.length, true);
  }
  upTo(units.length, false);
  return out;
}
