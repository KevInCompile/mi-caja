"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { fromISODate } from "@/lib/dates";
import { requireAdmin, requireTiendaId } from "@/lib/auth-guard";
import { snapshotEsDeEstaTienda } from "@/lib/tenant";
import { okState, errState, type ActionState } from "./_state";
import type { TipoRetiro, SaleDe } from "@prisma/client";

export type RetiroState = ActionState;

/** Alineado con el schema de undo (`concepto` / `nota`). */
const crearRetiroSchema = z.object({
  fecha: z.string().max(10).regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida."),
  tipo: z.enum([
    "ARRIENDO",
    "NOMINA",
    "SERVICIOS",
    "IMPUESTOS",
    "PRESTAMO",
    "RETIRO_PERSONAL",
    "OTRO",
  ]),
  concepto: z.string().min(1).max(500),
  valor: z.number().int().positive().max(2_147_483_647),
  saleDe: z.enum(["EFECTIVO", "TRANSFERENCIA", "CAJA"]),
  nota: z.string().max(2000).nullable().optional(),
});

export async function crearRetiroAction(
  _prev: RetiroState,
  formData: FormData,
): Promise<RetiroState> {
  const [user, tiendaId] = await Promise.all([
    requireAdmin(),
    requireTiendaId(),
  ]);

  const fechaStr = formData.get("fecha")?.toString() ?? "";
  const tipo = formData.get("tipo")?.toString() ?? "";
  const concepto = formData.get("concepto")?.toString().trim() ?? "";
  const valorStr = formData.get("valor")?.toString() ?? "";
  const saleDe = formData.get("saleDe")?.toString() ?? "";
  const notaRaw = formData.get("nota")?.toString().trim() ?? "";
  const nota = notaRaw ? notaRaw : null;

  if (!fechaStr || !tipo || !concepto || !valorStr || !saleDe) {
    return errState("Todos los campos son obligatorios.");
  }
  const valor = Number(valorStr.replace(/[^0-9]/g, ""));
  if (!Number.isFinite(valor) || valor <= 0) {
    return errState("El valor debe ser un número positivo.");
  }

  const parsed = crearRetiroSchema.safeParse({
    fecha: fechaStr,
    tipo,
    concepto,
    valor,
    saleDe,
    nota,
  });
  if (!parsed.success) {
    const path = parsed.error.issues[0]?.path[0];
    if (path === "concepto") {
      return errState("El concepto es demasiado largo.");
    }
    if (path === "nota") {
      return errState("La nota es demasiado larga.");
    }
    if (path === "tipo") return errState("Tipo de retiro inválido.");
    if (path === "saleDe") {
      return errState("Sale de debe ser EFECTIVO, TRANSFERENCIA o CAJA.");
    }
    if (path === "fecha") return errState("Fecha inválida.");
    return errState("Datos inválidos.");
  }

  await prisma.retiro.create({
    data: {
      fecha: fromISODate(parsed.data.fecha),
      tipo: parsed.data.tipo as TipoRetiro,
      concepto: parsed.data.concepto,
      valor: parsed.data.valor,
      saleDe: parsed.data.saleDe as SaleDe,
      nota: parsed.data.nota ?? null,
      userId: user.id,
      tiendaId,
    },
  });

  revalidatePath("/retiros");
  revalidatePath("/");
  revalidatePath("/cierre");
  return okState();
}

const retiroSnapshotSchema = z
  .object({
    id: z.string().min(1).max(100),
    fecha: z.string().datetime(),
    tipo: z.enum([
      "ARRIENDO",
      "NOMINA",
      "SERVICIOS",
      "IMPUESTOS",
      "PRESTAMO",
      "RETIRO_PERSONAL",
      "OTRO",
    ]),
    concepto: z.string().min(1).max(500),
    valor: z.number().int().positive().max(2_147_483_647),
    saleDe: z.enum(["EFECTIVO", "TRANSFERENCIA", "CAJA"]),
    nota: z.string().max(2000).nullable(),
    userId: z.string().min(1).max(100),
    tiendaId: z.string().min(1).max(100),
  })
  .strict();

type RetiroSnapshot = z.infer<typeof retiroSnapshotSchema>;

export async function eliminarRetiroAction(
  formData: FormData,
): Promise<RetiroState & { snapshot?: RetiroSnapshot }> {
  await requireAdmin();
  const tiendaId = await requireTiendaId();
  const id = formData.get("id")?.toString();
  if (!id) return errState("ID requerido.");

  const retiro = await prisma.retiro.findUnique({ where: { id } });
  if (!retiro) return errState("Retiro no encontrado.");
  if (retiro.tiendaId !== tiendaId) {
    return errState("No tiene permisos para eliminar este retiro.");
  }

  await prisma.retiro.delete({ where: { id } });

  revalidatePath("/retiros");
  revalidatePath("/");
  revalidatePath("/cierre");

  return {
    ok: true,
    ts: Date.now(),
    snapshot: {
      id: retiro.id,
      fecha: retiro.fecha.toISOString(),
      tipo: retiro.tipo,
      concepto: retiro.concepto,
      valor: retiro.valor,
      saleDe: retiro.saleDe as SaleDe,
      nota: retiro.nota,
      userId: retiro.userId,
      tiendaId: retiro.tiendaId,
    },
  };
}

export async function restaurarRetiroAction(
  snapshot: unknown,
): Promise<RetiroState> {
  const user = await requireAdmin();
  const tiendaId = await requireTiendaId();

  const parsed = retiroSnapshotSchema.safeParse(snapshot);
  if (!parsed.success) {
    return errState("No se pudo deshacer: los datos del retiro no son válidos.");
  }
  const snap = parsed.data;

  // El snapshot viene del cliente (via el boton "Deshacer"), asi que su
  // tiendaId no es confiable: se valida contra la sesion y se escribe
  // siempre con el de la sesion.
  if (!snapshotEsDeEstaTienda(snap.tiendaId, tiendaId)) {
    return errState("No tiene permisos para restaurar este retiro.");
  }

  await prisma.retiro.create({
    data: {
      id: snap.id,
      fecha: new Date(snap.fecha),
      tipo: snap.tipo,
      concepto: snap.concepto,
      valor: snap.valor,
      saleDe: snap.saleDe,
      nota: snap.nota,
      userId: user.id,
      tiendaId,
    },
  });

  revalidatePath("/retiros");
  revalidatePath("/");
  revalidatePath("/cierre");
  return okState();
}
