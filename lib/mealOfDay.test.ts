import { describe, it, expect } from "vitest";
import { mealOfDay } from "./mealOfDay";

describe("mealOfDay", () => {
  it("uses Rome time, not UTC", () => {
    // 12:30 UTC in winter = 13:30 in Rome
    expect(mealOfDay(new Date("2026-12-12T12:30:00Z"))).toBe("pranzo");
    // 17:30 UTC in winter = 18:30 in Rome
    expect(mealOfDay(new Date("2026-12-12T17:30:00Z"))).toBe("cena");
    // 16:30 UTC in summer (CEST) = 18:30 in Rome
    expect(mealOfDay(new Date("2026-07-12T16:30:00Z"))).toBe("cena");
  });

  it("covers every hour band", () => {
    const at = (h: number) => mealOfDay(new Date(`2026-12-12T${String((h + 23) % 24).padStart(2, "0")}:00:00Z`));
    expect(at(7)).toBe("colazione");
    expect(at(16)).toBe("merenda");
    expect(at(23)).toBe("spuntino");
    expect(at(2)).toBe("spuntino");
  });
});
