import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Identifica la contraseña vigente sin exponer su hash. Viaja solo en el JWT
 * y se compara con la fila del usuario: al cambiar la contraseña deja de
 * coincidir y las sesiones anteriores quedan inválidas.
 */
export function huellaDeClave(passwordHash: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET no definido");
  return createHmac("sha256", secret).update(passwordHash).digest("base64url");
}

export function huellaCoincide(
  recibida: string | undefined,
  esperada: string,
): boolean {
  if (!recibida) return false;
  const a = Buffer.from(recibida);
  const b = Buffer.from(esperada);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
