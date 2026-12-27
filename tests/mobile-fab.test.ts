import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  MOBILE_FAB_CLASS,
  MOBILE_FAB_Z,
  MOBILE_TAB_BAR_Z,
} from "../src/lib/mobile-fab";

const ROOT = join(__dirname, "..");

const FAB_CONSUMERS = [
  "src/app/(app)/gastos/gastos-view.tsx",
  "src/app/(app)/retiros/retiros-view.tsx",
  "src/app/(app)/transferencia/transferencia-form.tsx",
  "src/app/(app)/deudas/deudas-view.tsx",
  "src/app/(app)/proveedores/proveedores-view.tsx",
  "src/app/(app)/pedidos/pedidos-view.tsx",
  "src/app/(app)/usuarios/usuarios-view.tsx",
  "src/app/(app)/cierre/cierre-view.tsx",
  "src/components/form-sheet.tsx",
] as const;

function leer(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

describe("MOBILE_FAB_CLASS", () => {
  it("queda por encima de la barra inferior en posición y en z-index", () => {
    expect(MOBILE_FAB_Z).toBeGreaterThan(MOBILE_TAB_BAR_Z);
    expect(MOBILE_FAB_CLASS).toContain(`z-${MOBILE_FAB_Z}`);
    expect(MOBILE_FAB_CLASS).toContain("bottom-24");
    expect(MOBILE_FAB_CLASS).toContain("md:hidden");
    expect(MOBILE_FAB_CLASS).not.toContain("bottom-6");
  });

  it("coincide con el z-index real de MobileTabBar", () => {
    const tabBar = leer("src/components/mobile-sidebar.tsx");
    expect(tabBar).toContain(`z-${MOBILE_TAB_BAR_Z}`);
    expect(tabBar).toMatch(/fixed inset-x-0 bottom-0/);
  });

  it("es la única posición de FAB en las pantallas que lo usan", () => {
    for (const rel of FAB_CONSUMERS) {
      const src = leer(rel);
      expect(src, rel).toContain("MOBILE_FAB_CLASS");
      expect(src, rel).not.toMatch(
        /fixed[^"'`\n]*bottom-6[^"'`\n]*z-30|fixed[^"'`\n]*z-30[^"'`\n]*bottom-6/,
      );
    }
  });
});
