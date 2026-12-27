import { describe, expect, it } from "vitest";
import { estadoVencimiento } from "../src/lib/avisos";
import { fromISODate, hoyBogotaUTC, toISODate } from "../src/lib/dates";

describe("hoyBogotaUTC", () => {
  it("a las 20:00 COT el día calendario sigue siendo el de Bogotá", () => {
    // 27/12/2026 20:00 America/Bogota = 28/12/2026 01:00 UTC
    const ahora = new Date("2026-12-28T01:00:00.000Z");
    const hoy = hoyBogotaUTC(ahora);
    expect(toISODate(hoy)).toBe("2026-12-27");
  });

  it("una deuda que vence el 27 no aparece vencida a las 20:00 COT", () => {
    const ahora = new Date("2026-12-28T01:00:00.000Z");
    const hoy = hoyBogotaUTC(ahora);
    const venceHoy = fromISODate("2026-12-27");
    expect(estadoVencimiento(venceHoy, hoy)).toBe("por-vencer");
    expect(estadoVencimiento(venceHoy, hoy)).not.toBe("vencida");
  });

  it("después de medianoche en Bogotá sí avanza el día", () => {
    // 28/12/2026 00:30 America/Bogota = 28/12/2026 05:30 UTC
    const ahora = new Date("2026-12-28T05:30:00.000Z");
    expect(toISODate(hoyBogotaUTC(ahora))).toBe("2026-12-28");
  });
});
