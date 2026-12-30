/* RPGAtlas — src/shared/text-sound.ts
   The little sounds a message makes while its letters appear. The game says once which
   sound, how high and how much it varies (Database ▸ System ▸ Audio); one message can have
   its own, or none. The beat is steady however fast the text runs, so that fast text
   doesn't rattle; spaces, pauses and text that appears at once make no sound. A project
   with nothing chosen stays silent. Pure, no audio here. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface TextVoice {
  /** A built-in sound or "asset:se/…"; "" = silent. */
  se: string;
  /** Percent of its own pitch, 50 to 200. */
  pitch: number;
  /** How far, in percent, the pitch wanders from sound to sound, 0 to 50. */
  vary: number;
  /** Percent of its own loudness, 0 to 100. */
  vol: number;
}
/** What a message says about it (Show Text). Absent = like the game. */
export interface MessageVoice { voice?: string; voicePitch?: number; voiceVary?: number }

export const NO_VOICE: TextVoice = { se: "", pitch: 100, vary: 12, vol: 70 };
export const VOICE_OFF = "off";
/** Ticks of 16 ms between two sounds: about 15 a second. */
export const VOICE_BEAT = 4;

const num = (v: unknown, least: number, most: number, usual: number): number => {
  const n = v == null || v === "" ? NaN : Number(v);
  return Number.isFinite(n) ? Math.max(least, Math.min(most, n)) : usual;
};
export function gameVoice(system: any): TextVoice {
  const v = (system && system.textSound) || {};
  return {
    se: typeof v.se === "string" ? v.se : "", pitch: num(v.pitch, 50, 200, NO_VOICE.pitch),
    vary: num(v.vary, 0, 50, NO_VOICE.vary), vol: num(v.vol, 0, 100, NO_VOICE.vol),
  };
}
/** The sound of one message, or null if it is silent. */
export function voiceOf(system: any, msg: MessageVoice | null | undefined): TextVoice | null {
  if (!msg || msg.voice === VOICE_OFF) return null;
  const game = gameVoice(system), se = msg.voice || game.se;
  if (!se || !game.vol) return null;
  return { se, vol: game.vol, pitch: num(msg.voicePitch, 50, 200, game.pitch), vary: num(msg.voiceVary, 0, 50, game.vary) };
}
/** How fast to play the sound for this letter. The same words always sound the same. */
export function voiceRate(v: TextVoice, letter: string, count: number): number {
  let n = ((letter.codePointAt(0) || 0) * 374761393 + count * 668265263) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  const swing = ((n ^ (n >>> 16)) >>> 0) / 4294967295 * 2 - 1;
  return Math.round((v.pitch / 100) * (1 + (swing * v.vary) / 100) * 1000) / 1000;
}
const SOUNDING = /[\p{L}\p{N}]/u;
export const lastLetter = (text: string): string => { const all = Array.from(text).filter((c) => SOUNDING.test(c)); return all[all.length - 1] || ""; };

/** Follows one message while it is typed: tell it what has just appeared, every tick. */
export function talker(v: TextVoice | null, play: (se: string, vol: number, rate: number) => void): ((shown: string) => void) | null {
  if (!v) return null;
  let rest = 0, count = 0;
  return (shown) => {
    if (rest > 0) rest--;
    const letter = rest === 0 && lastLetter(shown);
    if (!letter) return;
    rest = VOICE_BEAT;
    play(v.se, v.vol / 100, voiceRate(v, letter, count++));
  };
}
/** A few sounds in a row, for the ▶ buttons. */
export function sampleVoice(v: TextVoice | null, play: (se: string, vol: number, rate: number) => void, later: (run: () => void, ms: number) => void): void {
  if (!v) return;
  Array.from("Helloyoungheroes").forEach((c, i) => later(() => play(v.se, v.vol / 100, voiceRate(v, c, i)), i * VOICE_BEAT * 16));
}

let looked: any = null, found = false;
/** Does this game have any text sounds? Then the player's Options offer a switch for them. */
export function hasTextSounds(project: any): boolean {
  if (looked === project) return found;
  looked = project;
  if (gameVoice(project && project.system).se) return (found = true);
  const walk = (node: any): boolean => {
    if (!node || typeof node !== "object") return false;
    if (Array.isArray(node)) return typeof node[0] !== "number" && node.some(walk);
    if (node.t === "text" && node.voice && node.voice !== VOICE_OFF) return true;
    return Object.values(node).some(walk);
  };
  return (found = ["maps", "commonEvents", "troops"].some((part) => walk(project && project[part])));
}
