import { createHash } from "node:crypto";

/**
 * Identifica la contraseña vigente sin exponer su hash. Viaja en el JWT y se
 * compara con la fila del usuario: al cambiar la contraseña deja de coincidir
 * y las sesiones anteriores quedan inválidas.
 */
export function huellaDeClave(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("base64url");
}
