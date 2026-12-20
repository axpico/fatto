import { describe, it, expect } from "vitest";
import { heroTitleSize } from "./heroTitle";

describe("heroTitleSize", () => {
  it("short titles are bound by the longest word", () => {
    expect(heroTitleSize("Ciambellone")).toBe("min(9rem, calc(100cqi / 6.16))");
  });
  it("long titles are bound by the line budget, not the longest word", () => {
    // 40 chars / 3 lines * 0.56 = 7.47 > longest word "piccante" (8 * 0.56)
    expect(heroTitleSize("Piadine di pollo con salsa rosa piccante")).toBe("min(9rem, calc(100cqi / 7.47))");
  });
  it("very long titles and words stop shrinking at the floor and wrap instead", () => {
    expect(heroTitleSize("x".repeat(200))).toBe("min(9rem, calc(100cqi / 7.84))");
    expect(heroTitleSize("Precipitevolissimevolmente")).toBe("min(9rem, calc(100cqi / 7.84))");
  });
});
