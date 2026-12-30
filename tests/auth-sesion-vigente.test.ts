import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { huellaDeClave } from "@/lib/huella-clave";

/**
 * Comportamiento de la revalidación de sesión contra la DB (A1) y del
 * corte del bucle `/` ↔ `/login` para JWT de usuarios inactivos/borrados.
 */

const authMock = vi.hoisted(() => vi.fn());
const signOutMock = vi.hoisted(() => vi.fn());
const userFindUnique = vi.hoisted(() => vi.fn());
const tiendaFindUnique = vi.hoisted(() => vi.fn());
const retiroFindMany = vi.hoisted(() => vi.fn());
const gastoFindMany = vi.hoisted(() => vi.fn());
const transferenciaFindMany = vi.hoisted(() => vi.fn());
const cargarCierreDelPeriodo = vi.hoisted(() => vi.fn());

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  // En Node no hay request scope de RSC: sin esto `cache()` memoiza para
  // siempre y las pruebas se contaminan entre sí.
  return { ...actual, cache: <T extends (...args: never[]) => unknown>(fn: T) => fn };
});

vi.mock("@/auth", () => ({
  auth: authMock,
  signOut: signOutMock,
}));

vi.mock("@/lib/renovar-sesion", () => ({
  huellaDelJwt: async () => huellaDeClave("hash-vigente"),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: userFindUnique },
    tienda: { findUnique: tiendaFindUnique },
    retiro: { findMany: retiroFindMany },
    gasto: { findMany: gastoFindMany },
    transferenciaDia: { findMany: transferenciaFindMany },
  },
}));

vi.mock("@/server/cierre-periodo", () => ({
  cargarCierreDelPeriodo: (...args: unknown[]) => cargarCierreDelPeriodo(...args),
}));

vi.mock("@/app/login/login-form", () => ({
  LoginForm: ({ from }: { from: string }) =>
    createElement("div", { "data-testid": "login-form", "data-from": from }, "formulario"),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    const err = new Error(`NEXT_REDIRECT:${url}`);
    (err as Error & { digest?: string }).digest =
      `NEXT_REDIRECT;replace;${url};307;`;
    throw err;
  },
}));

function destinoRedirect(err: unknown): string | null {
  if (!(err instanceof Error)) return null;
  const conDigest = err as Error & { digest?: string };
  if (conDigest.digest?.startsWith("NEXT_REDIRECT;")) {
    return conDigest.digest.split(";")[2] ?? null;
  }
  if (err.message.startsWith("NEXT_REDIRECT:")) {
    return err.message.slice("NEXT_REDIRECT:".length);
  }
  return null;
}

async function expectRedirect(
  fn: () => Promise<unknown>,
  destino: string,
) {
  try {
    await fn();
    expect.fail(`se esperaba redirect a ${destino}`);
  } catch (err) {
    expect(destinoRedirect(err)).toBe(destino);
  }
}

const JWT_ADMIN = {
  user: {
    id: "user-1",
    role: "ADMIN" as const,
    tiendaId: "tienda-1",
    huellaClave: huellaDeClave("hash-vigente"),
    name: "Admin Stale",
    email: "admin@ejemplo.com",
  },
};

const FILA_ACTIVA_ADMIN = {
  id: "user-1",
  role: "ADMIN" as const,
  nombre: "Admin",
  email: "admin@ejemplo.com",
  activo: true,
  tiendaId: "tienda-1",
  passwordHash: "hash-vigente",
};

const FILA_INACTIVA = { ...FILA_ACTIVA_ADMIN, activo: false };
const FILA_CAJERO = { ...FILA_ACTIVA_ADMIN, role: "CAJERO" as const };

const INVALIDAR_INACTIVE = "/api/auth/invalidar-sesion?reason=inactive";
const INVALIDAR_EXPIRED = "/api/auth/invalidar-sesion?reason=expired";

beforeEach(() => {
  authMock.mockReset();
  signOutMock.mockReset();
  signOutMock.mockResolvedValue(undefined);
  userFindUnique.mockReset();
  tiendaFindUnique.mockReset();
  retiroFindMany.mockReset();
  gastoFindMany.mockReset();
  transferenciaFindMany.mockReset();
  cargarCierreDelPeriodo.mockReset();
  tiendaFindUnique.mockResolvedValue({
    id: "tienda-1",
    nombre: "Tienda Demo",
    diaCorte: 1,
  });
});

describe("requireSesionVigente / requireTiendaId / requireAdminPage", () => {
  it("manda a invalidar-sesion un JWT válido de usuario con activo=false", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(FILA_INACTIVA);

    const {
      requireSesionVigente,
      requireTiendaId,
      requireAdminPage,
    } = await import("@/lib/auth-guard");

    await expectRedirect(() => requireSesionVigente(), INVALIDAR_INACTIVE);
    await expectRedirect(() => requireTiendaId(), INVALIDAR_INACTIVE);
    await expectRedirect(() => requireAdminPage(), INVALIDAR_INACTIVE);
  });

  it("manda a invalidar-sesion un JWT de usuario borrado en la DB", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(null);

    const { requireSesionVigente } = await import("@/lib/auth-guard");
    await expectRedirect(() => requireSesionVigente(), INVALIDAR_EXPIRED);
  });

  it("devuelve userId, tiendaId y rol frescos de la DB (no del JWT)", async () => {
    authMock.mockResolvedValue({
      user: {
        id: "user-1",
        role: "ADMIN",
        tiendaId: "tienda-jwt-stale",
        huellaClave: huellaDeClave("hash-vigente"),
        name: "Stale",
        email: "a@b.com",
      },
    });
    userFindUnique.mockResolvedValue({
      ...FILA_ACTIVA_ADMIN,
      tiendaId: "tienda-db-real",
      role: "CAJERO",
    });

    const { requireSesionVigente } = await import("@/lib/auth-guard");
    const sesion = await requireSesionVigente();
    expect(sesion).toEqual({
      userId: "user-1",
      tiendaId: "tienda-db-real",
      rol: "CAJERO",
    });
  });

  it("redirige a /forbidden si el JWT dice ADMIN pero la DB dice CAJERO", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(FILA_CAJERO);

    const { requireAdminPage, requireSesionVigente } =
      await import("@/lib/auth-guard");

    await expect(requireSesionVigente()).resolves.toEqual({
      userId: "user-1",
      tiendaId: "tienda-1",
      rol: "CAJERO",
    });
    await expectRedirect(() => requireAdminPage(), "/forbidden");
  });
});

