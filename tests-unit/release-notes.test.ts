/* RPGAtlas — tests-unit/release-notes.test.ts
   The update window's "what's new", cut from a GitHub release.
   GPL-3.0-or-later (see LICENSE). */

import { describe, expect, it } from "vitest";
import { releaseNotes } from "../src/shared/release-notes";

const BODY = `Loot with a surprise! An Iron Sword can turn up as a **Jagged Iron Sword**.\r
\r
## Which file do I download?\r
\r
| File | What it is |\r
| --- | --- |\r
| **RPGAtlas-Desktop.exe** | The whole app in one file. |\r
\r
For 64-bit Windows. Click **More info**, then **Run anyway**.\r
\r
## What's new since 2.12.0\r
\r
**Prefixes and suffixes**\r
- **Database ▸ Prefixes & Suffixes:** one tick turns it on.\r
- See the [guide](https://example.com/guide) for \`\\c[2]\` codes.\r
\r
## Thanks\r
`;

describe("release notes in the update window", () => {
  it("keep what is new and leave out the downloads", () => {
    expect(releaseNotes(BODY)).toEqual([
      { kind: "text", text: "Loot with a surprise! An Iron Sword can turn up as a Jagged Iron Sword." },
      { kind: "head", text: "What's new since 2.12.0" },
      { kind: "head", text: "Prefixes and suffixes" },
      { kind: "item", text: "Database ▸ Prefixes & Suffixes: one tick turns it on." },
      { kind: "item", text: "See the guide for \\c[2] codes." },
    ]);
  });
  it("stay short, and cope with nothing at all", () => {
    expect(releaseNotes("- a\n".repeat(500), 12)).toHaveLength(12);
    expect(releaseNotes("")).toEqual([]);
    expect(releaseNotes("<img src=x onerror=alert(1)>Hi")).toEqual([{ kind: "text", text: "Hi" }]);
  });
});
