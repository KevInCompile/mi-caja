/**
 * Parsers de montos del cierre diario.
 *
 * Enteros no negativos acotados al `Int` de Postgres/Prisma. Aceptan el
 * formato COP del formulario ("100.000", "$180.000") y rechazan signos,
 * decimales, notación científica y overflow.
 */

/**
 * Tope de un `Int` firmado de Postgres/Prisma. Cualquier monto por encima
 * no cabe en la columna y se rechaza antes de tocar la base.
 */
export const MAX_DINERO_CIERRE = 2_147_483_647;

/**
 * Parsea un monto de cierre. Cadena vacía → 0 (campo requerido del form).
 * Inválido → `null`.
 */
export function parseMoneyString(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return 0;

  // Signos, exponente o cualquier cosa que no sea formato COP de enteros.
  if (/[eE+\-]/.test(trimmed)) return null;
  if (!/^\$?[\d.\s,]+$/.test(trimmed)) return null;

  // "12.5" / "12,50" son decimales (1–2 dígitos finales); "180.000" es miles.
  const compacto = trimmed.replace(/[\s$]/g, "");
  if (/[.,]\d{1,2}$/.test(compacto)) return null;

  const digitos = trimmed.replace(/[^0-9]/g, "");
  if (digitos === "") return 0;
  if (!/^\d+$/.test(digitos)) return null;
  // Int de Postgres: a lo sumo 10 dígitos (2_147_483_647).
  if (digitos.length > 10) return null;

  const n = Number(digitos);
  if (!Number.isInteger(n) || !Number.isSafeInteger(n)) return null;
  if (n < 0 || n > MAX_DINERO_CIERRE) return null;
  return n;
}

/**
 * Igual que `parseMoneyString`, pero la cadena vacía (o solo espacios) es
 * `null` — el conteo físico del cierre es opcional.
 * Inválido → `undefined` (para que el refine de zod falle).
 */
export function parseOptionalMoneyString(
  raw: string,
): number | null | undefined {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = parseMoneyString(trimmed);
  return n === null ? undefined : n;
}
