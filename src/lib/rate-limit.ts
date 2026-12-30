/**
 * Rate limiter en memoria, por proceso.
 *
 * Sirve para login, registro, cambio de contraseña y vinculación de Telegram en un solo nodo
 * (Vercel serverless / un worker). No es un candado distribuido: si hace
 * falta limitar entre instancias, hay que pasar a Redis/Upstash.
 *
 * Cada entrada caduca sola (`resetAt`). Además hay un tope de entradas
 * (`MAX_ENTRIES`) para que un atacante con IPs distintas no llene la
 * memoria: al pasar el tope se podan las vencidas y, si aún no alcanza,
 * se descarta la más vieja.
 */

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSec: number };

type Entry = {
  count: number;
  resetAt: number;
};

const MAX_ENTRIES = 10_000;

const store = new Map<string, Entry>();

/** Solo para tests: vacía el mapa entre casos. */
export function resetRateLimitStoreForTests(): void {
  store.clear();
}

/** Solo para tests: cuántas claves hay vivas (sin podar). */
export function sizeRateLimitStoreForTests(): number {
  return store.size;
}

function pruneExpired(now: number): void {
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) store.delete(key);
  }
}

function ensureCapacity(now: number): void {
  if (store.size < MAX_ENTRIES) return;
  pruneExpired(now);
  if (store.size < MAX_ENTRIES) return;

  // Sacamos la entrada que vence primero (la más vieja del mapa).
  let victimKey: string | null = null;
  let victimReset = Infinity;
  for (const [key, entry] of store) {
    if (entry.resetAt < victimReset) {
      victimReset = entry.resetAt;
      victimKey = key;
    }
  }
  if (victimKey) store.delete(victimKey);
}

/**
 * Registra un intento bajo `key`. Si el contador del intervalo supera
 * `max`, devuelve `ok: false` con los segundos que faltan para reintentar.
 */
export function checkRateLimit(
  key: string,
  max: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  if (max <= 0 || windowMs <= 0) {
    return { ok: false, retryAfterSec: 1 };
  }

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    ensureCapacity(now);
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: Math.max(0, max - 1) };
  }

  if (existing.count >= max) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000),
    );
    return { ok: false, retryAfterSec };
  }

  existing.count += 1;
  return { ok: true, remaining: Math.max(0, max - existing.count) };
}

/** Límites usados por la app (exportados para que los tests los compartan). */
export const LIMITES = {
  login: { max: 10, windowMs: 15 * 60_000 },
  registro: { max: 5, windowMs: 15 * 60_000 },
  cambiarContrasena: { max: 10, windowMs: 15 * 60_000 },
  vincularChat: { max: 10, windowMs: 15 * 60_000 },
} as const;
