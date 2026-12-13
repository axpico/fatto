import { describe, it, expect } from "vitest";
import { resolveSlot, resolveTheme, THEME_INIT_SCRIPT } from "./theme";

describe("resolveTheme", () => {
  it("uses the stored preference when valid, regardless of OS setting", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
  });

  it("falls back to OS preference when nothing is stored", () => {
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(null, false)).toBe("light");
  });

  it("ignores invalid stored values", () => {
    expect(resolveTheme("system", true)).toBe("dark");
  });
});

describe("resolveSlot", () => {
  it("maps hours to slots at the boundaries", () => {
    expect(resolveSlot(5)).toBe("notte");
    expect(resolveSlot(6)).toBe("giorno");
    expect(resolveSlot(16)).toBe("giorno");
    expect(resolveSlot(17)).toBe("sera");
    expect(resolveSlot(20)).toBe("sera");
    expect(resolveSlot(21)).toBe("notte");
    expect(resolveSlot(0)).toBe("notte");
    expect(resolveSlot(23)).toBe("notte");
  });

  it("init script agrees with resolveSlot for every hour", () => {
    for (let h = 0; h < 24; h++) {
      const doc = { documentElement: { dataset: {} as Record<string, string> } };
      const fakeDate = class { getHours() { return h; } };
      new Function("localStorage", "window", "document", "Date", THEME_INIT_SCRIPT)(
        { getItem: () => "light" },
        { matchMedia: () => ({ matches: false }) },
        doc,
        fakeDate,
      );
      expect(doc.documentElement.dataset.slot).toBe(resolveSlot(h));
    }
  });
});
