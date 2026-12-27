import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Aviso } from "../src/lib/avisos";
import {
  avisosParaResolverHoy,
  etiquetaAccionAviso,
  ParaResolverHoy,
  tonoIconoAviso,
} from "../src/app/(app)/para-resolver-hoy";

const utc = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function aviso(parcial: Partial<Aviso> & Pick<Aviso, "clave" | "tipo">): Aviso {
  return {
    titulo: "Título",
    detalle: "Detalle",
    fecha: utc("2026-12-01"),
    href: "/cierre",
    leido: false,
    ...parcial,
  };
}

describe("tonoIconoAviso", () => {
  it("marca peligro en descuadre y deuda vencida", () => {
    expect(tonoIconoAviso("DESCUADRE")).toBe("peligro");
    expect(tonoIconoAviso("DEUDA_VENCIDA")).toBe("peligro");
  });

  it("marca pendiente en cierre abierto, borradores y deuda por vencer", () => {
    expect(tonoIconoAviso("CIERRE_ABIERTO")).toBe("pendiente");
    expect(tonoIconoAviso("BORRADORES")).toBe("pendiente");
    expect(tonoIconoAviso("DEUDA_POR_VENCER")).toBe("pendiente");
  });
});

describe("etiquetaAccionAviso", () => {
  it("elige la etiqueta contextual por tipo", () => {
    expect(etiquetaAccionAviso("DESCUADRE")).toBe("Ver cierre");
    expect(etiquetaAccionAviso("CIERRE_ABIERTO")).toBe("Ver cierre");
    expect(etiquetaAccionAviso("BORRADORES")).toBe("Revisar");
    expect(etiquetaAccionAviso("DEUDA_VENCIDA")).toBe("Ver deuda");
    expect(etiquetaAccionAviso("DEUDA_POR_VENCER")).toBe("Ver deuda");
  });
});

describe("avisosParaResolverHoy", () => {
  it("deja fuera los leídos y corta en 5", () => {
    const lista = [
      aviso({ clave: "a", tipo: "BORRADORES", leido: true }),
      aviso({ clave: "b", tipo: "DESCUADRE" }),
      aviso({ clave: "c", tipo: "CIERRE_ABIERTO" }),
      aviso({ clave: "d", tipo: "DEUDA_VENCIDA" }),
      aviso({ clave: "e", tipo: "DEUDA_POR_VENCER" }),
      aviso({ clave: "f", tipo: "BORRADORES" }),
      aviso({ clave: "g", tipo: "BORRADORES" }),
    ];
    expect(avisosParaResolverHoy(lista).map((a) => a.clave)).toEqual([
      "b",
      "c",
      "d",
      "e",
      "f",
    ]);
  });
});

describe("ParaResolverHoy", () => {
  it("muestra el estado vacío cuando no hay pendientes", () => {
    const html = renderToStaticMarkup(
      ParaResolverHoy({
        avisos: [aviso({ clave: "a", tipo: "BORRADORES", leido: true })],
      }),
    );
    expect(html).toContain("Para resolver hoy");
    expect(html).toContain("Todo al día");
    expect(html).toContain(
      "Su caja está al día. No hay pendientes por resolver hoy.",
    );
    expect(html).toContain("bg-success-soft");
  });

  it("lista pendientes con badge, tonos semánticos y acciones", () => {
    const html = renderToStaticMarkup(
      ParaResolverHoy({
        avisos: [
          aviso({
            clave: "DESCUADRE:1",
            tipo: "DESCUADRE",
            titulo: "Falta plata en la caja",
            detalle: "El último conteo no cuadra.",
            href: "/cierre",
          }),
          aviso({
            clave: "BORRADORES:2",
            tipo: "BORRADORES",
            titulo: "Foto sin confirmar",
            detalle: "Todavía no mueve su caja.",
            href: "/ingesta",
          }),
        ],
      }),
    );
    expect(html).toContain("2 pendientes");
    expect(html).toContain("Falta plata en la caja");
    expect(html).toContain("Foto sin confirmar");
    expect(html).toContain("Ver cierre");
    expect(html).toContain("Revisar");
    expect(html).toContain("bg-danger-soft");
    expect(html).toContain("bg-pending-soft");
    expect(html).toContain('href="/cierre"');
    expect(html).toContain('href="/ingesta"');
    expect(html).not.toMatch(/amber-|rose-|orange-/);
  });
});
