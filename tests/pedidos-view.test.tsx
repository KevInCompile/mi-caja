/** @vitest-environment jsdom */
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PedidosView } from "../src/app/(app)/pedidos/pedidos-view";
import { DetailSheet } from "../src/components/detail-sheet";
import { detallePorId } from "../src/lib/row-interaction";
import type { PedidoResumen } from "../src/lib/pedidos";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

vi.mock("@/server/actions/pedidos", () => ({
  crearPedidoAction: vi.fn(async () => ({ ok: true, ts: Date.now() })),
  alternarEstadoPedidoAction: vi.fn(async () => ({ ok: true, ts: Date.now() })),
  eliminarPedidoAction: vi.fn(async () => ({ ok: true, ts: Date.now() })),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

afterEach(() => {
  cleanup();
});

const proveedores = [
  { id: "prov-1", nombre: "Norte" },
  { id: "prov-2", nombre: "Sur" },
];

const pedidos: PedidoResumen[] = [
  {
    id: "1",
    proveedorId: "prov-1",
    proveedor: "Norte",
    dia: "01/09",
    estado: "Pendiente",
    valor: 50000,
    nota: "Gaseosas",
  },
  {
    id: "2",
    proveedorId: "prov-2",
    proveedor: "Sur",
    dia: "02/09",
    estado: "Recibido",
    valor: 0,
    nota: "Arroz",
  },
];

describe("PedidosView filtros", () => {
  it("muestra el aviso informativo y filtra por texto", () => {
    render(
      <PedidosView pedidos={pedidos} proveedores={proveedores} total={50000} />,
    );

    expect(
      screen.getByText(
        "Marcar un pedido como recibido no genera un gasto ni una deuda.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Norte")).toBeTruthy();
    expect(screen.getByText("Sur")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Buscar"), {
      target: { value: "arroz" },
    });
    expect(screen.queryByText("Gaseosas")).toBeNull();
    expect(screen.getByText("Arroz")).toBeTruthy();
  });

  it("abre el detalle con teclado y muestra Revisar nota", () => {
    render(
      <PedidosView pedidos={pedidos} proveedores={proveedores} total={50000} />,
    );

    expect(screen.getAllByText("Revisar nota →").length).toBeGreaterThan(0);
    const tarjeta = screen.getByRole("button", {
      name: "Revisar nota de Norte",
    });
    fireEvent.keyDown(tarjeta, { key: "Enter" });
    expect(screen.getByRole("heading", { name: "Norte" })).toBeTruthy();
    expect(screen.getByText("Marcar recibido")).toBeTruthy();
  });
});

describe("DetailSheet con lista viva de pedidos", () => {
  it("se cierra solo cuando el pedido desaparece", () => {
    function Harness({ items }: { items: PedidoResumen[] }) {
      const [detalleId, setDetalleId] = useState<string | null>("1");
      const detalle = detallePorId(items, detalleId);
      return (
        <DetailSheet
          open={detalle != null}
          onOpenChange={(open) => {
            if (!open) setDetalleId(null);
          }}
          title={detalle?.proveedor ?? ""}
          fields={
            detalle ? [{ label: "Nota", value: detalle.nota ?? "" }] : []
          }
        />
      );
    }

    const { rerender } = render(<Harness items={pedidos} />);
    expect(screen.getByRole("heading", { name: "Norte" })).toBeTruthy();

    rerender(<Harness items={pedidos.filter((p) => p.id !== "1")} />);
    expect(screen.queryByRole("heading", { name: "Norte" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
