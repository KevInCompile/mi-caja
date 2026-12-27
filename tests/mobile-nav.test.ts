import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");

function leer(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

describe("navegación mobile", () => {
  it("la barra inferior solo tiene 4 atajos y ya no muestra Menú", () => {
    const src = leer("src/components/mobile-sidebar.tsx");
    expect(src).toContain("grid-cols-4");
    expect(src).not.toMatch(/>\s*Menú\s*</);
    expect(src).toContain('label: "Foto"');
    expect(src).toContain('href: "/transferencia"');
    expect(src).toMatch(/TABS_ADMIN[\s\S]*?href: "\/"/);
    expect(src).toMatch(/TABS_CAJERO[\s\S]*?href: "\/transferencia"/);
  });

  it("el layout abre el menú con un hamburger de 44×44 a la izquierda", () => {
    const layout = leer("src/app/(app)/layout.tsx");
    const mobile = leer("src/components/mobile-sidebar.tsx");
    expect(layout).toContain("MobileMenuButton");
    expect(mobile).toContain('aria-label="Abrir menú"');
    expect(mobile).toContain("size-11");
    expect(mobile).toContain("SidebarNav");
    expect(mobile).toContain("nombreTienda");
    expect(mobile).toContain("Cerrar sesión");
  });

  it("el sidebar ya no colapsa Administración ni Más opciones", () => {
    const src = leer("src/components/sidebar-nav.tsx");
    expect(src).not.toContain("adminCerrado");
    expect(src).not.toContain("masAbierto");
    expect(src).not.toContain("Más opciones");
    expect(src).not.toContain("enMas");
    expect(src).toContain("tracking-[0.16em]");
  });
});
