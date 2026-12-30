"use server";

import { hash } from "bcryptjs";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { ipDelCliente } from "@/lib/client-ip";
import { checkRateLimit, LIMITES } from "@/lib/rate-limit";
import {
  contrasenaExcedeBcrypt,
  MENSAJE_CONTRASENA_LARGA,
} from "@/lib/contrasena";
import { errState, type ActionState } from "./_state";

export type RegistroState = ActionState;

/** Mensaje único: no revelar si falló el email, el slug o una carrera P2002. */
const ERROR_REGISTRO_GENERICO =
  "No se pudo completar el registro. Revise los datos e intente de nuevo.";

const schema = z.object({
  email: z.string().email("Email inválido").max(100),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .max(100),
  nombre: z
    .string()
    .min(2, "Ingrese su nombre")
    .max(100),
  nombreTienda: z
    .string()
    .min(2, "Ingrese el nombre de la tienda")
    .max(100),
  slug: z
    .string()
    .min(2, "Ingrese un identificador para la tienda")
    .max(50)
    .regex(
      /^[a-z0-9-]+$/,
      "Solo letras minúsculas, números y guiones",
    ),
});

export async function registroAction(
  _prev: RegistroState,
  formData: FormData,
): Promise<RegistroState> {
  const ip = await ipDelCliente();
  const limite = checkRateLimit(
    `registro:${ip}`,
    LIMITES.registro.max,
    LIMITES.registro.windowMs,
  );
  if (!limite.ok) {
    return errState(
      `Demasiados intentos de registro. Espere ${limite.retryAfterSec} segundos e intente de nuevo.`,
    );
  }

  const email = formData.get("email")?.toString().trim().toLowerCase();
  const password = formData.get("password")?.toString() ?? "";
  const nombre = formData.get("nombre")?.toString().trim() ?? "";
  const nombreTienda = formData.get("nombreTienda")?.toString().trim() ?? "";
  const slug = formData.get("slug")?.toString().trim().toLowerCase() ?? "";

  const parsed = schema.safeParse({ email, password, nombre, nombreTienda, slug });
  if (!parsed.success) {
    return errState(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }
  if (contrasenaExcedeBcrypt(parsed.data.password)) {
    return errState(MENSAJE_CONTRASENA_LARGA);
  }

  // bcrypt siempre, antes de mirar unicidad: mismo costo de tiempo si el
  // email ya existe o si el slug está ocupado (evita enumeración por timing).
  const passwordHash = await hash(parsed.data.password, 10);

  const [existingEmail, existingSlug] = await Promise.all([
    prisma.user.findUnique({ where: { email: parsed.data.email } }),
    prisma.tienda.findUnique({ where: { slug: parsed.data.slug } }),
  ]);
  if (existingEmail || existingSlug) {
    return errState(ERROR_REGISTRO_GENERICO);
  }

  try {
    await prisma.$transaction(async (tx) => {
      const tienda = await tx.tienda.create({
        data: {
          nombre: parsed.data.nombreTienda,
          slug: parsed.data.slug,
        },
      });
      await tx.user.create({
        data: {
          email: parsed.data.email,
          passwordHash,
          nombre: parsed.data.nombre,
          role: "ADMIN",
          tiendaId: tienda.id,
        },
      });
    });
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return errState(ERROR_REGISTRO_GENERICO);
    }
    throw e;
  }

  redirect("/login?registrado=1");
}
