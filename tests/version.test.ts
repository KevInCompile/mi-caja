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

  it("formatAppVersion sin SHA", () => {
    expect(formatAppVersion("1.0.0", null)).toBe("v1.0.0");
    expect(formatAppVersion("1.0.0", "")).toBe("v1.0.0");
    expect(formatAppVersion("v1.0.0", null)).toBe("v1.0.0");
  });

  it("formatAppVersion con SHA (7 chars, minúsculas)", () => {
    expect(formatAppVersion("1.0.0", "A1B2C3D")).toBe("v1.0.0 · a1b2c3d");
    expect(formatAppVersion("1.0.0", "abcdef123456")).toBe(
      "v1.0.0 · abcdef1",
    );
  });

  it("AppVersion renderiza la etiqueta de versión", () => {
    const html = renderToStaticMarkup(createElement(AppVersion));
    expect(html).toContain(`v${packageJson.version}`);
    expect(html).toContain('data-testid="app-version"');
    expect(html).toContain("text-xs");
    expect(html).toContain("font-numeric");
    expect(html).toContain("text-muted-foreground");
  });

  it("AppVersion con tone sidebar usa text-sidebar-muted", () => {
    const html = renderToStaticMarkup(
      createElement(AppVersion, { tone: "sidebar" }),
    );
    expect(html).toContain("text-sidebar-muted");
    expect(html).not.toContain("text-muted-foreground");
  });
});
