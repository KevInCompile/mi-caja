import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  NAV_SECTIONS,
  TABS_ADMIN,
  TABS_CAJERO,
  tabsMobileFor,
} from "../src/lib/nav";

const ROOT = join(import.meta.dirname, "..");

function leer(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

describe("tabsMobileFor", () => {
  it("da 4 destinos distintos para ADMIN", () => {
    expect(tabsMobileFor(true)).toEqual([
      { href: "/", label: "Balance" },
      { href: "/ingesta", label: "Foto" },
      { href: "/gastos", label: "Gastos" },
      { href: "/cierre", label: "Cierre" },
    ]);
    expect(TABS_ADMIN).toHaveLength(4);
  });

  it("da 4 destinos distintos para CAJERO, sin Balance", () => {
    expect(tabsMobileFor(false)).toEqual([
      { href: "/ingesta", label: "Foto" },
      { href: "/gastos", label: "Gastos" },
      { href: "/cierre", label: "Cierre" },
      { href: "/transferencia", label: "Transferencia" },
    ]);
    expect(TABS_CAJERO.map((t) => t.href)).not.toContain("/");
  });

  it("cada tab corresponde a una ruta del catálogo de navegación", () => {
    const hrefs = new Set(NAV_SECTIONS.flatMap((s) => s.items.map((i) => i.href)));
    for (const tab of [...TABS_ADMIN, ...TABS_CAJERO]) {
      expect(hrefs.has(tab.href), tab.href).toBe(true);
    }
  });
});

describe("navegación mobile", () => {
  it("el layout monta el hamburger y la barra de atajos", () => {
    const layout = leer("src/app/(app)/layout.tsx");
    expect(layout).toContain("<MobileMenuButton");
    expect(layout).toContain("<MobileTabBar");
  });

  it("el hamburger abre el sheet con la tienda, el menú y el cierre de sesión", () => {
    const mobile = leer("src/components/mobile-sidebar.tsx");
    const boton = mobile.match(
      /<button[\s\S]*?aria-label="Abrir menú"[\s\S]*?<\/button>/,
    )?.[0];
    expect(boton).toBeTruthy();
    expect(boton).toContain("size-11");
    expect(mobile).toContain("nombreTienda");
    expect(mobile).toContain("SidebarNav");
    expect(mobile).toContain('aria-label="Cerrar sesión"');
    expect(mobile).not.toMatch(/>\s*Menú\s*</);
  });

  it("el drawer móvil hace scroll en el nav y fija el pie de cerrar sesión", () => {
    const mobile = leer("src/components/mobile-sidebar.tsx");
    const sheet = mobile.match(
      /<SheetContent[\s\S]*?<\/SheetContent>/,
    )?.[0];
    expect(sheet).toBeTruthy();

    expect(sheet).toMatch(
      /className="[^"]*\bh-dvh\b[^"]*\bmax-h-dvh\b[^"]*\boverflow-hidden\b/,
    );
    expect(sheet).toMatch(/className="[^"]*\bgap-0\b/);
    expect(sheet).not.toMatch(
      /<SheetContent[^>]*className="[^"]*\boverflow-y-auto\b/,
    );

    expect(sheet).toMatch(
      /<SheetHeader[^>]*className="[^"]*\bshrink-0\b/,
    );
    expect(sheet).toMatch(
      /<SidebarNav[\s\S]*?className="[^"]*\bmin-h-0\b[^"]*\bflex-1\b[^"]*\boverflow-y-auto\b/,
    );

    const pieContenedor = sheet!.match(
      /<div className="[^"]*\bshrink-0\b[^"]*\bborder-t\b[^"]*"[^>]*>[\s\S]*?aria-label="Cerrar sesión"/,
    )?.[0];
    expect(pieContenedor).toBeTruthy();
    expect(pieContenedor).toContain("safe-area-inset-bottom");
  });

  it("el sidebar de escritorio también scrollea el nav sin aplastar el pie", () => {
    const layout = leer("src/app/(app)/layout.tsx");
    const aside = layout.match(/<aside[\s\S]*?<\/aside>/)?.[0];
    expect(aside).toBeTruthy();
    expect(aside).toContain("md:h-screen");
    expect(aside).toContain("md:flex");
    expect(aside).toMatch(
      /<SidebarNav[\s\S]*?className="[^"]*\bmin-h-0\b[^"]*\bflex-1\b[^"]*\boverflow-y-auto\b/,
    );
  });

  it("el sidebar ya no colapsa grupos ni oculta ítems", () => {
    const src = leer("src/components/sidebar-nav.tsx");
    expect(src).not.toContain("adminCerrado");
    expect(src).not.toContain("masAbierto");
    expect(src).not.toContain("Más opciones");
    expect(src).not.toContain("enMas");
    expect(src).toContain("min-h-11");
  });
});
