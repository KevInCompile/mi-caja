"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin, requireTiendaId } from "@/lib/auth-guard";
import {
  siguienteEstadoPedido,
  validaPedido,
} from "@/lib/pedidos";
import { okState, errState, type ActionState } from "./_state";

export type PedidoState = ActionState;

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

  const id = formData.get("id")?.toString()?.trim() ?? "";
  if (!id) return errState("ID requerido.");

  const pedido = await prisma.pedidoNota.findFirst({
    where: { id, tiendaId },
    select: { id: true, estado: true },
  });
  if (!pedido) return errState("Pedido no encontrado.");

  const { count } = await prisma.pedidoNota.updateMany({
    where: { id, tiendaId },
    data: { estado: siguienteEstadoPedido(pedido.estado) },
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

  const id = formData.get("id")?.toString()?.trim() ?? "";
  if (!id) return errState("ID requerido.");

  const { count } = await prisma.pedidoNota.deleteMany({
    where: { id, tiendaId },
  });
  if (count === 0) return errState("Pedido no encontrado.");

  revalidatePath("/pedidos");
  return okState();
}
