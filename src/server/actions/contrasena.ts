"use server";

import { compare, hash } from "bcryptjs";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn } from "@/auth";
import { requireValidUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { checkRateLimit, LIMITES } from "@/lib/rate-limit";
import { errState, type ActionState } from "./_state";

export type ContrasenaState = ActionState;

const ERROR_ACTUAL = "La contraseña actual no es correcta";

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
  const { id, email } = await requireValidUser();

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

  const { passwordHash } = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: { passwordHash: true },
  });
  if (!(await compare(actual, passwordHash))) {
    return errState(ERROR_ACTUAL, "actual");
  }

  await prisma.user.update({
    where: { id },
    data: { passwordHash: await hash(nueva, 10) },
  });

  // El cambio invalida todos los JWT anteriores, incluido el de esta sesión.
  // Hay que renovar la cookie y redirigir: si la acción solo devolviera ok,
  // Next volvería a renderizar /configuracion con el JWT viejo y mandaría
  // al usuario a invalidar-sesion.
  try {
    await signIn("credentials", { email, password: nueva, redirect: false });
  } catch (e) {
    if (!(e instanceof AuthError)) throw e;
    redirect("/login?contrasena=1");
  }

  redirect("/configuracion?contrasena=actualizada");
}
