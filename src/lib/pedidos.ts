import { z } from "zod";
import { parseMoneyString } from "@/lib/cierre-money";

export type EstadoPedidoFiltro = "todos" | "pendiente" | "recibido";

export const OPCIONES_ESTADO_PEDIDO: {
  valor: EstadoPedidoFiltro;
  label: string;
}[] = [
  { valor: "todos", label: "Todos" },
  { valor: "pendiente", label: "Pendiente" },
  { valor: "recibido", label: "Recibido" },
];

export type PedidoResumen = {
  id: string;
  proveedorId: string;
  proveedor: string;
  dia: string;
  estado: string | null;
  valor: number;
  nota: string | null;
};

export type PedidoInput = {
  proveedorId: string;
  dia: string;
  valor: number;
  nota: string;
};

export type CampoPedido = "proveedorId" | "dia" | "valor" | "nota";

export type ResultadoPedido =
  | { ok: true; data: PedidoInput }
  | { ok: false; error: string; campo: CampoPedido };

const sinNulo = (mensaje: string) =>
  z.string().refine((s) => !s.includes("\u0000"), { message: mensaje });

const dinero = z
  .string()
  .max(40)
  .transform((s) => parseMoneyString(s))
  .refine((n): n is number => n !== null, {
    message: "El valor no es válido.",
  })
  .refine((n) => Number.isInteger(n) && n >= 0, {
    message: "El valor debe ser un entero mayor o igual a 0.",
  });

const pedidoSchema = z.object({
  proveedorId: sinNulo("Proveedor inválido.")
    .trim()
    .min(1, "Seleccione un proveedor.")
    .max(64, "Proveedor inválido."),
  dia: sinNulo("El día no es válido.")
    .trim()
    .min(1, "El día es obligatorio.")
    .max(40, "El día es demasiado largo."),
  valor: dinero,
  nota: sinNulo("La nota no es válida.")
    .trim()
    .min(1, "La nota es obligatoria.")
    .max(500, "La nota admite como máximo 500 caracteres."),
});

function normalizarClaveEstado(estado: string | null | undefined): string {
  return (estado ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** null, "" , Pendiente y Pedido: pendientes alternables. */
export function esPedidoPendiente(estado: string | null | undefined): boolean {
  const clave = normalizarClaveEstado(estado);
  return clave === "" || clave === "pendiente" || clave === "pedido";
}

/** Solo el estado canónico Recibido. */
export function esPedidoRecibido(estado: string | null | undefined): boolean {
  return normalizarClaveEstado(estado) === "recibido";
}

export function esEstadoPedidoAlternable(
  estado: string | null | undefined,
): boolean {
  return esPedidoPendiente(estado) || esPedidoRecibido(estado);
}

export function etiquetaEstadoPedido(
  estado: string | null | undefined,
): string {
  if (esPedidoRecibido(estado)) return "Recibido";
  if (esPedidoPendiente(estado)) {
    const crudo = (estado ?? "").trim();
    if (!crudo) return "Pendiente";
    if (normalizarClaveEstado(crudo) === "pedido") return "Pedido";
    return "Pendiente";
  }
  return (estado ?? "").trim() || "—";
}

export function siguienteEstadoPedido(
  estado: string | null | undefined,
): "Pendiente" | "Recibido" | null {
  if (esPedidoRecibido(estado)) return "Pendiente";
  if (esPedidoPendiente(estado)) return "Recibido";
  return null;
}

export function validaPedido(raw: {
  proveedorId: string;
  dia: string;
  valor: string;
  nota: string;
}): ResultadoPedido {
  const parsed = pedidoSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const campo = (issue?.path[0] as CampoPedido | undefined) ?? "nota";
    return {
      ok: false,
      error: issue?.message ?? "Datos inválidos.",
      campo,
    };
  }
  return { ok: true, data: parsed.data };
}

export function filtraPedidos(
  pedidos: PedidoResumen[],
  opts: {
    q?: string;
    estado?: EstadoPedidoFiltro;
    proveedorId?: string;
  },
): PedidoResumen[] {
  const q = (opts.q ?? "").trim().toLowerCase();
  const estado = opts.estado ?? "todos";
  const proveedorId = opts.proveedorId?.trim() || "";

  return pedidos.filter((p) => {
    if (proveedorId && p.proveedorId !== proveedorId) return false;
    if (estado === "recibido" && !esPedidoRecibido(p.estado)) return false;
    if (estado === "pendiente" && !esPedidoPendiente(p.estado)) return false;
    if (!q) return true;
    const hay = `${p.proveedor} ${p.nota ?? ""}`.toLowerCase();
    return hay.includes(q);
  });
}
