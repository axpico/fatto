import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/lib/env", () => ({ env: {} }));

const { isAllowedRedirectUri, redirectUriMatches, publicOrigin } = await import("./clients");

describe("isAllowedRedirectUri", () => {
  it("allows https, loopback http and native app schemes", () => {
    expect(isAllowedRedirectUri("https://claude.ai/api/mcp/auth_callback")).toBe(true);
    expect(isAllowedRedirectUri("http://127.0.0.1:33418/callback")).toBe(true);
    expect(isAllowedRedirectUri("http://localhost/cb")).toBe(true);
    expect(isAllowedRedirectUri("cursor://anysphere.cursor-mcp/oauth/callback")).toBe(true);
  });
  it("rejects remote http, script schemes, fragments and junk", () => {
    expect(isAllowedRedirectUri("http://evil.com/cb")).toBe(false);
    expect(isAllowedRedirectUri("javascript:alert(1)")).toBe(false);
    expect(isAllowedRedirectUri("data:text/html,x")).toBe(false);
    expect(isAllowedRedirectUri("https://a.com/cb#x")).toBe(false);
    expect(isAllowedRedirectUri("not a url")).toBe(false);
  });
});

describe("redirectUriMatches", () => {
  it("needs an exact match, except the port on loopback", () => {
    expect(redirectUriMatches(["https://a.com/cb"], "https://a.com/cb")).toBe(true);
    expect(redirectUriMatches(["https://a.com/cb"], "https://a.com/cb2")).toBe(false);
    expect(redirectUriMatches(["https://a.com/cb"], "https://a.com:444/cb")).toBe(false);
    expect(redirectUriMatches(["http://127.0.0.1/cb"], "http://127.0.0.1:5555/cb")).toBe(true);
    expect(redirectUriMatches(["http://127.0.0.1/cb"], "http://127.0.0.1:5555/other")).toBe(false);
    expect(redirectUriMatches(["http://127.0.0.1/cb"], "http://localhost:5555/cb")).toBe(false);
  });
});

describe("publicOrigin", () => {
  it("uses the proxy headers when PUBLIC_URL is unset", () => {
    const req = new Request("http://app:3000/api/mcp", { headers: { "x-forwarded-host": "ricette.example.com", "x-forwarded-proto": "https" } });
    expect(publicOrigin(req)).toBe("https://ricette.example.com");
    expect(publicOrigin(new Request("http://localhost:3100/x"))).toBe("http://localhost:3100");
  });
});
