/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DetailSheet } from "../src/components/detail-sheet";
import { StatusBadge } from "../src/components/status-badge";

afterEach(() => {
  cleanup();
});

describe("DetailSheet", () => {
  it("muestra título, monto, campos, nota y acciones", () => {
    render(
      <DetailSheet
        open
        onOpenChange={vi.fn()}
        title="Proveedor Norte"
        description="Lunes · 01/09"
        badge={<StatusBadge tono="info">Efectivo</StatusBadge>}
        monto="$ 120.000"
        fields={[
          { label: "Proveedor", value: "Proveedor Norte" },
          { label: "Anotó", value: "Ana" },
        ]}
        nota="Factura 442"
        actions={<button type="button">Eliminar</button>}
      />,
    );

    expect(screen.getByRole("heading", { name: "Proveedor Norte" })).toBeTruthy();
    expect(screen.getByText("Lunes · 01/09")).toBeTruthy();
    expect(screen.getByText("Efectivo")).toBeTruthy();
    expect(screen.getByText("$ 120.000")).toBeTruthy();
    expect(screen.getByText("Proveedor")).toBeTruthy();
    expect(screen.getByText("Anotó")).toBeTruthy();
    expect(screen.getByText("Ana")).toBeTruthy();
    expect(screen.getByText("Nota")).toBeTruthy();
    expect(screen.getByText("Factura 442")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Eliminar" })).toBeTruthy();
  });

  it("omite nota vacía y acciones ausentes", () => {
    render(
      <DetailSheet
        open
        onOpenChange={vi.fn()}
        title="Sin extras"
        fields={[{ label: "Fecha", value: "02/09" }]}
        nota="   "
      />,
    );

    expect(screen.queryByText("Nota")).toBeNull();
    expect(screen.queryByRole("button", { name: "Eliminar" })).toBeNull();
    expect(screen.getByText("02/09")).toBeTruthy();
  });
});
