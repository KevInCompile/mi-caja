/**
 * ¿La celda puede interpretarse como fórmula de hoja de cálculo?
 *
 * Excel / LibreOffice ejecutan celdas que empiezan con `= + - @`, y también
 * con tab o retorno de carro (a veces tras espacios). Los números tipados
 * (`typeof number`) no pasan por acá: se serializan tal cual.
 */
function esFormulaInyectable(texto: string): boolean {
  if (!texto) return false;
  if (/^[\t\r]/.test(texto)) return true;
  const sinEspacios = texto.replace(/^ +/, "");
  return /^[=+\-@\t\r]/.test(sinEspacios);
}

/**
 * Escapa una celda CSV (separador `;`).
 *
 * Los strings que parecen fórmulas se prefijan con `'` para que la hoja los
 * trate como texto. Los `number` (incluidos negativos, p. ej. el descuadre)
 * se dejan sin prefijo para no romper el formato numérico esperado.
 */
export function celdaCsv(valor: string | number | null | undefined): string {
  if (valor == null) return "";
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) return "";
    return String(valor);
  }

  let texto = String(valor);
  if (esFormulaInyectable(texto)) {
    texto = `'${texto}`;
  }
  if (/[";\r\n]/.test(texto)) return `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

export function filaCsv(
  celdas: Array<string | number | null | undefined>,
): string {
  return celdas.map(celdaCsv).join(";");
}

/** CSV con separador `;` y BOM, para que Excel en español abra los acentos. */
export function documentoCsv(
  filas: Array<Array<string | number | null | undefined>>,
): string {
  return `\uFEFF${filas.map(filaCsv).join("\r\n")}\r\n`;
}
