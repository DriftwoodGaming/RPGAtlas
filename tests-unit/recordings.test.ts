/* RPGAtlas — tests-unit/recordings.test.ts
   The recorded songs that come with the engine: every listed song has its file, starts over
   inside it, and an export takes exactly the songs the game names. GPL-3.0-or-later. */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { loadSound } from "./load-sound";
import { recordingsUsedBy, type Recording } from "../src/shared/recordings";

const { SoundSongs } = loadSound();
const all: Recording[] = SoundSongs.RECORDINGS;
const root = join(__dirname, "..");

/** Length in seconds: the position of an Ogg file's last page over its sample rate. */
function seconds(file: string): number {
  const b = readFileSync(join(root, file));
  return Number(b.readBigInt64LE(b.lastIndexOf("OggS") + 6)) / b.readUInt32LE(b.indexOf("vorbis") + 11);
}

describe("recorded songs", () => {
  it("every song has a file, and every file is a song", () => {
    expect(all.map((s) => s.file.split("/").pop()).sort()).toEqual(readdirSync(join(root, "audio", "music")).sort());
    expect(new Set(all.map((s) => s.key)).size).toBe(all.length);
  });
  it.each(all.map((s) => [s.key, s] as const))("%s starts over inside its file", (_key, song) => {
    const length = seconds(song.file);
    expect(length).toBeGreaterThan(60);
    expect(song.loop).toBeLessThan(length);
    expect(song.loop).toBeGreaterThan(length - 4);
  });
  it("finds the songs a game names, wherever they are", () => {
    const project = {
      maps: [{ music: "ost:torches-down", events: [{ pages: [{ commands: [{ t: "script", code: 'Music.play("ost:the-iron-regent")' }] }] }] }],
      system: { music: { title: "title", battle: "ost:crossed-blades" } },
    };
    expect(recordingsUsedBy(project, all).map((s) => s.key).sort()).toEqual(["ost:crossed-blades", "ost:the-iron-regent", "ost:torches-down"]);
    expect(recordingsUsedBy({ maps: [{ music: "town" }] }, all)).toEqual([]);
  });
});
