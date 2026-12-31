/* RPGAtlas — src/shared/release-notes.ts
   The text of a GitHub release, cut down for the update window: what's new, as
   plain headings and lines. No page access, so it is unit-tested. The result is
   always shown as text, never as HTML. GPL-3.0-or-later (see LICENSE). */

export interface NoteLine { kind: "head" | "item" | "text"; text: string }

const plain = (s: string) => s
  .replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
  .replace(/<[^>]*>/g, "").replace(/(\*\*|__|`)/g, "").replace(/\s+/g, " ").trim();

/** The opening words and the "What's new" part; which file to download is no
 *  question here. At most `most` lines. */
export function releaseNotes(body: string, most = 40): NoteLine[] {
  const out: NoteLine[] = [];
  let skipping = false;
  for (const raw of body.replace(/\r/g, "").split("\n")) {
    const line = raw.trim(), head = /^(#{1,6})\s+(.*)$/.exec(line);
    if (head) skipping = /download|install/i.test(head[2]);
    if (skipping || !line || /^([-*_]{3,}|\|.*)$/.test(line)) continue;
    const item = /^[-*+]\s+(.*)$/.exec(line), alone = /^\*\*[^*]+\*\*:?$/.test(line);
    const text = plain(head ? head[2] : item ? item[1] : line);
    if (text) out.push({ kind: head || alone ? "head" : item ? "item" : "text", text });
    if (out.length >= most) break;
  }
  while (out.length && out[out.length - 1].kind === "head") out.pop(); // a heading with nothing below it
  return out;
}
