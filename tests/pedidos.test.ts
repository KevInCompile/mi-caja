import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  esEstadoPedidoAlternable,
  esPedidoPendiente,
  esPedidoRecibido,
  etiquetaEstadoPedido,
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

  it("rechaza decimales y texto en valor (parseMoneyString)", () => {
    const decimal = validaPedido({
      proveedorId: "prov-1",
      dia: "15/09",
      valor: "12.5",
      nota: "Algo",
    });
    expect(decimal.ok).toBe(false);
    if (!decimal.ok) expect(decimal.campo).toBe("valor");

    const texto = validaPedido({
      proveedorId: "prov-1",
      dia: "15/09",
      valor: "abc",
      nota: "Algo",
    });
    expect(texto.ok).toBe(false);
    if (!texto.ok) expect(texto.campo).toBe("valor");
  });

  it("rechaza proveedor vacío o demasiado largo", () => {
    const vacio = validaPedido({
      proveedorId: "  ",
      dia: "15/09",
      valor: "0",
      nota: "Algo",
    });
    expect(vacio.ok).toBe(false);
    if (!vacio.ok) expect(vacio.campo).toBe("proveedorId");

    const largo = validaPedido({
      proveedorId: "p".repeat(65),
      dia: "15/09",
      valor: "0",
      nota: "Algo",
    });
    expect(largo.ok).toBe(false);
    if (!largo.ok) expect(largo.campo).toBe("proveedorId");
  });

  it("rechaza \\u0000 en campos de texto", () => {
    const dia = validaPedido({
      proveedorId: "prov-1",
      dia: "15/09\u0000",
      valor: "0",
      nota: "Algo",
    });
    expect(dia.ok).toBe(false);
    if (!dia.ok) expect(dia.campo).toBe("dia");

    const nota = validaPedido({
      proveedorId: "prov-1",
      dia: "15/09",
      valor: "0",
      nota: "Algo\u0000",
    });
    expect(nota.ok).toBe(false);
    if (!nota.ok) expect(nota.campo).toBe("nota");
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

  it("rechaza nota vacía o de más de 500 caracteres", () => {
    const vacia = validaPedido({
      proveedorId: "prov-1",
      dia: "15/09",
      valor: "0",
      nota: "   ",
    });
    expect(vacia.ok).toBe(false);
    if (!vacia.ok) expect(vacia.campo).toBe("nota");

    const larga = validaPedido({
      proveedorId: "prov-1",
      dia: "15/09",
      valor: "0",
      nota: "x".repeat(501),
    });
    expect(larga.ok).toBe(false);
    if (!larga.ok) expect(larga.campo).toBe("nota");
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
  it("clasifica pendientes alternables (null, vacío, Pendiente, Pedido)", () => {
    expect(esPedidoPendiente(null)).toBe(true);
    expect(esPedidoPendiente("")).toBe(true);
    expect(esPedidoPendiente("Pendiente")).toBe(true);
    expect(esPedidoPendiente("Pedido")).toBe(true);
    expect(esPedidoPendiente("Cancelado")).toBe(false);
    expect(esPedidoPendiente("Recibido")).toBe(false);
  });

  it("clasifica Recibido y estados libres", () => {
    expect(esPedidoRecibido("Recibido")).toBe(true);
    expect(esPedidoRecibido("recibido")).toBe(true);
    expect(esPedidoRecibido("Pendiente")).toBe(false);
    expect(esPedidoRecibido("Cancelado")).toBe(false);
    expect(esEstadoPedidoAlternable("Cancelado")).toBe(false);
    expect(esEstadoPedidoAlternable("Pedido")).toBe(true);
  });

  it("etiqueta Pendiente/Pedido/Recibido y conserva Cancelado", () => {
    expect(etiquetaEstadoPedido(null)).toBe("Pendiente");
    expect(etiquetaEstadoPedido("")).toBe("Pendiente");
    expect(etiquetaEstadoPedido("Pendiente")).toBe("Pendiente");
    expect(etiquetaEstadoPedido("Pedido")).toBe("Pedido");
    expect(etiquetaEstadoPedido("Recibido")).toBe("Recibido");
    expect(etiquetaEstadoPedido("Cancelado")).toBe("Cancelado");
  });

  it("alterna solo estados conocidos", () => {
    expect(siguienteEstadoPedido("Pendiente")).toBe("Recibido");
    expect(siguienteEstadoPedido("Pedido")).toBe("Recibido");
    expect(siguienteEstadoPedido(null)).toBe("Recibido");
    expect(siguienteEstadoPedido("Recibido")).toBe("Pendiente");
    expect(siguienteEstadoPedido("Cancelado")).toBeNull();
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
    pedido({
      id: "4",
      proveedor: "Norte",
      nota: "cancelado",
      estado: "Cancelado",
    }),
    pedido({
      id: "5",
      proveedor: "Norte",
      nota: "en curso",
      estado: "Pedido",
    }),
  ];

  it("filtra por texto en proveedor o nota", () => {
    expect(filtraPedidos(lista, { q: "gase" }).map((p) => p.id)).toEqual(["1"]);
    expect(filtraPedidos(lista, { q: "sur" }).map((p) => p.id)).toEqual([
      "2",
      "3",
    ]);
  });

  it("filtra pendientes sin incluir Cancelado; Pedido sí cuenta", () => {
    expect(
      filtraPedidos(lista, { estado: "pendiente" }).map((p) => p.id),
    ).toEqual(["1", "3", "5"]);
    expect(filtraPedidos(lista, { estado: "recibido" }).map((p) => p.id)).toEqual([
      "2",
    ]);
    expect(filtraPedidos(lista, { estado: "todos" }).map((p) => p.id)).toContain(
      "4",
    );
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

  async function actions() {
    return import("@/server/actions/pedidos");
  }

  it("RBAC: CAJERO rechazado en crear, alternar y eliminar", async () => {
    requireAdminMock.mockRejectedValue(
      new Error("Solo el admin puede realizar esta acción."),
    );
    const {
      crearPedidoAction,
      alternarEstadoPedidoAction,
      eliminarPedidoAction,
    } = await actions();

    const fdCrear = new FormData();
    fdCrear.append("proveedorId", "prov-1");
    fdCrear.append("dia", "15/09");
    fdCrear.append("valor", "0");
    fdCrear.append("nota", "Algo");
    await expect(
      crearPedidoAction({ ok: true, ts: 0 }, fdCrear),
    ).rejects.toThrow(/admin/i);

    const fdId = new FormData();
    fdId.append("id", "ped-1");
    await expect(alternarEstadoPedidoAction(fdId)).rejects.toThrow(/admin/i);
    await expect(eliminarPedidoAction(fdId)).rejects.toThrow(/admin/i);

    expect(pedidoCreate).not.toHaveBeenCalled();
    expect(pedidoUpdateMany).not.toHaveBeenCalled();
    expect(pedidoDeleteMany).not.toHaveBeenCalled();
  });

  it("RBAC: usuario inactivo o borrado rechazado en las tres acciones", async () => {
    requireAdminMock.mockRejectedValue(
      new Error("NEXT_REDIRECT:/api/auth/invalidar-sesion?reason=inactive"),
    );
    const {
      crearPedidoAction,
      alternarEstadoPedidoAction,
      eliminarPedidoAction,
    } = await actions();

    const fdCrear = new FormData();
    fdCrear.append("proveedorId", "prov-1");
    fdCrear.append("dia", "15/09");
    fdCrear.append("valor", "0");
    fdCrear.append("nota", "Algo");
    await expect(
      crearPedidoAction({ ok: true, ts: 0 }, fdCrear),
    ).rejects.toThrow(/invalidar-sesion|inactive/i);

    const fdId = new FormData();
    fdId.append("id", "ped-1");
    await expect(alternarEstadoPedidoAction(fdId)).rejects.toThrow(
      /invalidar-sesion|inactive/i,
    );
    await expect(eliminarPedidoAction(fdId)).rejects.toThrow(
      /invalidar-sesion|inactive/i,
    );
  });

  it("valida con Zod antes de escribir", async () => {
    const { crearPedidoAction } = await actions();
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
    const { crearPedidoAction } = await actions();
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
    const { crearPedidoAction } = await actions();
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
    const { alternarEstadoPedidoAction } = await actions();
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

  it("alterna el estado acotado por tienda e incluye estado en el where", async () => {
    pedidoFindFirst.mockResolvedValue({ id: "ped-1", estado: "Pendiente" });
    pedidoUpdateMany.mockResolvedValue({ count: 1 });
    const { alternarEstadoPedidoAction } = await actions();
    const fd = new FormData();
    fd.append("id", "ped-1");
    const r = await alternarEstadoPedidoAction(fd);
    expect(r.ok).toBe(true);
    expect(pedidoUpdateMany).toHaveBeenCalledWith({
      where: { id: "ped-1", tiendaId: "tienda-a", estado: "Pendiente" },
      data: { estado: "Recibido" },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/pedidos");
  });

  it("alterna Pedido → Recibido", async () => {
    pedidoFindFirst.mockResolvedValue({ id: "ped-2", estado: "Pedido" });
    pedidoUpdateMany.mockResolvedValue({ count: 1 });
    const { alternarEstadoPedidoAction } = await actions();
    const fd = new FormData();
    fd.append("id", "ped-2");
    const r = await alternarEstadoPedidoAction(fd);
    expect(r.ok).toBe(true);
    expect(pedidoUpdateMany).toHaveBeenCalledWith({
      where: { id: "ped-2", tiendaId: "tienda-a", estado: "Pedido" },
      data: { estado: "Recibido" },
    });
  });

  it("rechaza alternar Cancelado sin tocar la BD", async () => {
    pedidoFindFirst.mockResolvedValue({ id: "ped-3", estado: "Cancelado" });
    const { alternarEstadoPedidoAction } = await actions();
    const fd = new FormData();
    fd.append("id", "ped-3");
    const r = await alternarEstadoPedidoAction(fd);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toMatch(/no se puede alternar/i);
    }
    expect(pedidoUpdateMany).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("rechaza id demasiado largo", async () => {
    const { eliminarPedidoAction } = await actions();
    const fd = new FormData();
    fd.append("id", "x".repeat(65));
    const r = await eliminarPedidoAction(fd);
    expect(r.ok).toBe(false);
    expect(pedidoDeleteMany).not.toHaveBeenCalled();
  });

  it("anti-IDOR: deleteMany por tienda y count === 0", async () => {
    pedidoDeleteMany.mockResolvedValue({ count: 0 });
    const { eliminarPedidoAction } = await actions();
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
    const { eliminarPedidoAction } = await actions();
    const fd = new FormData();
    fd.append("id", "ped-1");
    const r = await eliminarPedidoAction(fd);
    expect(r.ok).toBe(true);
    expect(revalidatePathMock).toHaveBeenCalledWith("/pedidos");
  });
});
