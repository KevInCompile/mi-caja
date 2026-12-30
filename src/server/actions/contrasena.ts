"use server";

import { compare, hash } from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireValidUser } from "@/lib/auth-guard";
import {
  contrasenaExcedeBcrypt,
  MENSAJE_CONTRASENA_LARGA,
} from "@/lib/contrasena";
import { prisma } from "@/lib/db";
import { huellaDeClave } from "@/lib/huella-clave";
import { checkRateLimit, LIMITES } from "@/lib/rate-limit";
import { renovarSesionActual } from "@/lib/renovar-sesion";
import { errState, type ActionState } from "./_state";

export type ContrasenaState = ActionState;

const ERROR_ACTUAL = "La contraseña actual no es correcta";
const ERROR_GENERICO = "No se pudo cambiar la contraseña. Intente de nuevo.";

const schema = z
  .object({
    actual: z.string().min(1, "Ingrese su contraseña actual").max(200, ERROR_ACTUAL),
    nueva: z
      .string()
      .min(8, "La nueva contraseña debe tener al menos 8 caracteres")
      .max(100, "La nueva contraseña no puede tener más de 100 caracteres"),
    confirmacion: z.string(),
  })
  .refine((d) => d.nueva === d.confirmacion, {
    path: ["confirmacion"],
    message: "Las contraseñas no coinciden",
  })
  .refine((d) => d.nueva !== d.actual, {
    path: ["nueva"],
    message: "La nueva contraseña debe ser distinta de la actual",
  });

export async function cambiarContrasenaAction(
  _prev: ContrasenaState,
  formData: FormData,
): Promise<ContrasenaState> {
  const user = await requireValidUser();
  if (user.role !== "ADMIN") {
    return errState("No tiene permisos para realizar esta acción.");
  }
  const { id } = user;

  const parsed = schema.safeParse({
    actual: formData.get("actual")?.toString() ?? "",
    nueva: formData.get("nueva")?.toString() ?? "",
    confirmacion: formData.get("confirmacion")?.toString() ?? "",
  });
  if (!parsed.success) {
    const { message, path } = parsed.error.issues[0];
    return errState(message, path[0]?.toString());
  }
  const { actual, nueva } = parsed.data;
  if (contrasenaExcedeBcrypt(nueva)) {
    return errState(MENSAJE_CONTRASENA_LARGA, "nueva");
  }

  const limite = checkRateLimit(
    `cambiar-contrasena:${id}`,
    LIMITES.cambiarContrasena.max,
    LIMITES.cambiarContrasena.windowMs,
  );
  if (!limite.ok) {
    return errState(
      `Demasiados intentos. Espere ${limite.retryAfterSec} segundos e intente de nuevo.`,
    );
  }

  let nuevoHash: string;
  try {
    const fila = await prisma.user.findUnique({
      where: { id },
      select: { passwordHash: true, activo: true },
    });
    if (!fila?.activo) return errState(ERROR_GENERICO);
    if (!(await compare(actual, fila.passwordHash))) {
      return errState(ERROR_ACTUAL, "actual");
    }

    nuevoHash = await hash(nueva, 10);
    const actualizado = await prisma.user.updateMany({
      where: { id, passwordHash: fila.passwordHash, activo: true },
      data: { passwordHash: nuevoHash },
    });
    if (actualizado.count === 0) return errState(ERROR_GENERICO);
  } catch {
    return errState(ERROR_GENERICO);
  }

  // El cambio invalida todos los JWT anteriores, incluido el de esta sesión.
  // La cookie se reescribe acá: un signIn pasaría por el límite del login y,
  // si ese límite ya está agotado, el cambio quedaría guardado y el usuario
  // terminaría en /login.
  let renovada = false;
  try {
    renovada = await renovarSesionActual(huellaDeClave(nuevoHash));
  } catch {
    renovada = false;
  }
  if (!renovada) redirect("/login?contrasena=1");

  redirect("/configuracion?contrasena=actualizada");
}
