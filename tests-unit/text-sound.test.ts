/* RPGAtlas — tests-unit/text-sound.test.ts
   The sound of letters while a message is typed: which sound, how often, how high, and
   when there is none (src/shared/text-sound.ts). GPL-3.0-or-later (see LICENSE). */
import { describe, expect, it } from "vitest";
import { VOICE_BEAT, gameVoice, hasTextSounds, lastLetter, talker, voiceOf, voiceRate } from "../src/shared/text-sound";
import { decodeServerMessage } from "../src/shared/net/protocol";
import { soundsUsedBy } from "../src/shared/sound-picks";

const system = { textSound: { se: "talk", pitch: 120, vary: 10, vol: 50 } };
/** Types `text` at `speed` letters a tick, and counts the ticks between the sounds. */
function type(text: string, speed: number, voice = voiceOf(system, {})) {
  const at: number[] = [], rates: number[] = [];
  let tick = 0;
  const talk = talker(voice, (_se, _vol, rate) => { at.push(tick); rates.push(rate); });
  for (let pos = 0; pos < text.length; pos += speed, tick++) talk?.(text.slice(pos, pos + speed));
  return { at, rates };
}
const long = "Thewoodhaswokenupandeverynightitcreepscloser".repeat(4);

describe("text sounds", () => {
  it("a game that never chose one stays silent, as older games were", () => {
    expect(voiceOf({}, {})).toBeNull();
    expect(voiceOf(undefined, {})).toBeNull();
    expect(hasTextSounds({ system: {}, maps: [{ layers: { ground: [1, 2] }, events: [{ pages: [{ commands: [{ t: "text", text: "Hi", voice: "off" }] }] }] }] })).toBe(false);
    expect(hasTextSounds({ system: {}, maps: [{ events: [{ pages: [{ commands: [{ t: "if", then: [{ t: "text", text: "Hi", voice: "talk" }] }] }] }] }] })).toBe(true);
    expect(hasTextSounds({ system })).toBe(true);
  });
  it("a message follows the game, has its own, or is silent", () => {
    expect(voiceOf(system, {})).toEqual({ se: "talk", pitch: 120, vary: 10, vol: 50 });
    expect(voiceOf(system, { voicePitch: 70, voiceVary: 0 })).toMatchObject({ se: "talk", pitch: 70, vary: 0 });
    expect(voiceOf(system, { voice: "talk_deep" })).toMatchObject({ se: "talk_deep", pitch: 120 });
    expect(voiceOf(system, { voice: "off" })).toBeNull();
    expect(voiceOf({}, { voice: "talk_deep" })).toMatchObject({ se: "talk_deep", pitch: 100 });
    // The engine's own notes ("Game saved") pass nothing.
    expect(voiceOf(system, undefined)).toBeNull();
  });
  it("numbers out of range are brought back into it", () => {
    expect(gameVoice({ textSound: { se: "talk", pitch: 900, vary: -4, vol: "x" } })).toEqual({ se: "talk", pitch: 200, vary: 0, vol: 70 });
  });
  it("keeps the same beat however fast the text runs", () => {
    for (const speed of [1, 2, 4, 8]) {
      const { at } = type(long, speed);
      expect(at[0]).toBe(0);
      expect(at.slice(1).every((t, i) => t - at[i] === VOICE_BEAT), "speed " + speed).toBe(true);
    }
  });
  it("makes no sound for spaces, dots and icons", () => {
    expect(type("   ...  !? — ", 1).at).toEqual([]);
    expect(type("a          b", 1).at).toEqual([0, 11]);
    expect(lastLetter("né ")).toBe("é");
    expect(lastLetter("第3")).toBe("3");
  });
  it("wanders in pitch no further than asked, and the same way every time", () => {
    const { rates } = type(long, 1);
    expect(new Set(rates).size).toBeGreaterThan(8);
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(1.08);
    expect(Math.max(...rates)).toBeLessThanOrEqual(1.32);
    expect(type(long, 1).rates).toEqual(rates);
    expect(voiceRate({ se: "talk", pitch: 80, vary: 0, vol: 100 }, "a", 3)).toBe(0.8);
  });
  it("travels to online players, and only as what it should be", () => {
    const read = (more: object) => decodeServerMessage(JSON.stringify({ t: "directive", id: 1, directive: { kind: "message", text: "Hi", ...more } }));
    expect(read({ voice: "talk", voicePitch: 80, voiceVary: 5 }).ok).toBe(true);
    expect(read({ voice: 4 }).ok).toBe(false);
    expect(read({ voicePitch: "high" }).ok).toBe(false);
  });
  it("is made ready before the first message", () => {
    expect(soundsUsedBy({ system, maps: [{ events: [{ voice: "off" }, { voice: "talk_old" }] }] })).toEqual(expect.arrayContaining(["talk", "talk_old"]));
    expect(soundsUsedBy({ system: {}, maps: [{ events: [{ voice: "off" }] }] })).not.toContain("off");
  });
});
