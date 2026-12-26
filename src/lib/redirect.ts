/**
 * Sanitiza el parámetro `from` / `callbackUrl` de post-login.
 *
 * Solo acepta rutas relativas de la propia app que empiezan con `/` y no
 * con `//` ni `/\` (open redirect / protocol-relative). Cualquier otra
 * cosa (absoluta, vacía, con caracteres de control) cae en `"/"`.
 */
const RUTA_RELATIVA_SEGURA = /^\/(?!\/|\\)/;

export function sanitizarRutaRedirect(from: unknown): string {
  if (typeof from !== "string" || from.length === 0) return "/";
  if (from.length > 1024) return "/";
  // Rechaza control chars y NUL embebidos (evita smuggling en headers).
  for (let i = 0; i < from.length; i++) {
    const code = from.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return "/";
  }
  if (!RUTA_RELATIVA_SEGURA.test(from)) return "/";
  return from;
}
