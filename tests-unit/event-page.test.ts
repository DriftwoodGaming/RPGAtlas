/* RPGAtlas — tests-unit/event-page.test.ts: which events stand in the way, and
   the picture a page holds. GPL-3.0-or-later. */
import { describe, expect, it } from "vitest";
import { blocksWay, poseOf } from "../src/shared/event-page";

const page = (over = {}) => ({ charset: "", priority: "same", through: false, commands: [], ...over });
const running = (pages: ReturnType<typeof page>[], i: number) => ({ ev: { pages }, page: pages[i] });

describe("events in the way", () => {
  const chicken = page({ charset: "chicken" });
  it("a person blocks, unless they are walked through or lie on the ground", () => {
    expect(blocksWay(running([chicken], 0))).toBe(true);
    expect(blocksWay(running([page({ charset: "a", through: true })], 0))).toBe(false);
    expect(blocksWay(running([page({ charset: "a", priority: "below" })], 0))).toBe(false);
    expect(blocksWay({ ev: { pages: [chicken] }, page: null })).toBe(false);
  });
  it("a caught chicken's empty second page leaves the way free", () => {
    expect(blocksWay(running([chicken, page()], 1))).toBe(false);
  });
  it("an empty event stays an invisible wall, and so does an unseen page that does something", () => {
    expect(blocksWay(running([page()], 0))).toBe(true);
    expect(blocksWay(running([chicken, page({ commands: [{ t: "text" }] })], 1))).toBe(true);
    expect(blocksWay(running([chicken, page({ combat: { enabled: true } })], 1))).toBe(true);
  });
  it("holds a pose only when one is chosen", () => {
    expect(poseOf(page())).toBe(null);
    expect(poseOf(page({ pose: "" }))).toBe(null);
    expect(poseOf(page({ pose: 0 }))).toBe(0);
    expect(poseOf(page({ pose: 2 }))).toBe(2);
    expect(poseOf(null)).toBe(null);
  });
});
