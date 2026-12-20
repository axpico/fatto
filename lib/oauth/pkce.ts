import { createHash, timingSafeEqual } from "node:crypto";

// RFC 7636: verifier is 43-128 chars of [A-Z a-z 0-9 - . _ ~]; only S256 is accepted (OAuth 2.1)
const VERIFIER_RE = /^[A-Za-z0-9\-._~]{43,128}$/;

export function s256(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function verifyPkce(verifier: string, challenge: string): boolean {
  if (!VERIFIER_RE.test(verifier)) return false;
  const a = Buffer.from(s256(verifier));
  const b = Buffer.from(challenge);
  return a.length === b.length && timingSafeEqual(a, b);
}
