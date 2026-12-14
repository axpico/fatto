import { BoundedMap } from "@/lib/boundedCache";

// ponytail: contatore in-memory per chiave, single-instance — si azzera al riavvio del container e
// non è condiviso tra repliche. Sufficiente per un'app familiare a singolo processo; se mai
// diventasse multi-istanza, spostare su uno store condiviso (Redis).
type Entry = { count: number; resetAt: number };
// tetto alla memoria: chiavi per utente/IP, le più vecchie vengono scartate oltre il limite
const store = new BoundedMap<string, Entry>(10_000);

function getEntry(key: string, windowMs: number): Entry {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    const fresh = { count: 0, resetAt: now + windowMs };
    store.set(key, fresh);
    return fresh;
  }
  return entry;
}

export function isRateLimited(key: string, max: number, windowMs: number): boolean {
  return getEntry(key, windowMs).count >= max;
}

/** Seconds until the key's window resets (0 if there is no active window). */
export function retryAfterSeconds(key: string): number {
  const entry = store.get(key);
  return entry ? Math.max(0, Math.ceil((entry.resetAt - Date.now()) / 1000)) : 0;
}

export function recordAttempt(key: string, windowMs: number): void {
  getEntry(key, windowMs).count += 1;
}

export function clearRateLimit(key: string): void {
  store.delete(key);
}

const IMPORT_RATE_LIMIT = 6;
const IMPORT_RATE_WINDOW_MS = 5 * 60_000;

/** 429 pronta da restituire se l'utente ha superato il limite di importazioni AI, altrimenti registra il tentativo e torna null. */
export function checkImportRateLimit(userId: string): Response | null {
  const key = `import:${userId}`;
  if (isRateLimited(key, IMPORT_RATE_LIMIT, IMPORT_RATE_WINDOW_MS)) {
    return Response.json({ error: "Troppe importazioni, riprova tra qualche minuto." }, { status: 429 });
  }
  recordAttempt(key, IMPORT_RATE_WINDOW_MS);
  return null;
}

const TABLE_RATE_LIMIT = 20;
const TABLE_RATE_WINDOW_MS = 5 * 60_000;

/** True se l'utente ha superato il limite di tabelle AI, altrimenti registra il tentativo. Budget a
 * parte dalle importazioni: aprire la Tabella non deve consumarle. */
export function isTableRateLimited(userId: string): boolean {
  const key = `table:${userId}`;
  if (isRateLimited(key, TABLE_RATE_LIMIT, TABLE_RATE_WINDOW_MS)) return true;
  recordAttempt(key, TABLE_RATE_WINDOW_MS);
  return false;
}
