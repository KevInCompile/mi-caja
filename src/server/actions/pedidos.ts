"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin, requireTiendaId } from "@/lib/auth-guard";
import {
  esEstadoPedidoAlternable,
  siguienteEstadoPedido,
  validaPedido,
} from "@/lib/pedidos";
import { okState, errState, type ActionState } from "./_state";

export type PedidoState = ActionState;

const idPedidoSchema = z
  .string()
  .trim()
  .min(1, "ID requerido.")
  .max(64, "ID inválido.")
  .refine((s) => !s.includes("\u0000"), { message: "ID inválido." });

function leerIdPedido(
  formData: FormData,
): { ok: true; id: string } | { ok: false; error: ActionState } {
  const parsed = idPedidoSchema.safeParse(formData.get("id")?.toString() ?? "");
  if (!parsed.success) {
    return {
      ok: false,
      error: errState(parsed.error.issues[0]?.message ?? "ID requerido."),
    };
  }
  return { ok: true, id: parsed.data };
}

export async function crearPedidoAction(
  _prev: PedidoState,
  formData: FormData,
): Promise<PedidoState> {
  await requireAdmin();
  const tiendaId = await requireTiendaId();

  const parsed = validaPedido({
    proveedorId: formData.get("proveedorId")?.toString() ?? "",
    dia: formData.get("dia")?.toString() ?? "",
    valor: formData.get("valor")?.toString() ?? "0",
    nota: formData.get("nota")?.toString() ?? "",
  });
  if (!parsed.ok) return errState(parsed.error, parsed.campo);

  const proveedor = await prisma.proveedor.findFirst({
    where: {
      id: parsed.data.proveedorId,
      tiendaId,
      activo: true,
    },
    select: { id: true },
  });
  if (!proveedor) {
    return errState("Proveedor no válido.", "proveedorId");
  }

  await prisma.pedidoNota.create({
    data: {
      proveedorId: parsed.data.proveedorId,
      dia: parsed.data.dia,
      valor: parsed.data.valor,
      nota: parsed.data.nota,
      estado: "Pendiente",
      tiendaId,
    },
  });

  revalidatePath("/pedidos");
  return okState();
}

export async function alternarEstadoPedidoAction(
  formData: FormData,
): Promise<PedidoState> {
  await requireAdmin();
  const tiendaId = await requireTiendaId();

  const idLeido = leerIdPedido(formData);
  if (!idLeido.ok) return idLeido.error;
  const { id } = idLeido;

  const pedido = await prisma.pedidoNota.findFirst({
    where: { id, tiendaId },
    select: { id: true, estado: true },
  });
  if (!pedido) return errState("Pedido no encontrado.");

  if (!esEstadoPedidoAlternable(pedido.estado)) {
    return errState(
      "Este pedido tiene un estado que no se puede alternar desde aquí.",
    );
  }

  const siguiente = siguienteEstadoPedido(pedido.estado);
  if (!siguiente) {
    return errState(
      "Este pedido tiene un estado que no se puede alternar desde aquí.",
    );
  }

  const { count } = await prisma.pedidoNota.updateMany({
    where: { id, tiendaId, estado: pedido.estado },
    data: { estado: siguiente },
  });
  if (count === 0) return errState("Pedido no encontrado.");

  revalidatePath("/pedidos");
  return okState();
}

export async function eliminarPedidoAction(
  formData: FormData,
): Promise<PedidoState> {
  await requireAdmin();
  const tiendaId = await requireTiendaId();

  const idLeido = leerIdPedido(formData);
  if (!idLeido.ok) return idLeido.error;
  const { id } = idLeido;

  const { count } = await prisma.pedidoNota.deleteMany({
    where: { id, tiendaId },
  });
  if (count === 0) return errState("Pedido no encontrado.");

  revalidatePath("/pedidos");
  return okState();
}
