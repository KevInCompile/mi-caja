import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { normalizarDiaCorte } from "@/lib/dates";
import { huellaCoincide, huellaDeClave } from "@/lib/huella-clave";
import { huellaDelJwt } from "@/lib/renovar-sesion";

export type AppRole = "ADMIN" | "CAJERO";

/**
 * Datos de sesión tomados de la base (no del JWT).
 *
 * El JWT puede quedar desactualizado si el admin desactiva al usuario o le
 * cambia el rol: por eso las lecturas y páginas críticas revalidan contra
 * la DB en cada request. No hace falta un `sessionVersion` en el schema —
 * esta revalidación (que incluye la huella de la contraseña) +
 * `session.maxAge` de 12 h cierran la ventana del JWT stale sin migración
 * en producción.
 */
export type SesionVigente = {
  userId: string;
  tiendaId: string;
  rol: AppRole;
};

type UsuarioVigente = {
  id: string;
  role: AppRole;
  nombre: string;
  email: string;
  activo: true;
  tiendaId: string;
};

export type CargaUsuario =
  | { estado: "ok"; user: UsuarioVigente }
  | { estado: "sin-sesion" }
  | { estado: "expirada" }
  | { estado: "inactiva" };

/** Ruta que borra la cookie de sesión y manda al login con el aviso. */
export const RUTA_INVALIDAR_SESION = "/api/auth/invalidar-sesion";

/**
 * Una sola consulta a la DB por request (cache de React). El JWT solo sirve
 * para saber *quién* dice ser; existencia, `activo`, rol y tienda salen de
 * la fila actual del usuario.
 *
 * Exportada para que `/login` y las APIs puedan decidir sin redirigir.
 */
export const cargarUsuarioVigente = cache(async (): Promise<CargaUsuario> => {
  const session = await auth();
  if (!session?.user?.id) return { estado: "sin-sesion" };

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      role: true,
      nombre: true,
      email: true,
      activo: true,
      tiendaId: true,
      passwordHash: true,
    },
  });

  if (!user) return { estado: "expirada" };
  if (!user.activo) return { estado: "inactiva" };
  if (!huellaCoincide(await huellaDelJwt(), huellaDeClave(user.passwordHash))) {
    return { estado: "expirada" };
  }

  return {
    estado: "ok",
    user: {
      id: user.id,
      role: user.role,
      nombre: user.nombre,
      email: user.email,
      activo: true,
      tiendaId: user.tiendaId,
    },
  };
});

function redirectInvalidarSesion(reason: "inactive" | "expired"): never {
  // No ir directo a /login: el JWT seguiría vivo y /login (si solo mirara
  // auth()) rebotaría a `/` → bucle. La ruta borra la cookie primero.
  redirect(`${RUTA_INVALIDAR_SESION}?reason=${reason}`);
}

/**
 * Revalida la sesión contra la DB. Rechaza JWT de usuarios borrados, con
 * `activo = false` o emitidos antes del último cambio de contraseña.
 * Devuelve `userId`, `tiendaId` y `rol` frescos de la DB.
 */
export async function requireSesionVigente(): Promise<SesionVigente> {
  const carga = await cargarUsuarioVigente();
  if (carga.estado === "sin-sesion") redirect("/login");
  if (carga.estado === "expirada") redirectInvalidarSesion("expired");
  if (carga.estado === "inactiva") redirectInvalidarSesion("inactive");
  return {
    userId: carga.user.id,
    tiendaId: carga.user.tiendaId,
    rol: carga.user.role,
  };
}

/**
 * Devuelve el user validado contra la DB, o redirige al login si la sesión
 * está stale (típicamente porque la DB se reseteó y los user IDs cambiaron).
 *
 * Usar en TODOS los server actions que mutan datos con `userId` como FK.
 */
export async function requireValidUser() {
  const carga = await cargarUsuarioVigente();
  if (carga.estado === "sin-sesion") redirect("/login");
  if (carga.estado === "expirada") redirectInvalidarSesion("expired");
  if (carga.estado === "inactiva") redirectInvalidarSesion("inactive");
  return carga.user;
}

export async function requireAdmin() {
  const user = await requireValidUser();
  if (user.role !== "ADMIN") {
    throw new Error("Solo el admin puede realizar esta acción.");
  }
  return user;
}

/**
 * Para páginas solo-ADMIN: revalida contra la DB y, si el rol vigente no es
 * ADMIN, manda a `/forbidden` (aunque el JWT todavía diga ADMIN).
 */
export async function requireAdminPage(): Promise<SesionVigente> {
  const sesion = await requireSesionVigente();
  if (sesion.rol !== "ADMIN") redirect("/forbidden");
  return sesion;
}

/**
 * Helper para obtener el tiendaId del user actual (de la DB, no del JWT).
 * Cacheado por request. Redirige si la sesión no está vigente.
 */
export const getTiendaId = cache(async (): Promise<string | null> => {
  const { tiendaId } = await requireSesionVigente();
  return tiendaId;
});

/**
 * Requiere que haya un tiendaId vigente en la DB. Redirige a /login si no.
 * Usar en server actions y pages que necesitan saber la tienda.
 */
export async function requireTiendaId(): Promise<string> {
  const { tiendaId } = await requireSesionVigente();
  return tiendaId;
}

/**
 * Requiere una tienda y devuelve su identificador junto con el día de corte
 * con el que se reinicia el período contable de esa tienda.
 *
 * El día de corte va entre 1 y 28: con 1 el período es el mes calendario,
 * con 15 va del 15 de un mes al 14 del siguiente.
 */
export async function requireTienda(): Promise<{
  id: string;
  nombre: string;
  diaCorte: number;
}> {
  const { tiendaId } = await requireSesionVigente();
  const tienda = await prisma.tienda.findUnique({
    where: { id: tiendaId },
    select: { id: true, nombre: true, diaCorte: true },
  });
  return {
    id: tiendaId,
    nombre: tienda?.nombre ?? "la tienda",
    diaCorte: normalizarDiaCorte(tienda?.diaCorte),
  };
}
