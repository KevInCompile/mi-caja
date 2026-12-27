/** @vitest-environment jsdom */
import { describe, expect, it } from "vitest";
import {
  esObjetivoInteractivo,
  esTeclaDeActivacion,
} from "../src/lib/row-interaction";

describe("esTeclaDeActivacion", () => {
  it("acepta Enter y Space", () => {
    expect(esTeclaDeActivacion("Enter")).toBe(true);
    expect(esTeclaDeActivacion(" ")).toBe(true);
  });

  it("rechaza otras teclas", () => {
    expect(esTeclaDeActivacion("Escape")).toBe(false);
    expect(esTeclaDeActivacion("Tab")).toBe(false);
    expect(esTeclaDeActivacion("a")).toBe(false);
  });
});

describe("esObjetivoInteractivo", () => {
  it("detecta button, a e input", () => {
    const fila = document.createElement("div");
    fila.innerHTML = `
      <span data-cell>texto</span>
      <button type="button">borrar</button>
      <a href="/x">enlace</a>
      <input type="text" />
    `;
    document.body.appendChild(fila);

    expect(esObjetivoInteractivo(fila.querySelector("[data-cell]"))).toBe(
      false,
    );
    expect(esObjetivoInteractivo(fila.querySelector("button"))).toBe(true);
    expect(esObjetivoInteractivo(fila.querySelector("a"))).toBe(true);
    expect(esObjetivoInteractivo(fila.querySelector("input"))).toBe(true);

    const icono = document.createElement("svg");
    fila.querySelector("button")!.appendChild(icono);
    expect(esObjetivoInteractivo(icono)).toBe(true);

    fila.remove();
  });

  it("tolera targets nulos o no Element", () => {
    expect(esObjetivoInteractivo(null)).toBe(false);
    expect(esObjetivoInteractivo(document.createTextNode("x"))).toBe(false);
  });
});
