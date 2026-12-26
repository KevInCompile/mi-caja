"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin, requireTiendaId } from "@/lib/auth-guard";
import { okState, errState, type ActionState } from "./_state";

export type ProveedorState = ActionState;

/** Alineado con `proveedorNombre` del snapshot de undo de gastos. */
const crearProveedorSchema = z.object({
  nombre: z.string().min(1, "Nombre requerido.").max(200),
});

export async function crearProveedorAction(
  _prev: ProveedorState,
  formData: FormData,
): Promise<ProveedorState> {
  await requireAdmin();
  const tiendaId = await requireTiendaId();
  const nombre = formData.get("nombre")?.toString().trim() ?? "";
  const parsed = crearProveedorSchema.safeParse({ nombre });
  if (!parsed.success) {
    if (nombre.length > 200) {
      return errState("El nombre del proveedor es demasiado largo.");
    }
    return errState(parsed.error.issues[0]?.message ?? "Nombre requerido.");
  }

  try {
    await prisma.proveedor.create({
      data: { nombre: parsed.data.nombre, tiendaId },
    });
  } catch {
    return errState("Ya existe un proveedor con ese nombre.");
  }

  revalidatePath("/proveedores");
  revalidatePath("/gastos");
  return okState();
}

export async function toggleProveedorAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const tiendaId = await requireTiendaId();
  const id = formData.get("id")?.toString();
  if (!id) return;
  const p = await prisma.proveedor.findUnique({ where: { id } });
  if (!p) return;
  if (p.tiendaId !== tiendaId) return;

  await prisma.proveedor.update({
    where: { id },
    data: { activo: !p.activo },
  });
  revalidatePath("/proveedores");
}
