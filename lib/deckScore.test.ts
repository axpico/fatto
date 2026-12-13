import { describe, it, expect, vi, afterEach } from "vitest";
import { decay, pickNext, timeBucket, type TimeBucket } from "./deckScore";

const recipe = (id: string, prep: number | null, cook: number | null = null, tags: string[] = []) => ({
  id,
  tags: tags.map((t) => ({ id: t })),
  prepTimeMinutes: prep,
  cookTimeMinutes: cook,
});

afterEach(() => vi.restoreAllMocks());

describe("timeBucket", () => {
  it("splits at 20 and 45 minutes of prep + cook", () => {
    expect(timeBucket(recipe("a", 20))).toBe("quick");
    expect(timeBucket(recipe("a", 21))).toBe("medium");
    expect(timeBucket(recipe("a", 45))).toBe("medium");
    expect(timeBucket(recipe("a", 46))).toBe("long");
    expect(timeBucket(recipe("a", 10, 11))).toBe("medium");
  });
});

describe("decay", () => {
  it("halves tag and bucket weights, never below 0.05", () => {
    const tw = new Map<string, number>();
    const bw = new Map<TimeBucket, number>();
    const r = recipe("a", 10, null, ["t"]);
    decay(r, tw, bw);
    expect(tw.get("t")).toBe(0.5);
    expect(bw.get("quick")).toBe(0.5);
    for (let i = 0; i < 10; i++) decay(r, tw, bw);
    expect(tw.get("t")).toBe(0.05);
    expect(bw.get("quick")).toBe(0.05);
  });
});

describe("pickNext", () => {
  it("returns null for an empty pool", () => {
    expect(pickNext([], new Map(), new Map())).toBeNull();
  });

  it("picks by weight", () => {
    const heavy = recipe("heavy", 10, null, ["h"]);
    const light = recipe("light", 10, null, ["l"]);
    const tw = new Map([["h", 3], ["l", 1]]);
    // total 4: roll 0.5 -> 2 falls in heavy (3), roll 0.9 -> 3.6 falls in light
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    expect(pickNext([heavy, light], tw, new Map())).toBe(heavy);
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    expect(pickNext([heavy, light], tw, new Map())).toBe(light);
  });
});
