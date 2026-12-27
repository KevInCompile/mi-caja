const SELECTOR_INTERACTIVO =
  "button, a, input, select, textarea, label, [role='button'], [role='link'], [role='menuitem'], [role='checkbox'], [contenteditable='true']";

export function esObjetivoInteractivo(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(SELECTOR_INTERACTIVO));
}

export function esTeclaDeActivacion(key: string): boolean {
  return key === "Enter" || key === " ";
}

/** Resuelve el ítem vivo de la lista; si ya no está, el detalle debe cerrarse. */
export function detallePorId<T extends { id: string }>(
  items: T[],
  id: string | null,
): T | null {
  if (!id) return null;
  return items.find((item) => item.id === id) ?? null;
}
