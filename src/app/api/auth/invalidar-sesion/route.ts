import { NextResponse } from "next/server";
import { signOut } from "@/auth";
import { cargarUsuarioVigente } from "@/lib/auth-guard";
import {
  expirarCookiesDeSesion,
  normalizarRazonInvalidacion,
  urlLoginTrasInvalidar,
} from "@/lib/invalidar-sesion";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/invalidar-sesion?reason=inactive|expired
 *
 * Borra la cookie de sesión (JWT stale de usuario desactivado o borrado) y
 * redirige a `/login` con el aviso correspondiente.
 *
 * Si el usuario sigue activo y vigente en la DB, NO toca las cookies: solo
 * redirige a `/`. Así un GET accidental (o un enlace viejo) no cierra la
 * sesión de alguien que todavía debería estar adentro.
 *
 * No usa el POST CSRF del cliente: `signOut({ redirect: false })` hace el
 * POST interno a Auth.js con `skipCSRFCheck`. Además se expiran las cookies
 * en la respuesta de redirect por si `signOut` no corre (tests / fallo).
 *
 * Fuera del matcher del proxy (`api/auth`), así no exige rol JWT.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);

  const carga = await cargarUsuarioVigente();
  if (carga.estado === "ok") {
    return NextResponse.redirect(new URL("/", url.origin));
  }

  const reason = normalizarRazonInvalidacion(url.searchParams.get("reason"));

  try {
    await signOut({ redirect: false });
  } catch {
    // Seguir igual: la expiración explícita de cookies basta para cortar el bucle.
  }

  const res = NextResponse.redirect(urlLoginTrasInvalidar(url.origin, reason));
  expirarCookiesDeSesion(res);
  return res;
}
