import { describe, expect, it } from "vitest";
import {
  ArrowUpRight,
  HandCoins,
  LayoutDashboard,
  ReceiptText,
  Wallet,
} from "lucide-react";
import {
  NAV_SECTIONS,
  RUTAS_CON_PERIODO,
  navItemForPathname,
  navItemsFor,
  muestraSelectorPeriodo,
} from "../src/lib/nav";

describe("NAV_SECTIONS", () => {
  it("organiza la navegación en cuatro grupos fijos", () => {
    expect(NAV_SECTIONS.map((s) => s.title)).toEqual([
      "Operación",
      "Control de caja",
      "Compras",
      "Mi tienda",
    ]);
  });

  it("marca Compras y Mi tienda como solo ADMIN", () => {
    expect(NAV_SECTIONS.find((s) => s.title === "Compras")?.adminOnly).toBe(
      true,
    );
    expect(NAV_SECTIONS.find((s) => s.title === "Mi tienda")?.adminOnly).toBe(
      true,
    );
  });

  it("mantiene el historial visible para cajero y retiros/deudas solo ADMIN", () => {
    const control = NAV_SECTIONS.find((s) => s.title === "Control de caja")!;
    const historial = control.items.find((i) => i.href === "/historial");
    const retiros = control.items.find((i) => i.href === "/retiros");
    const deudas = control.items.find((i) => i.href === "/deudas");
    expect(historial?.adminOnly).toBeFalsy();
    expect(retiros?.adminOnly).toBe(true);
    expect(deudas?.adminOnly).toBe(true);
    expect(deudas?.badge).toBe("deudas");
  });

  it("renombra Pedidos y no usa enMas", () => {
    const pedidos = NAV_SECTIONS.flatMap((s) => s.items).find(
      (i) => i.href === "/pedidos",
    );
    expect(pedidos?.label).toBe("Pedidos");
    for (const item of NAV_SECTIONS.flatMap((s) => s.items)) {
      expect(item).not.toHaveProperty("enMas");
    }
  });
});

describe("navItemsFor", () => {
  it("oculta Balance y secciones admin al cajero", () => {
    const hrefs = navItemsFor(NAV_SECTIONS, false).map((i) => i.href);
    expect(hrefs).toEqual([
      "/ingesta",
      "/gastos",
      "/cierre",
      "/transferencia",
      "/historial",
    ]);
  });

  it("incluye todo para ADMIN", () => {
    const hrefs = navItemsFor(NAV_SECTIONS, true).map((i) => i.href);
    expect(hrefs).toContain("/");
    expect(hrefs).toContain("/retiros");
    expect(hrefs).toContain("/proveedores");
    expect(hrefs).toContain("/usuarios");
  });
});

describe("navItemForPathname", () => {
  it("resuelve el icono de cada página de dinero y operación", () => {
    expect(navItemForPathname("/")?.icon).toBe(LayoutDashboard);
    expect(navItemForPathname("/cierre")?.icon).toBe(Wallet);
    expect(navItemForPathname("/transferencia")?.icon).toBe(ArrowUpRight);
    expect(navItemForPathname("/gastos")?.icon).toBe(ReceiptText);
    expect(navItemForPathname("/retiros")?.icon).toBe(HandCoins);
  });
});

describe("muestraSelectorPeriodo", () => {
  it("lo muestra únicamente en las páginas que filtran por período", () => {
    for (const pathname of [
      "/",
      "/cierre",
      "/transferencia",
      "/gastos",
      "/retiros",
      "/proveedores",
    ]) {
      expect(muestraSelectorPeriodo(pathname)).toBe(true);
    }

    for (const pathname of [
      "/pedidos",
      "/usuarios",
      "/configuracion",
    ]) {
      expect(muestraSelectorPeriodo(pathname)).toBe(false);
    }
  });
});

describe("RUTAS_CON_PERIODO", () => {
  it("incluye proveedores junto al resto de rutas con periodo", () => {
    expect(RUTAS_CON_PERIODO).toContain("/proveedores");
    expect([...RUTAS_CON_PERIODO]).toEqual([
      "/",
      "/cierre",
      "/transferencia",
      "/gastos",
      "/retiros",
      "/proveedores",
    ]);
  });
});
