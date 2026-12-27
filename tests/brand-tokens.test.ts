import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const APP_DIR = join(ROOT, "src/app/(app)");
const AD_HOC =
  /(amber|rose|orange|pink|yellow|emerald|purple)-[a-z0-9/[\]%]+/g;

function leer(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

function archivosTsx(dir: string): string[] {
  const out: string[] = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    const st = statSync(ruta);
    if (st.isDirectory()) out.push(...archivosTsx(ruta));
    else if (nombre.endsWith(".tsx") || nombre.endsWith(".ts")) out.push(ruta);
  }
  return out;
}

describe("marca M. y tokens de color", () => {
  it("el layout y el menú mobile muestran el monograma", () => {
    const layout = leer("src/app/(app)/layout.tsx");
    const mobile = leer("src/components/mobile-sidebar.tsx");
    const marca = leer("src/components/brand-mark.tsx");

    expect(marca).toContain("bg-ink");
    expect(marca).toContain("text-ink-foreground");
    expect(marca).toContain("text-ink-accent");
    expect(marca).toContain("dark:border-sidebar-border");
    expect(marca).toContain("M<span");
    expect(layout).toContain("<BrandMark");
    expect(layout).toContain("La tienda, en orden.");
    expect(mobile).toContain("<BrandMark");
    expect(mobile).toContain("nombreTienda");
    expect(mobile).toContain("La tienda, en orden.");
  });

  it("no quedan colores Tailwind ad hoc en la app autenticada", () => {
    const hallazgos: string[] = [];
    for (const archivo of archivosTsx(APP_DIR)) {
      const texto = readFileSync(archivo, "utf8");
      const matches = texto.match(AD_HOC);
      if (matches?.length) {
        hallazgos.push(`${archivo}: ${matches.join(", ")}`);
      }
    }
    expect(hallazgos).toEqual([]);
  });
});
