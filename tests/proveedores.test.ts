import { describe, expect, it } from "vitest";
import {
  esPedidoPendiente,
  hrefGastosProveedor,
  normalizaBusqueda,
} from "../src/lib/proveedores";

describe("esPedidoPendiente", () => {
  it("trata null y vacío como pendientes", () => {
    expect(esPedidoPendiente(null)).toBe(true);
    expect(esPedidoPendiente(undefined)).toBe(true);
    expect(esPedidoPendiente("")).toBe(true);
    expect(esPedidoPendiente("   ")).toBe(true);
  });

  it("cuenta Pendiente y Pedido como pendientes", () => {
    expect(esPedidoPendiente("Pendiente")).toBe(true);
    expect(esPedidoPendiente("pendiente")).toBe(true);
    expect(esPedidoPendiente("Pedido")).toBe(true);
  });

  it("excluye Recibido y Cancelado (y variantes)", () => {
    expect(esPedidoPendiente("Recibido")).toBe(false);
    expect(esPedidoPendiente("recibido parcial")).toBe(false);
    expect(esPedidoPendiente("Cancelado")).toBe(false);
    expect(esPedidoPendiente("cancelado por el proveedor")).toBe(false);
  });
});

describe("hrefGastosProveedor", () => {
  it("usa proveedores= y preserva mes", () => {
    expect(hrefGastosProveedor("p1", { mes: "2026-09" })).toBe(
      "/gastos?proveedores=p1&mes=2026-09",
    );
  });

  it("preserva desde/hasta cuando no hay mes", () => {
    expect(
      hrefGastosProveedor("p1", {
        desde: "2026-09-01",
        hasta: "2026-09-30",
      }),
    ).toBe("/gastos?proveedores=p1&desde=2026-09-01&hasta=2026-09-30");
  });

  it("mes manda sobre desde/hasta", () => {
    expect(
      hrefGastosProveedor("p1", {
        mes: "2026-10",
        desde: "2026-09-01",
        hasta: "2026-09-30",
      }),
    ).toBe("/gastos?proveedores=p1&mes=2026-10");
  });
});

describe("normalizaBusqueda", () => {
  it("quita tildes y unifica mayúsculas", () => {
    expect(normalizaBusqueda("Postobón")).toBe("postobon");
    expect(normalizaBusqueda("postobon")).toBe("postobon");
  });
});
