import { NextResponse } from "next/server";

/**
 * Motivos permitidos al invalidar una sesión stale. Cualquier otro valor se
 * normaliza a `expired` (no se refleja en la URL de login un reason libre).
 */
export type RazonInvalidacion = "inactive" | "expired";

export function normalizarRazonInvalidacion(
  reason: string | null,
): RazonInvalidacion {
  return reason === "inactive" ? "inactive" : "expired";
}

/**
 * Nombres de cookie de sesión de Auth.js / NextAuth v5.
 * En HTTPS: `__Secure-authjs.session-token`; en HTTP (dev): sin prefijo.
 * JWTs grandes se parten en `.0`, `.1`, …
 */
export const NOMBRES_COOKIE_SESION = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
] as const;

/** Expira la cookie de sesión (y chunks) sobre una respuesta de redirect. */
export function expirarCookiesDeSesion(res: NextResponse): void {
  for (const base of NOMBRES_COOKIE_SESION) {
    const secure = base.startsWith("__Secure-");
    const opts = {
      httpOnly: true,
      path: "/",
      maxAge: 0,
      expires: new Date(0),
      sameSite: "lax" as const,
      ...(secure ? { secure: true as const } : {}),
    };
    res.cookies.set(base, "", opts);
    for (let i = 0; i < 5; i++) {
      res.cookies.set(`${base}.${i}`, "", opts);
    }
  }
}

export function urlLoginTrasInvalidar(
  origin: string,
  reason: RazonInvalidacion,
): URL {
  const dest = new URL("/login", origin);
  dest.searchParams.set(reason, "1");
  return dest;
}
