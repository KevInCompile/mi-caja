/** Controles internos de una fila que no deben abrir el detalle. */
const SELECTOR_INTERACTIVO =
  "button, a, input, select, textarea, label, [role='button'], [role='link'], [role='menuitem'], [role='checkbox'], [contenteditable='true']";

/** True si el evento nació en un control interactivo (o dentro de uno). */
export function esObjetivoInteractivo(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(SELECTOR_INTERACTIVO));
}

/** Teclas que activan una fila focuseable. */
export function esTeclaDeActivacion(key: string): boolean {
  return key === "Enter" || key === " ";
}
