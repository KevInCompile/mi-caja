/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ProveedoresView,
  type ProveedorView,
} from "../src/app/(app)/proveedores/proveedores-view";

const searchParamsState = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParamsState,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("../src/server/actions/proveedores", () => ({
  crearProveedorAction: vi.fn(),
  toggleProveedorAction: vi.fn(),
}));

afterEach(() => {
  cleanup();
  for (const key of [...searchParamsState.keys()]) {
    searchParamsState.delete(key);
  }
});

const PROVEEDORES: ProveedorView[] = [
  {
    id: "p1",
    nombre: "Postobón",
    activo: true,
    cantidadGastos: 4,
    totalPeriodo: 285000,
    gastosPeriodoCount: 2,
    pedidosPendientesCount: 1,
  },
  {
    id: "p2",
    nombre: "Alpina",
    activo: false,
    cantidadGastos: 0,
    totalPeriodo: 0,
    gastosPeriodoCount: 0,
    pedidosPendientesCount: 0,
  },
  {
    id: "p3",
    nombre: "Coca-Cola",
    activo: true,
    cantidadGastos: 1,
    totalPeriodo: 120000,
    gastosPeriodoCount: 1,
    pedidosPendientesCount: 0,
  },
];

describe("ProveedoresView", () => {
  it("muestra tarjetas con compras del periodo e inactivos", () => {
    render(<ProveedoresView proveedores={PROVEEDORES} />);

    expect(
      screen.getByRole("button", { name: "Ver detalle de Postobón" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Ver detalle de Alpina" }),
    ).toBeTruthy();
    expect(screen.getAllByText("Compras del periodo").length).toBe(3);
    expect(screen.getAllByText(/\$\s?0/).length).toBeGreaterThan(0);
    expect(screen.getByText("Inactivo")).toBeTruthy();
    expect(screen.getByText(/1 pedido pendiente/)).toBeTruthy();
  });

  it("filtra por nombre ignorando tildes", () => {
    render(<ProveedoresView proveedores={PROVEEDORES} />);

    fireEvent.change(screen.getByLabelText("Buscar proveedor por nombre"), {
      target: { value: "postobon" },
    });

    expect(
      screen.getByRole("button", { name: "Ver detalle de Postobón" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Ver detalle de Alpina" }),
    ).toBeNull();
  });

  it("abre el DetailSheet con enlace a gastos preservando el periodo", () => {
    searchParamsState.set("mes", "2026-09");
    render(<ProveedoresView proveedores={PROVEEDORES} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Ver detalle de Postobón" }),
    );

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Postobón" })).toBeTruthy();
    expect(within(dialog).getByText("Ver en gastos").getAttribute("href")).toBe(
      "/gastos?proveedores=p1&mes=2026-09",
    );
    expect(within(dialog).getByText("Ir a pedidos").getAttribute("href")).toBe(
      "/pedidos",
    );

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("preserva desde/hasta en el enlace a gastos cuando no hay mes", () => {
    searchParamsState.set("desde", "2026-09-01");
    searchParamsState.set("hasta", "2026-09-30");
    render(<ProveedoresView proveedores={PROVEEDORES} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Ver detalle de Postobón" }),
    );

    expect(
      within(screen.getByRole("dialog"))
        .getByText("Ver en gastos")
        .getAttribute("href"),
    ).toBe("/gastos?proveedores=p1&desde=2026-09-01&hasta=2026-09-30");
  });

  it("cierra el detalle si el proveedor desaparece de la lista viva", () => {
    const { rerender } = render(
      <ProveedoresView proveedores={PROVEEDORES} />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Ver detalle de Postobón" }),
    );
    expect(screen.getByRole("dialog")).toBeTruthy();

    rerender(
      <ProveedoresView
        proveedores={PROVEEDORES.filter((p) => p.id !== "p1")}
      />,
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Postobón" })).toBeNull();
  });

  it("abre el detalle con Enter", () => {
    render(<ProveedoresView proveedores={PROVEEDORES} />);
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Ver detalle de Coca-Cola" }),
      { key: "Enter" },
    );
    expect(
      within(screen.getByRole("dialog")).getByRole("heading", {
        name: "Coca-Cola",
      }),
    ).toBeTruthy();
  });
});
