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
  it("mantiene avisos leídos vigentes y corta en 5", () => {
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
      "a",
      "b",
      "c",
      "d",
      "e",
    ]);
  });
});

describe("ParaResolverHoy", () => {
  it("muestra el estado vacío solo cuando no hay avisos vigentes", () => {
    const html = renderToStaticMarkup(ParaResolverHoy({ avisos: [] }));
    expect(html).toContain("Para resolver hoy");
    expect(html).toContain("Todo al día");
    expect(html).toContain(
      "Su caja está al día. No hay pendientes por resolver hoy.",
    );
    expect(html).toContain("bg-success-soft");
  });

  it("sigue mostrando un aviso leído mientras el hecho siga vigente", () => {
    const html = renderToStaticMarkup(
      ParaResolverHoy({
        avisos: [
          aviso({
            clave: "BORRADORES:1",
            tipo: "BORRADORES",
            titulo: "Foto sin confirmar del 26 dic",
            detalle: "Nada entra a la caja hasta que usted lo confirme.",
            href: "/ingesta",
            leido: true,
          }),
        ],
      }),
    );
    expect(html).toContain("1 pendiente");
    expect(html).toContain("Foto sin confirmar del 26 dic");
    expect(html).not.toContain("Todo al día");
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

  it("indica cuántos quedan fuera del tope de 5", () => {
    const lista = Array.from({ length: 7 }, (_, i) =>
      aviso({
        clave: `BORRADORES:${i}`,
        tipo: "BORRADORES",
        titulo: `Foto ${i}`,
      }),
    );
    const html = renderToStaticMarkup(ParaResolverHoy({ avisos: lista }));
    expect(html).toContain("7 pendientes");
    expect(html).toContain("Y 2 pendientes más en la campanita");
    expect(html).toContain("Foto 0");
    expect(html).toContain("Foto 4");
    expect(html).not.toContain("Foto 5");
  });
});
