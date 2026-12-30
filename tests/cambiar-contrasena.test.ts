import { compare, hash } from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { autorizarCredenciales } from "@/lib/auth-credentials";
import { cargarUsuarioVigente } from "@/lib/auth-guard";
import { LIMITES, resetRateLimitStoreForTests } from "@/lib/rate-limit";
import { cambiarContrasenaAction } from "@/server/actions/contrasena";

/**
 * Cambio de la contraseña propia. Prisma es una tabla en memoria y
 * `signIn` pasa por el `authorize` real: se prueba el login de verdad.
 */

type Usuario = {
  id: string;
  email: string;
  nombre: string;
  role: "ADMIN" | "CAJERO";
  activo: boolean;
  tiendaId: string;
  passwordHash: string;
};

const authMock = vi.hoisted(() => vi.fn());
const signInMock = vi.hoisted(() => vi.fn());
const userUpdate = vi.hoisted(() => vi.fn());
const usuarios = vi.hoisted(() => new Map<string, Usuario>());

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, cache: <T extends (...args: never[]) => unknown>(fn: T) => fn };
});

vi.mock("@/auth", () => ({ auth: authMock, signIn: signInMock }));

vi.mock("next-auth", () => {
  class AuthError extends Error {}
  class CredentialsSignin extends AuthError {}
  return { AuthError, CredentialsSignin };
});

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

async function cambiarOk(campos: Record<string, string> = {}) {
  await expect(cambiar(campos)).rejects.toThrow(
    "NEXT_REDIRECT:/configuracion?contrasena=actualizada",
  );
}

vi.mock("@/lib/db", () => {
  const buscar = async ({ where }: { where: { id?: string; email?: string } }) =>
    [...usuarios.values()].find((u) => u.id === where.id || u.email === where.email) ?? null;
  return {
    prisma: { user: { findUnique: buscar, findUniqueOrThrow: buscar, update: userUpdate } },
  };
});

const ACTUAL = "clave-actual-1";
const NUEVA = "clave-nueva-2";
const HASH_ACTUAL = await hash(ACTUAL, 10);

function usuario(id: string, role: Usuario["role"] = "ADMIN"): Usuario {
  return {
    id,
    email: `${id}@ejemplo.com`,
    nombre: id,
    role,
    activo: true,
    tiendaId: "tienda-1",
    passwordHash: HASH_ACTUAL,
  };
}

async function iniciarSesion(id: string, password: string) {
  const user = await autorizarCredenciales({ email: `${id}@ejemplo.com`, password });
  if (user) authMock.mockResolvedValue({ user });
  return user;
}

function cambiar(campos: Record<string, string>) {
  const fd = new FormData();
  const valores = { actual: ACTUAL, nueva: NUEVA, confirmacion: NUEVA, ...campos };
  for (const [k, v] of Object.entries(valores)) fd.set(k, v);
  return cambiarContrasenaAction({ ok: true, ts: 0 }, fd);
}

beforeEach(async () => {
  resetRateLimitStoreForTests();
  usuarios.clear();
  usuarios.set("ana", usuario("ana"));
  usuarios.set("beto", usuario("beto"));
  userUpdate.mockReset();
  userUpdate.mockImplementation(
    async ({ where, data }: { where: { id: string }; data: Partial<Usuario> }) => {
      usuarios.set(where.id, { ...usuarios.get(where.id)!, ...data });
    },
  );
  signInMock.mockReset();
  signInMock.mockImplementation(
    async (_provider: string, { email, password }: { email: string; password: string }) => {
      const user = await autorizarCredenciales({ email, password });
      authMock.mockResolvedValue({ user });
    },
  );
  authMock.mockReset();
  await iniciarSesion("ana", ACTUAL);
});

