import { headers } from "next/headers";

/**
 * IP del cliente para rate limiting en server actions.
 *
 * En Vercel / proxies llega por `x-forwarded-for` (primera IP) o
 * `x-real-ip`. Si no hay ninguna, usa `"unknown"` — el límite sigue
 * aplicando, solo que agrupado.
 */
export async function ipDelCliente(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    const primera = forwarded.split(",")[0]?.trim();
    if (primera) return primera.slice(0, 128);
  }
  const real = h.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 128);
  return "unknown";
}
