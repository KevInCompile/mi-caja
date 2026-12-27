import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  etiquetaEstadoPedido,
  esPedidoRecibido,
  filtraPedidos,
  siguienteEstadoPedido,
  validaPedido,
  type PedidoResumen,
} from "../src/lib/pedidos";

const pedido = (
  overrides: Partial<PedidoResumen> & { id: string },
): PedidoResumen => ({
  proveedorId: "prov-1",
  proveedor: "Distribuidora Norte",
  dia: "15/09",
  estado: "Pendiente",
  valor: 100000,
  nota: "Cajas de gaseosa",
  ...overrides,
});

describe("validaPedido", () => {
  it("acepta una nota válida", () => {
    const r = validaPedido({
      proveedorId: "prov-1",
      dia: " 15/09 ",
      valor: "150.000",
      nota: "  Pedido del jueves  ",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.proveedorId).toBe("prov-1");
    expect(r.data.dia).toBe("15/09");
    expect(r.data.valor).toBe(150000);
    expect(r.data.nota).toBe("Pedido del jueves");
  });

  it("acepta valor 0", () => {
    const r = validaPedido({
      proveedorId: "prov-1",
      dia: "Lunes",
      valor: "0",
      nota: "Sin valor todavía",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.valor).toBe(0);
  });

  it("rechaza proveedor vacío", () => {
    const r = validaPedido({
      proveedorId: "  ",
      dia: "15/09",
      valor: "0",
      nota: "Algo",
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("proveedorId");
  });

  it("rechaza día vacío", () => {
    const r = validaPedido({
      proveedorId: "prov-1",
      dia: "   ",
      valor: "0",
      nota: "Algo",
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("dia");
  });

  it("rechaza nota vacía o solo espacios", () => {
    const r = validaPedido({
      proveedorId: "prov-1",
      dia: "15/09",
      valor: "0",
      nota: "   ",
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("nota");
  });

  it("rechaza nota de más de 500 caracteres", () => {
    const r = validaPedido({
      proveedorId: "prov-1",
      dia: "15/09",
      valor: "0",
      nota: "x".repeat(501),
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("nota");
  });

  it("rechaza valor negativo", () => {
    const r = validaPedido({
      proveedorId: "prov-1",
      dia: "15/09",
      valor: "-10",
      nota: "Algo",
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("valor");
  });
});

describe("estado de pedido", () => {
  it("detecta recibido con variantes", () => {
    expect(esPedidoRecibido("Recibido")).toBe(true);
    expect(esPedidoRecibido("recibido")).toBe(true);
    expect(esPedidoRecibido("Pendiente")).toBe(false);
    expect(esPedidoRecibido(null)).toBe(false);
  });

  it("alterna Pendiente ↔ Recibido", () => {
    expect(siguienteEstadoPedido("Pendiente")).toBe("Recibido");
    expect(siguienteEstadoPedido("Recibido")).toBe("Pendiente");
    expect(siguienteEstadoPedido(null)).toBe("Recibido");
    expect(etiquetaEstadoPedido(null)).toBe("Pendiente");
  });
});

describe("filtraPedidos", () => {
  const lista = [
    pedido({ id: "1", proveedor: "Norte", nota: "gaseosa", estado: "Pendiente" }),
    pedido({
      id: "2",
      proveedorId: "prov-2",
      proveedor: "Sur",
      nota: "arroz",
      estado: "Recibido",
    }),
    pedido({
      id: "3",
      proveedorId: "prov-2",
      proveedor: "Sur",
      nota: "aceite",
      estado: null,
    }),
  ];

  it("filtra por texto en proveedor o nota", () => {
    expect(filtraPedidos(lista, { q: "gase" }).map((p) => p.id)).toEqual(["1"]);
    expect(filtraPedidos(lista, { q: "sur" }).map((p) => p.id)).toEqual([
      "2",
      "3",
    ]);
  });

  it("filtra por estado", () => {
    expect(filtraPedidos(lista, { estado: "recibido" }).map((p) => p.id)).toEqual([
      "2",
    ]);
    expect(
      filtraPedidos(lista, { estado: "pendiente" }).map((p) => p.id),
    ).toEqual(["1", "3"]);
  });

  it("filtra por proveedor", () => {
    expect(
      filtraPedidos(lista, { proveedorId: "prov-2" }).map((p) => p.id),
    ).toEqual(["2", "3"]);
  });
});

const requireAdminMock = vi.hoisted(() => vi.fn());
const requireTiendaIdMock = vi.hoisted(() => vi.fn());
const proveedorFindFirst = vi.hoisted(() => vi.fn());
const pedidoCreate = vi.hoisted(() => vi.fn());
const pedidoFindFirst = vi.hoisted(() => vi.fn());
const pedidoUpdateMany = vi.hoisted(() => vi.fn());
const pedidoDeleteMany = vi.hoisted(() => vi.fn());
const revalidatePathMock = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock("@/lib/auth-guard", () => ({
  requireAdmin: (...args: unknown[]) => requireAdminMock(...args),
  requireTiendaId: (...args: unknown[]) => requireTiendaIdMock(...args),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    proveedor: {
      findFirst: (...args: unknown[]) => proveedorFindFirst(...args),
    },
    pedidoNota: {
      create: (...args: unknown[]) => pedidoCreate(...args),
      findFirst: (...args: unknown[]) => pedidoFindFirst(...args),
      updateMany: (...args: unknown[]) => pedidoUpdateMany(...args),
      deleteMany: (...args: unknown[]) => pedidoDeleteMany(...args),
    },
  },
}));

describe("acciones de pedidos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ id: "admin-1", role: "ADMIN" });
    requireTiendaIdMock.mockResolvedValue("tienda-a");
    revalidatePathMock.mockReset();
  });

  it("rechaza a un CAJERO", async () => {
    requireAdminMock.mockRejectedValue(
      new Error("Solo el admin puede realizar esta acción."),
    );
    const { crearPedidoAction } = await import("@/server/actions/pedidos");
    const fd = new FormData();
    fd.append("proveedorId", "prov-1");
    fd.append("dia", "15/09");
    fd.append("valor", "0");
    fd.append("nota", "Algo");
    await expect(crearPedidoAction({ ok: true, ts: 0 }, fd)).rejects.toThrow(
      /admin/i,
    );
    expect(pedidoCreate).not.toHaveBeenCalled();
  });

  it("valida con Zod antes de escribir", async () => {
    const { crearPedidoAction } = await import("@/server/actions/pedidos");
    const fd = new FormData();
    fd.append("proveedorId", "prov-1");
    fd.append("dia", "15/09");
    fd.append("valor", "0");
    fd.append("nota", "");
    const r = await crearPedidoAction({ ok: true, ts: 0 }, fd);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.field).toBe("nota");
    expect(pedidoCreate).not.toHaveBeenCalled();
  });

  it("anti-IDOR: proveedor de otra tienda o inactivo", async () => {
    proveedorFindFirst.mockResolvedValue(null);
    const { crearPedidoAction } = await import("@/server/actions/pedidos");
    const fd = new FormData();
    fd.append("proveedorId", "prov-ajeno");
    fd.append("dia", "15/09");
    fd.append("valor", "1000");
    fd.append("nota", "Pedido ajeno");
    const r = await crearPedidoAction({ ok: true, ts: 0 }, fd);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.field).toBe("proveedorId");
    expect(proveedorFindFirst).toHaveBeenCalledWith({
      where: { id: "prov-ajeno", tiendaId: "tienda-a", activo: true },
      select: { id: true },
    });
    expect(pedidoCreate).not.toHaveBeenCalled();
  });

  it("crea un pedido pendiente", async () => {
    proveedorFindFirst.mockResolvedValue({ id: "prov-1" });
    pedidoCreate.mockResolvedValue({ id: "ped-1" });
    const { crearPedidoAction } = await import("@/server/actions/pedidos");
    const fd = new FormData();
    fd.append("proveedorId", "prov-1");
    fd.append("dia", "15/09");
    fd.append("valor", "25000");
    fd.append("nota", "Cajas");
    const r = await crearPedidoAction({ ok: true, ts: 0 }, fd);
    expect(r.ok).toBe(true);
    expect(pedidoCreate).toHaveBeenCalledWith({
      data: {
        proveedorId: "prov-1",
        dia: "15/09",
        valor: 25000,
        nota: "Cajas",
        estado: "Pendiente",
        tiendaId: "tienda-a",
      },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/pedidos");
  });

  it("anti-IDOR: no alterna un id de otra tienda", async () => {
    pedidoFindFirst.mockResolvedValue(null);
    const { alternarEstadoPedidoAction } = await import(
      "@/server/actions/pedidos"
    );
    const fd = new FormData();
    fd.append("id", "ped-ajeno");
    const r = await alternarEstadoPedidoAction(fd);
    expect(r.ok).toBe(false);
    expect(pedidoFindFirst).toHaveBeenCalledWith({
      where: { id: "ped-ajeno", tiendaId: "tienda-a" },
      select: { id: true, estado: true },
    });
    expect(pedidoUpdateMany).not.toHaveBeenCalled();
  });

  it("alterna el estado acotado por tienda", async () => {
    pedidoFindFirst.mockResolvedValue({ id: "ped-1", estado: "Pendiente" });
    pedidoUpdateMany.mockResolvedValue({ count: 1 });
    const { alternarEstadoPedidoAction } = await import(
      "@/server/actions/pedidos"
    );
    const fd = new FormData();
    fd.append("id", "ped-1");
    const r = await alternarEstadoPedidoAction(fd);
    expect(r.ok).toBe(true);
    expect(pedidoUpdateMany).toHaveBeenCalledWith({
      where: { id: "ped-1", tiendaId: "tienda-a" },
      data: { estado: "Recibido" },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/pedidos");
  });

  it("anti-IDOR: deleteMany por tienda y count === 0", async () => {
    pedidoDeleteMany.mockResolvedValue({ count: 0 });
    const { eliminarPedidoAction } = await import("@/server/actions/pedidos");
    const fd = new FormData();
    fd.append("id", "ped-ajeno");
    const r = await eliminarPedidoAction(fd);
    expect(r.ok).toBe(false);
    expect(pedidoDeleteMany).toHaveBeenCalledWith({
      where: { id: "ped-ajeno", tiendaId: "tienda-a" },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("elimina un pedido de la tienda", async () => {
    pedidoDeleteMany.mockResolvedValue({ count: 1 });
    const { eliminarPedidoAction } = await import("@/server/actions/pedidos");
    const fd = new FormData();
    fd.append("id", "ped-1");
    const r = await eliminarPedidoAction(fd);
    expect(r.ok).toBe(true);
    expect(revalidatePathMock).toHaveBeenCalledWith("/pedidos");
  });
});
