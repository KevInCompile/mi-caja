/** @vitest-environment jsdom */
import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CierreCards,
  estadoCierreDetalle,
  formatoDescuadreCompacto,
} from "../src/app/(app)/cierre/cierre-cards";
import { DetailSheet } from "../src/components/detail-sheet";
import { detallePorId } from "../src/lib/row-interaction";

vi.mock("@/server/actions/cierre", () => ({
  guardarCierreAction: vi.fn(async () => ({ ok: true, ts: 1 })),
  eliminarCierreAction: vi.fn(async () => {}),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

afterEach(() => {
  cleanup();
});

function fila(overrides: {
  id: string;
  fecha: string;
  descuadre?: number | null;
  efectivoAcumulado?: number;
  efectivoRealContado?: number | null;
  revisadoPor?: string | null;
  anotadoPor?: string | null;
  motivoDescuadre?: string | null;
}) {
  return {
    id: overrides.id,
    fecha: overrides.fecha,
    cajaApertura: 100000,
    cajaAperturaEsSugerida: false,
    cajaCierre: 200000,
    efectivoGuardado: 50000,
    efectivoRealContado: overrides.efectivoRealContado ?? 180000,
    motivoDescuadre: overrides.motivoDescuadre ?? null,
    revisadoPor: overrides.revisadoPor ?? null,
    gastosCaja: 0,
    gastosEfectivo: 0,
    gastosTransferencia: 0,
    totalGastos: 0,
    entradaEstimada: 0,
    retirosEfectivo: 0,
    retirosTransferencia: 0,
    transferenciaDia: 0,
    efectivoAcumulado: overrides.efectivoAcumulado ?? 200000,
    transferenciaAcumulado: 0,
    descuadre: overrides.descuadre === undefined ? -20000 : overrides.descuadre,
    totalVentaDelDia: 250000,
    anotadoPor: overrides.anotadoPor ?? "Ana",
  };
}

describe("formatoDescuadreCompacto", () => {
  it("marca faltante en danger con signo −", () => {
    const r = formatoDescuadreCompacto(-20000);
    expect(r.texto.startsWith("−")).toBe(true);
    expect(r.clase).toContain("text-danger");
    expect(r.clase).toContain("font-numeric");
  });

  it("marca cuadre en success", () => {
    const r = formatoDescuadreCompacto(0);
    expect(r.clase).toContain("text-success");
  });

  it("marca sobrante con signo +", () => {
    const r = formatoDescuadreCompacto(5000);
    expect(r.texto.startsWith("+")).toBe(true);
  });
});

describe("estadoCierreDetalle", () => {
  it("distingue cuadrado, descuadre y sin conteo", () => {
    expect(estadoCierreDetalle(0)).toBe("Cuadrado");
    expect(estadoCierreDetalle(-1)).toBe("Con descuadre");
    expect(estadoCierreDetalle(null)).toBe("Sin conteo");
  });
});

describe("Cierres anteriores · tabla compacta", () => {
  const rows = [
    fila({
      id: "2026-12-14",
      fecha: "2026-12-14T00:00:00.000Z",
      descuadre: 0,
      efectivoRealContado: 200000,
    }),
    fila({
      id: "2026-12-13",
      fecha: "2026-12-13T00:00:00.000Z",
      descuadre: -20000,
      revisadoPor: "Carlos",
      motivoDescuadre: "CONTEO",
    }),
    fila({
      id: "2026-12-12",
      fecha: "2026-12-12T00:00:00.000Z",
      descuadre: 0,
      efectivoRealContado: 150000,
      anotadoPor: "Ana",
    }),
  ];

  it("mantiene el destacado y lista anteriores en tabla compacta", () => {
    render(<CierreCards rows={rows} pendientes={[]} />);

    expect(screen.getByText("La caja del día")).toBeTruthy();
    expect(screen.getByText("Cierres anteriores")).toBeTruthy();
    expect(
      screen.getByText("Toque una fila para ver el motivo y el responsable"),
    ).toBeTruthy();

    const tabla = document.querySelector(
      '[data-slot="cierres-anteriores-tabla"]',
    );
    expect(tabla).toBeTruthy();
    expect(within(tabla as HTMLElement).getByText("Fecha / Revisión")).toBeTruthy();
    expect(within(tabla as HTMLElement).getByText("Esperado")).toBeTruthy();
    expect(within(tabla as HTMLElement).getByText("Contado")).toBeTruthy();
    expect(within(tabla as HTMLElement).getByText("Descuadre")).toBeTruthy();
    expect(within(tabla as HTMLElement).getByText("Carlos")).toBeTruthy();
  });

  it("abre el DetailSheet al tocar una fila y cierra al quitar el ítem", () => {
    function Harness({ items }: { items: typeof rows }) {
      return <CierreCards rows={items} pendientes={[]} />;
    }

    const { rerender } = render(<Harness items={rows} />);
    const filasAnterior = screen.getAllByLabelText(
      /Ver cierre del 13\/12\/2026/i,
    );
    fireEvent.click(filasAnterior[0]);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeTruthy();
    expect(within(dialog).getByText("Con descuadre")).toBeTruthy();
    expect(within(dialog).getByText("Efectivo esperado")).toBeTruthy();
    expect(within(dialog).getByText("Conteo físico")).toBeTruthy();
    expect(within(dialog).getByText("Revisado por")).toBeTruthy();
    expect(within(dialog).getByText("Motivo de descuadre")).toBeTruthy();
    expect(within(dialog).getByText("Error en el conteo")).toBeTruthy();

    rerender(
      <Harness
        items={rows.filter((r) => r.id !== "2026-12-13")}
      />,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("DetailSheet · cierre al remover de la lista viva", () => {
  it("deriva el detalle con detallePorId y se cierra solo", () => {
    type Item = { id: string; nombre: string };
    const inicial: Item[] = [
      { id: "a", nombre: "Uno" },
      { id: "b", nombre: "Dos" },
    ];

    function Harness({ items }: { items: Item[] }) {
      const [detalleId, setDetalleId] = useState<string | null>("a");
      const detalle = detallePorId(items, detalleId);
      return (
        <DetailSheet
          open={detalle != null}
          onOpenChange={(open) => {
            if (!open) setDetalleId(null);
          }}
          title={detalle?.nombre ?? ""}
          fields={
            detalle ? [{ label: "Nombre", value: detalle.nombre }] : []
          }
        />
      );
    }

    const { rerender } = render(<Harness items={inicial} />);
    expect(screen.getByRole("heading", { name: "Uno" })).toBeTruthy();

    rerender(<Harness items={inicial.filter((i) => i.id !== "a")} />);
    expect(screen.queryByRole("heading", { name: "Uno" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
