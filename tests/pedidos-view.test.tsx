/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PedidosView } from "../src/app/(app)/pedidos/pedidos-view";
import type { PedidoResumen } from "../src/lib/pedidos";
import {
  alternarEstadoPedidoAction,
  eliminarPedidoAction,
} from "@/server/actions/pedidos";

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
  vi.clearAllMocks();
});

const proveedores = [
  { id: "prov-1", nombre: "Norte" },
  { id: "prov-2", nombre: "Sur" },
];

const pedidosBase: PedidoResumen[] = [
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
  {
    id: "3",
    proveedorId: "prov-1",
    proveedor: "Norte",
    dia: "03/09",
    estado: "Cancelado",
    valor: 10000,
    nota: "No llegó",
  },
  {
    id: "4",
    proveedorId: "prov-2",
    proveedor: "Sur",
    dia: "04/09",
    estado: "Pedido",
    valor: 20000,
    nota: "En camino",
  },
];

describe("PedidosView filtros y estados heredados", () => {
  it("muestra el aviso informativo y filtra por texto", () => {
    render(
      <PedidosView
        pedidos={pedidosBase}
        proveedores={proveedores}
        total={80000}
      />,
    );

    expect(
      screen.getByText(
        "Marcar un pedido como recibido no genera un gasto ni una deuda.",
      ),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Buscar"), {
      target: { value: "arroz" },
    });
    expect(screen.queryByText("Gaseosas")).toBeNull();
    expect(screen.getByText("Arroz")).toBeTruthy();
  });

  it("muestra Cancelado tal cual y Pedido como pendiente alternable", () => {
    render(
      <PedidosView
        pedidos={pedidosBase}
        proveedores={proveedores}
        total={80000}
      />,
    );

    expect(screen.getByText("Cancelado")).toBeTruthy();
    expect(screen.getByText("Pedido")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: /Norte.*No llegó|No llegó.*Norte/i }),
    );
    expect(screen.getByRole("heading", { name: "Norte" })).toBeTruthy();
    expect(screen.queryByText("Marcar recibido")).toBeNull();
    expect(screen.queryByText("Volver a pendiente")).toBeNull();
    expect(screen.getByText("Eliminar")).toBeTruthy();

    fireEvent.keyDown(document.body, { key: "Escape" });
  });

  it("abre el detalle de Pedido con toggle disponible", () => {
    render(
      <PedidosView
        pedidos={pedidosBase}
        proveedores={proveedores}
        total={80000}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Sur.*En camino|En camino.*Sur/i }),
    );
    expect(screen.getByText("Marcar recibido")).toBeTruthy();
  });

  it("abre el detalle con teclado y deja el contenido accesible", () => {
    render(
      <PedidosView
        pedidos={pedidosBase}
        proveedores={proveedores}
        total={80000}
      />,
    );

    expect(screen.getAllByText("Revisar nota →").length).toBeGreaterThan(0);
    const tarjeta = screen.getByRole("button", {
      name: /Norte.*Gaseosas/i,
    });
    expect(tarjeta.getAttribute("aria-label")).toBeNull();
    fireEvent.keyDown(tarjeta, { key: "Enter" });
    expect(screen.getByRole("heading", { name: "Norte" })).toBeTruthy();
    expect(screen.getByText("Marcar recibido")).toBeTruthy();
  });
});

describe("PedidosView DetailSheet vivo", () => {
  it("cierra el sheet al eliminar", async () => {
    vi.mocked(eliminarPedidoAction).mockResolvedValue({
      ok: true,
      ts: Date.now(),
    });

    const { rerender } = render(
      <PedidosView
        pedidos={pedidosBase}
        proveedores={proveedores}
        total={80000}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Norte.*Gaseosas/i }),
    );
    expect(screen.getByText("Marcar recibido")).toBeTruthy();

    fireEvent.click(screen.getByText("Eliminar"));
    fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));

    await waitFor(() => {
      expect(eliminarPedidoAction).toHaveBeenCalled();
    });

    rerender(
      <PedidosView
        pedidos={pedidosBase.filter((p) => p.id !== "1")}
        proveedores={proveedores}
        total={30000}
      />,
    );

    await waitFor(() => {
      expect(screen.queryByText("Marcar recibido")).toBeNull();
    });
  });

  it("mantiene el sheet abierto al alternar con filtro pendiente activo", async () => {
    vi.mocked(alternarEstadoPedidoAction).mockResolvedValue({
      ok: true,
      ts: Date.now(),
    });

    const { rerender } = render(
      <PedidosView
        pedidos={pedidosBase}
        proveedores={proveedores}
        total={80000}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Norte.*Gaseosas/i }),
    );
    expect(screen.getByText("Marcar recibido")).toBeTruthy();

    fireEvent.click(screen.getByText("Marcar recibido"));
    await waitFor(() => {
      expect(alternarEstadoPedidoAction).toHaveBeenCalled();
    });

    const actualizados = pedidosBase.map((p) =>
      p.id === "1" ? { ...p, estado: "Recibido" } : p,
    );
    rerender(
      <PedidosView
        pedidos={actualizados}
        proveedores={proveedores}
        total={80000}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(
        screen.getByRole("button", { name: /Volver a pendiente/i }),
      ).toBeTruthy();
    });
  });
});
