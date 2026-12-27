import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppVersion } from "@/components/app-version";
import { APP_VERSION, BUILD_SHA, formatAppVersion } from "@/lib/version";

const packageJson = JSON.parse(
  readFileSync(
    fileURLToPath(new URL("../package.json", import.meta.url)),
    "utf8",
  ),
) as { version: string };

describe("version", () => {
  it("APP_VERSION coincide con package.json y es SemVer", () => {
    expect(APP_VERSION).toBe(packageJson.version);
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("BUILD_SHA es null cuando no hay SHA de Vercel", () => {
    expect(BUILD_SHA).toBeNull();
  });

  it("formatAppVersion solo muestra SemVer", () => {
    expect(formatAppVersion("1.0.0")).toBe("v1.0.0");
    expect(formatAppVersion("v1.0.0")).toBe("v1.0.0");
    expect(formatAppVersion("1.3.2")).toBe("v1.3.2");
  });

  it("formatAppVersion no incluye hash de commit", () => {
    const etiqueta = formatAppVersion("1.3.2");
    expect(etiqueta).toBe("v1.3.2");
    expect(etiqueta).not.toMatch(/·/);
    expect(etiqueta).not.toMatch(/[a-f0-9]{7}/i);
  });

  it("AppVersion renderiza vX.Y.Z sin commit", () => {
    const html = renderToStaticMarkup(createElement(AppVersion));
    expect(html).toContain(`v${packageJson.version}`);
    expect(html).toContain('data-testid="app-version"');
    expect(html).toContain("text-xs");
    expect(html).toContain("font-numeric");
    expect(html).toContain("text-muted-foreground");
    expect(html).not.toMatch(/·/);
    expect(html).not.toMatch(/Compilación/);
    // No debe pegar un SHA corto al lado de la versión
    expect(html).not.toMatch(
      new RegExp(`v${packageJson.version}\\s*·\\s*[a-f0-9]{7}`, "i"),
    );
  });

  it("AppVersion con tone sidebar usa text-sidebar-muted", () => {
    const html = renderToStaticMarkup(
      createElement(AppVersion, { tone: "sidebar" }),
    );
    expect(html).toContain("text-sidebar-muted");
    expect(html).not.toContain("text-muted-foreground");
  });
});