describe("GET /api/exportar", () => {
  it("responde 401 JSON cuando el usuario está inactivo (JWT todavía válido)", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(FILA_INACTIVA);

    const { GET } = await import("@/app/api/exportar/route");
    const res = await GET(
      new Request("http://localhost/api/exportar?archivo=gastos"),
    );
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
    expect(gastoFindMany).not.toHaveBeenCalled();
  });

  it("responde 401 JSON cuando el usuario fue borrado de la DB", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(null);

    const { GET } = await import("@/app/api/exportar/route");
    const res = await GET(
      new Request("http://localhost/api/exportar?archivo=gastos"),
    );
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });

  it("responde 403 en export admin si el rol en DB es CAJERO (JWT decía ADMIN)", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(FILA_CAJERO);

    const { GET } = await import("@/app/api/exportar/route");
    const res = await GET(
      new Request("http://localhost/api/exportar?archivo=retiros"),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "forbidden" });
    expect(retiroFindMany).not.toHaveBeenCalled();
  });

  it("permite export de gastos a un cajero vigente", async () => {
    authMock.mockResolvedValue({
      user: {
        id: "user-1",
        role: "CAJERO",
        tiendaId: "tienda-1",
        huellaClave: huellaDeClave("hash-vigente"),
        name: "Cajero",
        email: "cajero@ejemplo.com",
      },
    });
    userFindUnique.mockResolvedValue(FILA_CAJERO);
    gastoFindMany.mockResolvedValue([]);

    const { GET } = await import("@/app/api/exportar/route");
    const res = await GET(
      new Request(
        "http://localhost/api/exportar?archivo=gastos&desde=2026-09-01&hasta=2026-09-30",
      ),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toMatch(/text\/csv/);
    expect(gastoFindMany).toHaveBeenCalled();
  });
});

describe("/login no rebota a / con JWT inactivo o borrado", () => {
  it("renderiza el formulario (no redirect) si el JWT es de un usuario inactivo", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(FILA_INACTIVA);

    const LoginPage = (await import("@/app/login/page")).default;
    const tree = await LoginPage({
      searchParams: Promise.resolve({ inactive: "1", from: "/retiros" }),
    });
    const html = renderToStaticMarkup(tree);
    expect(html).toContain("formulario");
    expect(html).toContain("desactivado");
  });

  it("renderiza el formulario (no redirect) si el JWT es de un usuario borrado", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(null);

    const LoginPage = (await import("@/app/login/page")).default;
    const tree = await LoginPage({
      searchParams: Promise.resolve({ expired: "1" }),
    });
    const html = renderToStaticMarkup(tree);
    expect(html).toContain("formulario");
    expect(html).toContain("desactualizada");
  });

  it("sí redirige a / si el usuario sigue activo en la DB", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(FILA_ACTIVA_ADMIN);

    const LoginPage = (await import("@/app/login/page")).default;
    await expectRedirect(
      () =>
        LoginPage({
          searchParams: Promise.resolve({ from: "/gastos" }),
        }),
      "/gastos",
    );
  });
});

describe("GET /api/auth/invalidar-sesion", () => {
  it("limpia la cookie de sesión y redirige a /login?inactive=1", async () => {
    const { GET } = await import("@/app/api/auth/invalidar-sesion/route");
    const res = await GET(
      new Request("http://localhost/api/auth/invalidar-sesion?reason=inactive"),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost/login?inactive=1",
    );
    expect(signOutMock).toHaveBeenCalledWith({ redirect: false });
    const setCookie = res.headers.getSetCookie?.() ?? [];
    const joined = setCookie.join("\n");
    expect(joined).toMatch(/authjs\.session-token=/);
    expect(joined).toMatch(/Max-Age=0|max-age=0/i);
  });

  it("limpia la cookie y redirige a /login?expired=1", async () => {
    const { GET } = await import("@/app/api/auth/invalidar-sesion/route");
    const res = await GET(
      new Request("http://localhost/api/auth/invalidar-sesion?reason=expired"),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost/login?expired=1",
    );
  });

  it("normaliza un reason desconocido a expired", async () => {
    const { GET } = await import("@/app/api/auth/invalidar-sesion/route");
    const res = await GET(
      new Request(
        "http://localhost/api/auth/invalidar-sesion?reason=whatever",
      ),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost/login?expired=1",
    );
  });

  it("normalizarRazonInvalidacion solo acepta inactive|expired", async () => {
    const { normalizarRazonInvalidacion } = await import(
      "@/lib/invalidar-sesion"
    );
    expect(normalizarRazonInvalidacion("inactive")).toBe("inactive");
    expect(normalizarRazonInvalidacion("expired")).toBe("expired");
    expect(normalizarRazonInvalidacion(null)).toBe("expired");
    expect(normalizarRazonInvalidacion("admin")).toBe("expired");
  });
});
