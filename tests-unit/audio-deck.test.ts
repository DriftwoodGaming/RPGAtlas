/* RPGAtlas — tests-unit/audio-deck.test.ts
   The streamed-audio deck's sequencing, over fake audio elements and gains:
   jingles always give the music back, and a sound that finishes loading after it
   was cancelled never starts. GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach, vi } from "vitest";

const param = (v: number) => ({
  value: v,
  cancelScheduledValues() {}, setValueAtTime() {},
  linearRampToValueAtTime(to: number) { this.value = to; },
});
const gainNode = (v = 1) => ({ gain: param(v), connect() {} });
let buses: any;
let elements: any[];
let pending: Array<() => void>;

vi.mock("../src/shared/deps.js", () => ({ Sfx: { getBuses: () => buses } }));
vi.mock("../src/shared/asset-library", () => ({
  libraryMetas: () => [],
  isAssetKey: (k: string) => /^asset:/.test(k),
  assetUrlSync: () => null,
  assetUrl: (key: string) => new Promise((res) => pending.push(() => res("url:" + key))),
}));

class FakeAudio {
  paused = true; ended = false; loop = false; dataset: any = {}; readyState = 1; currentTime = 0;
  onended: any = null; onerror: any = null;
  src: string;
  constructor(src: string) { this.src = src; elements.push(this); }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}

let deck: typeof import("../src/shared/audio-deck");
const load = async () => {
  for (const go of pending.splice(0)) go();
  for (let i = 0; i < 5; i++) await Promise.resolve();
};
const playing = () => elements.filter((e) => !e.paused && e.dataset.dead !== "1").map((e) => e.src);

beforeEach(async () => {
  vi.resetModules();
  elements = []; pending = [];
  buses = {
    actx: {
      currentTime: 0,
      createGain: () => gainNode(),
      createMediaElementSource: () => ({ connect() {} }),
    },
    bgm: gainNode(0.6), me: gainNode(0.6), bgs: gainNode(), se: gainNode(),
  };
  (globalThis as any).Audio = FakeAudio;
  deck = await import("../src/shared/audio-deck");
});

describe("jingles give the music back", () => {
  it("a second jingle over the first still restores full music volume", async () => {
    void deck.playMe("one"); await load();
    expect(buses.bgm.gain.value).toBeCloseTo(0.12);
    void deck.playMe("two"); await load();
    expect(buses.bgm.gain.value).toBeCloseTo(0.12); // not ducked twice
    elements[0].onended();                          // the replaced one ends: nothing yet
    expect(buses.bgm.gain.value).toBeCloseTo(0.12);
    elements[1].onended();
    expect(buses.bgm.gain.value).toBeCloseTo(0.6);
  });
  it("restores to a volume the player changed during the jingle", async () => {
    void deck.playMe("one"); await load();
    buses.bgm.gain.value = buses.me.gain.value = 0.3; // what setBgmVolume does
    elements[0].onended();
    expect(buses.bgm.gain.value).toBeCloseTo(0.3);
  });
  it("an interrupted BGM resumes after back-to-back jingles", async () => {
    void deck.playBgm("song"); await load();
    void deck.playMe("one", { interrupt: true }); await load();
    void deck.playMe("two", { interrupt: true }); await load();
    expect(elements[0].paused).toBe(true);
    elements[2].onended();
    expect(elements[0].paused).toBe(false);
  });
  it("a jingle that fails to load gives the music back too", async () => {
    void deck.playMe("broken"); await load();
    elements[0].onerror();
    expect(buses.bgm.gain.value).toBeCloseTo(0.6);
  });
});

describe("cancelled sounds never start", () => {
  it("stopping while a BGM loads keeps it silent", async () => {
    void deck.playBgm("song");
    deck.stopBgm();
    await load();
    expect(playing()).toEqual([]);
  });
  it("the latest BGM wins", async () => {
    void deck.playBgm("a"); void deck.playBgm("b");
    await load();
    expect(playing()).toEqual(["url:b"]);
  });
  it("two ambience lists in a row leave one loop per layer", async () => {
    void deck.setAmbience([{ key: "asset:audio/rain", vol: 1 }]);
    void deck.setAmbience([{ key: "asset:audio/rain", vol: 1 }, { key: "asset:audio/wind", vol: 1 }]);
    await load(); await load();
    expect(playing().sort()).toEqual(["url:asset:audio/rain", "url:asset:audio/wind"]);
  });
  it("clearing the ambience while it loads keeps it silent", async () => {
    void deck.setAmbience([{ key: "asset:audio/rain", vol: 1 }]);
    void deck.setAmbience([]);
    await load();
    expect(playing()).toEqual([]);
  });
});
