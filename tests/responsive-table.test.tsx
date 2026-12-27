/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResponsiveTable } from "../src/components/responsive-table";

afterEach(() => {
  cleanup();
});

type Fila = { id: string; nombre: string };

const FILAS: Fila[] = [
  { id: "1", nombre: "Arroz" },
  { id: "2", nombre: "Aceite" },
];

function renderTabla(onRowClick?: (row: Fila) => void) {
  return render(
    <ResponsiveTable
      rows={FILAS}
      rowKey={(r) => r.id}
      onRowClick={onRowClick}
      rowLabel={(r) => `Ver ${r.nombre}`}
      columns={[
        {
          key: "nombre",
          header: "Nombre",
          cell: (r) => <span>{r.nombre}</span>,
        },
        {
          key: "acciones",
          header: "",
          cell: () => (
            <button type="button" aria-label="Eliminar">
              borrar
            </button>
          ),
        },
      ]}
    />,
  );
}

function primeraFilaDesktop() {
  const tablas = document.querySelectorAll('[data-slot="table"]');
  expect(tablas.length).toBeGreaterThan(0);
  const fila = tablas[0].querySelector("tbody tr");
  expect(fila).toBeTruthy();
  return fila as HTMLTableRowElement;
}

function primeraTarjetaMobile() {
  const cards = document.querySelectorAll(
    '[data-slot="responsive-cards"] [data-slot="card"]',
  );
  expect(cards.length).toBeGreaterThan(0);
  return cards[0] as HTMLElement;
}

describe("ResponsiveTable onRowClick", () => {
  it("dispara al hacer clic en la fila", () => {
    const onRowClick = vi.fn();
    renderTabla(onRowClick);

    fireEvent.click(within(primeraFilaDesktop()).getByText("Arroz"));
    expect(onRowClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).toHaveBeenCalledWith(FILAS[0]);
  });

  it("activa con Enter y Space", () => {
    const onRowClick = vi.fn();
    renderTabla(onRowClick);

    const fila = primeraFilaDesktop();
    fila.focus();

    fireEvent.keyDown(fila, { key: "Enter" });
    fireEvent.keyDown(fila, { key: " " });
    expect(onRowClick).toHaveBeenCalledTimes(2);
    expect(onRowClick).toHaveBeenNthCalledWith(1, FILAS[0]);
    expect(onRowClick).toHaveBeenNthCalledWith(2, FILAS[0]);
  });

  it("no dispara cuando el clic es sobre un botón interno", () => {
    const onRowClick = vi.fn();
    renderTabla(onRowClick);

    fireEvent.click(within(primeraFilaDesktop()).getByLabelText("Eliminar"));
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("no dispara teclas sobre un botón interno", () => {
    const onRowClick = vi.fn();
    renderTabla(onRowClick);

    const boton = within(primeraFilaDesktop()).getByLabelText("Eliminar");
    fireEvent.keyDown(boton, { key: "Enter" });
    fireEvent.keyDown(boton, { key: " " });
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("marca la fila como focuseable solo con onRowClick", () => {
    const { rerender } = renderTabla(vi.fn());
    const fila = primeraFilaDesktop();
    expect(fila.tabIndex).toBe(0);
    expect(fila.getAttribute("aria-label")).toBe("Ver Arroz");
    expect(fila.className).toContain("focus-visible:ring-2");

    rerender(
      <ResponsiveTable
        rows={FILAS}
        rowKey={(r) => r.id}
        columns={[
          {
            key: "nombre",
            header: "Nombre",
            cell: (r) => <span>{r.nombre}</span>,
          },
        ]}
      />,
    );
    expect(primeraFilaDesktop().tabIndex).toBe(-1);
  });

  it("dispara en la tarjeta mobile con clic y teclado", () => {
    const onRowClick = vi.fn();
    renderTabla(onRowClick);

    const card = primeraTarjetaMobile();
    expect(card.getAttribute("aria-label")).toBe("Ver Arroz");
    expect(card.className).toContain("focus-visible:ring-2");

    fireEvent.click(within(card).getByText("Arroz"));
    expect(onRowClick).toHaveBeenCalledWith(FILAS[0]);

    onRowClick.mockClear();
    fireEvent.keyDown(card, { key: "Enter" });
    fireEvent.keyDown(card, { key: " " });
    expect(onRowClick).toHaveBeenCalledTimes(2);

    onRowClick.mockClear();
    fireEvent.click(within(card).getByLabelText("Eliminar"));
    expect(onRowClick).not.toHaveBeenCalled();
  });
});
