import { z } from "zod";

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

const dinero = z
  .string()
  .max(40)
  .transform((s) => s.replace(/[^0-9-]/g, ""))
  .refine((s) => s === "" || /^-?\d+$/.test(s), { message: "Número inválido." })
  .transform((s) => (s === "" ? 0 : Number(s)))
  .refine((n) => Number.isInteger(n) && n >= 0, {
    message: "El valor debe ser un entero mayor o igual a 0.",
  })
  .refine((n) => n <= 2_147_483_647, {
    message: "El valor es demasiado grande.",
  });

const pedidoSchema = z.object({
  proveedorId: z.string().trim().min(1, "Seleccione un proveedor."),
  dia: z
    .string()
    .trim()
    .min(1, "El día es obligatorio.")
    .max(40, "El día es demasiado largo."),
  valor: dinero,
  nota: z
    .string()
    .trim()
    .min(1, "La nota es obligatoria.")
    .max(500, "La nota admite como máximo 500 caracteres."),
});

export function esPedidoRecibido(estado: string | null | undefined): boolean {
  if (!estado) return false;
  const texto = estado
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return texto.includes("recib");
}

export function etiquetaEstadoPedido(
  estado: string | null | undefined,
): "Pendiente" | "Recibido" {
  return esPedidoRecibido(estado) ? "Recibido" : "Pendiente";
}

export function siguienteEstadoPedido(
  estado: string | null | undefined,
): "Pendiente" | "Recibido" {
  return esPedidoRecibido(estado) ? "Pendiente" : "Recibido";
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
    if (estado === "pendiente" && esPedidoRecibido(p.estado)) return false;
    if (!q) return true;
    const hay = `${p.proveedor} ${p.nota ?? ""}`.toLowerCase();
    return hay.includes(q);
  });
}
