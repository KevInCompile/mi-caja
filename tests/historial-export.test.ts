import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");

describe("exportación CSV en /historial", () => {
  it("el enlace usa archivo= (el parámetro que lee /api/exportar)", () => {
    const page = readFileSync(
      join(ROOT, "src/app/(app)/historial/page.tsx"),
      "utf8",
    );
    const route = readFileSync(
      join(ROOT, "src/app/api/exportar/route.ts"),
      "utf8",
    );

    expect(route).toContain('url.searchParams.get("archivo")');
    expect(page).toMatch(
      /\/api\/exportar\?archivo=gastos&desde=\$\{toISODate\(desde\)}&hasta=\$\{toISODate\(hasta\)}/,
    );
    expect(page).not.toMatch(/\/api\/exportar\?tipo=/);
  });
});
