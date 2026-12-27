/** @vitest-environment jsdom */
import { useState } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DetailSheet } from "../src/components/detail-sheet";
import { StatusBadge } from "../src/components/status-badge";
import { detallePorId } from "../src/lib/row-interaction";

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

  it("se cierra solo cuando el ítem desaparece de la lista viva", () => {
    type Item = { id: string; nombre: string };
    const inicial: Item[] = [
      { id: "1", nombre: "Arroz" },
      { id: "2", nombre: "Aceite" },
    ];

    function Harness({ items }: { items: Item[] }) {
      const [detalleId, setDetalleId] = useState<string | null>("1");
      const detalle = detallePorId(items, detalleId);
      return (
        <DetailSheet
          open={detalle != null}
          onOpenChange={(open) => {
            if (!open) setDetalleId(null);
          }}
          title={detalle?.nombre ?? ""}
          fields={
            detalle
              ? [{ label: "Nombre", value: detalle.nombre }]
              : []
          }
        />
      );
    }

    const { rerender } = render(<Harness items={inicial} />);
    expect(screen.getByRole("heading", { name: "Arroz" })).toBeTruthy();

    rerender(<Harness items={inicial.filter((i) => i.id !== "1")} />);
    expect(screen.queryByRole("heading", { name: "Arroz" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
