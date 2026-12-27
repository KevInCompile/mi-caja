/**
 * Un pedido cuenta como pendiente si aún no está recibido ni cancelado.
 * `null` / vacío se trata como pendiente (igual que en la UI de Pedidos).
 */
export function esPedidoPendiente(estado: string | null | undefined): boolean {
  if (estado == null || !estado.trim()) return true;
  const texto = estado
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (texto.includes("recibid")) return false;
  if (texto.includes("cancel")) return false;
  return true;
}

/** Normaliza tildes y mayúsculas para buscar por nombre. */
export function normalizaBusqueda(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Enlace a /gastos filtrado por un proveedor, preservando el periodo activo
 * (`mes` manda sobre `desde`/`hasta`).
 */
export function hrefGastosProveedor(
  proveedorId: string,
  periodo: { mes?: string | null; desde?: string | null; hasta?: string | null },
): string {
  const q = new URLSearchParams();
  q.set("proveedores", proveedorId);
  if (periodo.mes) {
    q.set("mes", periodo.mes);
  } else {
    if (periodo.desde) q.set("desde", periodo.desde);
    if (periodo.hasta) q.set("hasta", periodo.hasta);
  }
  return `/gastos?${q.toString()}`;
}
