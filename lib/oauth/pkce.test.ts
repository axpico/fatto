import { describe, it, expect } from "vitest";
import { s256, verifyPkce } from "./pkce";
import { normalizeScopes } from "./tokens";

describe("verifyPkce", () => {
  // RFC 7636 appendix B test vector
  const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
  it("accepts the RFC test vector", () => {
    expect(s256(verifier)).toBe(challenge);
    expect(verifyPkce(verifier, challenge)).toBe(true);
  });
  it("rejects a wrong or malformed verifier", () => {
    expect(verifyPkce(verifier.replace("d", "e"), challenge)).toBe(false);
    expect(verifyPkce("short", s256("short"))).toBe(false);
  });
});

describe("normalizeScopes", () => {
  it("drops unknown scopes and implies read from write", () => {
    expect(normalizeScopes("fatto:write admin")).toEqual(["fatto:read", "fatto:write"]);
    expect(normalizeScopes(["fatto:read"])).toEqual(["fatto:read"]);
    expect(normalizeScopes(null)).toEqual([]);
  });
});
