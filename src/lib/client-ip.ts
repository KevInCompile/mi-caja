import { headers } from "next/headers";

/**
 * Extrae la IP de un getter de headers (Request o `next/headers`).
 *
 * En Vercel / proxies llega por `x-forwarded-for` (primera IP) o
 * `x-real-ip`. Si no hay ninguna, usa `"unknown"` — el límite sigue
 * aplicando, solo que agrupado.
 */
export function ipDesdeHeaders(
  getHeader: (name: string) => string | null,
): string {
  const forwarded = getHeader("x-forwarded-for");
  if (forwarded) {
    const primera = forwarded.split(",")[0]?.trim();
    if (primera) return primera.slice(0, 128);
  }
  const real = getHeader("x-real-ip")?.trim();
  if (real) return real.slice(0, 128);
  return "unknown";
}

/** IP desde el `Request` de Auth.js (`authorize(credentials, request)`). */
export function ipDesdeRequest(request: Request | undefined): string {
  if (!request?.headers) return "unknown";
  return ipDesdeHeaders((name) => request.headers.get(name));
}

/** IP del cliente para rate limiting en server actions. */
export async function ipDelCliente(): Promise<string> {
  const h = await headers();
  return ipDesdeHeaders((name) => h.get(name));
}
