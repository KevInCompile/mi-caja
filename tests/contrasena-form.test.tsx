/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContrasenaForm } from "../src/app/(app)/configuracion/contrasena-form";

const cambiarMock = vi.hoisted(() => vi.fn());

vi.mock("@/server/actions/contrasena", () => ({ cambiarContrasenaAction: cambiarMock }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const campo = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

function llenarYEnviar() {
  render(<ContrasenaForm />);
  fireEvent.change(campo("Contraseña actual"), { target: { value: "vieja-123" } });
  fireEvent.change(campo("Nueva contraseña"), { target: { value: "nueva-123" } });
  fireEvent.change(campo("Confirmar nueva contraseña"), { target: { value: "nueva-123" } });
  fireEvent.click(screen.getByRole("button", { name: "Cambiar contraseña" }));
}

describe("ContrasenaForm", () => {
  it("bloquea el botón mientras envía; al terminar vacía los campos", async () => {
    let terminar!: (v: unknown) => void;
    cambiarMock.mockReturnValue(new Promise((r) => (terminar = r)));
    llenarYEnviar();

    const boton = await screen.findByRole<HTMLButtonElement>("button", { name: "Cambiando…" });
    expect(boton.disabled).toBe(true);

    terminar({ ok: true, ts: 1 });
    await waitFor(() => expect(campo("Contraseña actual").value).toBe(""));
    expect(campo("Nueva contraseña").value).toBe("");
    expect(campo("Confirmar nueva contraseña").value).toBe("");
  });

  it("asocia el error al campo, lo enfoca y conserva lo escrito", async () => {
    cambiarMock.mockResolvedValue({
      ok: false,
      field: "actual",
      error: "La contraseña actual no es correcta",
      ts: 1,
    });
    llenarYEnviar();

    const alerta = await screen.findByRole("alert");
    const actual = campo("Contraseña actual");
    expect(alerta.textContent).toBe("La contraseña actual no es correcta");
    expect(actual.getAttribute("aria-invalid")).toBe("true");
    expect(actual.getAttribute("aria-describedby")).toBe(alerta.id);
    expect(document.activeElement).toBe(actual);
    expect(campo("Nueva contraseña").value).toBe("nueva-123");
  });
});
