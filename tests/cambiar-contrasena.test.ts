import { compare, hash } from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { autorizarCredenciales } from "@/lib/auth-credentials";
import { cargarUsuarioVigente } from "@/lib/auth-guard";
import { huellaDeClave } from "@/lib/huella-clave";
import { checkRateLimit, LIMITES, resetRateLimitStoreForTests } from "@/lib/rate-limit";
import { cambiarContrasenaAction } from "@/server/actions/contrasena";

/**
 * Cambio de la contraseña propia. Prisma es una tabla en memoria.
 * La huella se lee del JWT, no de la sesión que ve el navegador.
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
const huellaJwt = vi.hoisted(() => vi.fn());
const renovarMock = vi.hoisted(() => vi.fn());
const userUpdateMany = vi.hoisted(() => vi.fn());
const userFindUnique = vi.hoisted(() => vi.fn());
const usuarios = vi.hoisted(() => new Map<string, Usuario>());

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, cache: <T extends (...args: never[]) => unknown>(fn: T) => fn };
});

vi.mock("@/auth", () => ({ auth: authMock }));

vi.mock("next-auth", () => {
  class AuthError extends Error {}
  class CredentialsSignin extends AuthError {}
  return { AuthError, CredentialsSignin };
});

vi.mock("@/lib/renovar-sesion", () => ({
  huellaDelJwt: huellaJwt,
  renovarSesionActual: renovarMock,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => userFindUnique(...args),
      updateMany: (...args: unknown[]) => userUpdateMany(...args),
    },
  },
}));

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

function sesionDe(id: string) {
  const u = usuarios.get(id)!;
  authMock.mockResolvedValue({
    user: { id: u.id, role: u.role, tiendaId: u.tiendaId, email: u.email },
  });
  huellaJwt.mockResolvedValue(huellaDeClave(u.passwordHash));
}

async function cambiarOk(campos: Record<string, string> = {}) {
  await expect(cambiar(campos)).rejects.toThrow(
    "NEXT_REDIRECT:/configuracion?contrasena=actualizada",
  );
}

function cambiar(campos: Record<string, string>) {
  const fd = new FormData();
  const valores = { actual: ACTUAL, nueva: NUEVA, confirmacion: NUEVA, ...campos };
  for (const [k, v] of Object.entries(valores)) fd.set(k, v);
  return cambiarContrasenaAction({ ok: true, ts: 0 }, fd);
}

beforeEach(() => {
  resetRateLimitStoreForTests();
  usuarios.clear();
  usuarios.set("ana", usuario("ana"));
  usuarios.set("beto", usuario("beto"));
  userFindUnique.mockReset();
  userFindUnique.mockImplementation(async ({ where }: { where: { id?: string; email?: string } }) =>
    [...usuarios.values()].find((u) => u.id === where.id || u.email === where.email) ?? null,
  );
  userUpdateMany.mockReset();
  userUpdateMany.mockImplementation(
    async ({
      where,
      data,
    }: {
      where: { id: string; passwordHash: string; activo: boolean };
      data: Partial<Usuario>;
    }) => {
      const u = usuarios.get(where.id);
      if (!u || u.passwordHash !== where.passwordHash || u.activo !== where.activo) {
        return { count: 0 };
      }
      usuarios.set(where.id, { ...u, ...data });
      return { count: 1 };
    },
  );
  renovarMock.mockReset();
  renovarMock.mockImplementation(async (huella: string) => {
    huellaJwt.mockResolvedValue(huella);
    return true;
  });
  authMock.mockReset();
  huellaJwt.mockReset();
  sesionDe("ana");
});

describe("cambiarContrasenaAction rechaza", () => {
  it("la contraseña actual incorrecta, con un mensaje genérico", async () => {
    expect(await cambiar({ actual: "otra-clave-9" })).toMatchObject({
      ok: false,
      field: "actual",
      error: "La contraseña actual no es correcta",
    });
    expect(userUpdateMany).not.toHaveBeenCalled();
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
    expect(userUpdateMany).not.toHaveBeenCalled();
  });

  it("una nueva de más de 72 bytes aunque tenga menos de 100 caracteres", async () => {
    const larga = "á".repeat(37);
    expect(Buffer.byteLength(larga, "utf8")).toBeGreaterThan(72);
    expect(await cambiar({ nueva: larga, confirmacion: larga })).toMatchObject({
      ok: false,
      field: "nueva",
      error: "La contraseña no puede superar 72 bytes.",
    });
    expect(userUpdateMany).not.toHaveBeenCalled();
  });

  it("a quien no tiene sesión", async () => {
    authMock.mockResolvedValue(null);
    await expect(cambiar({})).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(userUpdateMany).not.toHaveBeenCalled();
  });

  it("a un cajero, sin cambiar el hash", async () => {
    usuarios.set("caro", usuario("caro", "CAJERO"));
    sesionDe("caro");
    expect(await cambiar({ actual: "otra-clave-9" })).toMatchObject({
      ok: false,
      error: "No tiene permisos para realizar esta acción.",
    });
    expect(userUpdateMany).not.toHaveBeenCalled();
    expect(usuarios.get("caro")!.passwordHash).toBe(HASH_ACTUAL);
  });

  it("los intentos por encima del límite, aunque la contraseña sea correcta", async () => {
    for (let i = 0; i < LIMITES.cambiarContrasena.max; i++) {
      await cambiar({ actual: "otra-clave-9" });
    }
    expect(await cambiar({})).toMatchObject({
      ok: false,
      error: expect.stringMatching(/Demasiados intentos/),
    });
    expect(userUpdateMany).not.toHaveBeenCalled();
  });

  it("un error de base sin filtrar el detalle", async () => {
    const fila = usuarios.get("ana")!;
    userFindUnique
      .mockResolvedValueOnce(fila)
      .mockRejectedValueOnce(new Error("connection refused to neon.tech secret=abc"));
    const r = await cambiar({});
    expect(r).toMatchObject({
      ok: false,
      error: "No se pudo cambiar la contraseña. Intente de nuevo.",
    });
    expect(JSON.stringify(r)).not.toMatch(/neon|secret|connection/i);
  });

  it("una carrera si el hash leído ya no es el vigente", async () => {
    userUpdateMany.mockResolvedValue({ count: 0 });
    expect(await cambiar({})).toMatchObject({
      ok: false,
      error: "No se pudo cambiar la contraseña. Intente de nuevo.",
    });
    expect(renovarMock).not.toHaveBeenCalled();
    expect(usuarios.get("ana")!.passwordHash).toBe(HASH_ACTUAL);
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

  it("actualiza solo si el hash leído sigue vigente y el usuario está activo", async () => {
    await cambiarOk();
    expect(userUpdateMany).toHaveBeenCalledWith({
      where: { id: "ana", passwordHash: HASH_ACTUAL, activo: true },
      data: { passwordHash: expect.any(String) },
    });
  });

  it("ignora un id enviado en el formulario: solo cambia al usuario de la sesión", async () => {
    await cambiarOk({ id: "beto", userId: "beto" });
    expect(usuarios.get("beto")!.passwordHash).toBe(HASH_ACTUAL);
    expect(usuarios.get("ana")!.passwordHash).not.toBe(HASH_ACTUAL);
  });

  it("mantiene la sesión actual y vence las demás", async () => {
    const huellaAnterior = await huellaJwt();
    await cambiarOk();
    expect(await cargarUsuarioVigente()).toMatchObject({ estado: "ok" });

    huellaJwt.mockResolvedValue(huellaAnterior);
    expect(await cargarUsuarioVigente()).toEqual({ estado: "expirada" });
  });

  it("no toma la huella de la sesión que ve el navegador", async () => {
    authMock.mockResolvedValue({
      user: {
        id: "ana",
        role: "ADMIN",
        tiendaId: "tienda-1",
        huellaClave: huellaDeClave(HASH_ACTUAL),
      },
    });
    huellaJwt.mockResolvedValue(undefined);
    expect(await cargarUsuarioVigente()).toEqual({ estado: "expirada" });
  });

  it("vence una sesión emitida antes de que existiera la huella", async () => {
    huellaJwt.mockResolvedValue(undefined);
    expect(await cargarUsuarioVigente()).toEqual({ estado: "expirada" });
  });

  it("renueva la sesión aunque el límite de login ya esté agotado", async () => {
    for (let i = 0; i < LIMITES.login.max; i++) {
      checkRateLimit("login:unknown:ana@ejemplo.com", LIMITES.login.max, LIMITES.login.windowMs);
    }
    await expect(
      autorizarCredenciales({ email: "ana@ejemplo.com", password: ACTUAL }),
    ).rejects.toThrow();

    await cambiarOk();
    expect(renovarMock).toHaveBeenCalledWith(huellaDeClave(usuarios.get("ana")!.passwordHash));
    expect(await cargarUsuarioVigente()).toMatchObject({ estado: "ok" });
  });

  it("si no se puede renovar la sesión, el cambio igual queda hecho", async () => {
    renovarMock.mockResolvedValue(false);
    await expect(cambiar({})).rejects.toThrow("NEXT_REDIRECT:/login?contrasena=1");
    expect(await compare(NUEVA, usuarios.get("ana")!.passwordHash)).toBe(true);
  });
});