describe("cambiarContrasenaAction rechaza", () => {
  it("la contraseña actual incorrecta, con un mensaje genérico", async () => {
    expect(await cambiar({ actual: "otra-clave-9" })).toMatchObject({
      ok: false,
      field: "actual",
      error: "La contraseña actual no es correcta",
    });
    expect(userUpdate).not.toHaveBeenCalled();
  });

  it.each([
    ["confirmación distinta", { confirmacion: "clave-nueva-3" }, "confirmacion", /no coinciden/],
    ["nueva igual a la actual", { nueva: ACTUAL, confirmacion: ACTUAL }, "nueva", /distinta/],
    ["menos de 8 caracteres", { nueva: "corta12", confirmacion: "corta12" }, "nueva", /al menos 8/],
    ["más de 100 caracteres", { nueva: "x".repeat(101), confirmacion: "x".repeat(101) }, "nueva", /más de 100/],
    ["la actual vacía", { actual: "" }, "actual", /Ingrese/],
  ])("%s", async (_caso, campos, field, error) => {
    expect(await cambiar(campos)).toMatchObject({
      ok: false,
      field,
      error: expect.stringMatching(error),
    });
    expect(userUpdate).not.toHaveBeenCalled();
  });

  it("a quien no tiene sesión", async () => {
    authMock.mockResolvedValue(null);
    await expect(cambiar({})).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(userUpdate).not.toHaveBeenCalled();
  });

  it("los intentos por encima del límite, aunque la contraseña sea correcta", async () => {
    for (let i = 0; i < LIMITES.cambiarContrasena.max; i++) {
      await cambiar({ actual: "otra-clave-9" });
    }
    expect(await cambiar({})).toMatchObject({
      ok: false,
      error: expect.stringMatching(/Demasiados intentos/),
    });
    expect(userUpdate).not.toHaveBeenCalled();
  });
});

describe("cambiarContrasenaAction con datos válidos", () => {
  it("guarda el hash nuevo con el mismo costo y solo la nueva permite entrar", async () => {
    await cambiarOk();

    const { passwordHash } = usuarios.get("ana")!;
    expect(passwordHash).toMatch(/^\$2[aby]\$10\$/);
    expect(await compare(NUEVA, passwordHash)).toBe(true);
    expect(await autorizarCredenciales({ email: "ana@ejemplo.com", password: ACTUAL })).toBeNull();
    expect(
      await autorizarCredenciales({ email: "ana@ejemplo.com", password: NUEVA }),
    ).toMatchObject({ id: "ana" });
  });

  it("ignora un id enviado en el formulario: solo cambia al usuario de la sesión", async () => {
    await cambiarOk({ id: "beto", userId: "beto" });
    expect(usuarios.get("beto")!.passwordHash).toBe(HASH_ACTUAL);
    expect(usuarios.get("ana")!.passwordHash).not.toBe(HASH_ACTUAL);
  });

  it("también sirve para un cajero", async () => {
    usuarios.set("caro", usuario("caro", "CAJERO"));
    await iniciarSesion("caro", ACTUAL);
    await cambiarOk();
  });

  it("mantiene la sesión actual y vence las demás", async () => {
    const otroDispositivo = await authMock();
    await cambiarOk();
    expect(await cargarUsuarioVigente()).toMatchObject({ estado: "ok" });

    authMock.mockResolvedValue(otroDispositivo);
    expect(await cargarUsuarioVigente()).toEqual({ estado: "expirada" });
  });

  it("vence una sesión emitida antes de que existiera la huella", async () => {
    authMock.mockResolvedValue({ user: { id: "ana", role: "ADMIN", tiendaId: "tienda-1" } });
    expect(await cargarUsuarioVigente()).toEqual({ estado: "expirada" });
  });

  it("si no se puede renovar la sesión, el cambio igual queda hecho", async () => {
    const { AuthError } = await import("next-auth");
    signInMock.mockRejectedValue(new AuthError());
    await expect(cambiar({})).rejects.toThrow("NEXT_REDIRECT:/login?contrasena=1");
    expect(await compare(NUEVA, usuarios.get("ana")!.passwordHash)).toBe(true);
  });
});
