import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Comportamiento de la revalidación de sesión contra la DB (A1).
 *
 * El JWT puede seguir válido después de desactivar o bajar de rol a un
 * usuario: estas pruebas fijan que `requireSesionVigente`,
 * `requireTiendaId`, `requireAdminPage` y `/api/exportar` leen la fila
 * actual y rechazan ese JWT stale.
 */

const authMock = vi.hoisted(() => vi.fn());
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
};

const FILA_INACTIVA = { ...FILA_ACTIVA_ADMIN, activo: false };
const FILA_CAJERO = { ...FILA_ACTIVA_ADMIN, role: "CAJERO" as const };

beforeEach(() => {
  authMock.mockReset();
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
  it("rechaza un JWT válido de usuario con activo=false", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(FILA_INACTIVA);

    const {
      requireSesionVigente,
      requireTiendaId,
      requireAdminPage,
    } = await import("@/lib/auth-guard");

    await expectRedirect(() => requireSesionVigente(), "/login?inactive=1");
    await expectRedirect(() => requireTiendaId(), "/login?inactive=1");
    await expectRedirect(() => requireAdminPage(), "/login?inactive=1");
  });

  it("rechaza un JWT de usuario borrado en la DB", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(null);

    const { requireSesionVigente } = await import("@/lib/auth-guard");
    await expectRedirect(() => requireSesionVigente(), "/login?expired=1");
  });

  it("devuelve userId, tiendaId y rol frescos de la DB (no del JWT)", async () => {
    authMock.mockResolvedValue({
      user: {
        id: "user-1",
        role: "ADMIN",
        tiendaId: "tienda-jwt-stale",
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

    // La sesión sigue vigente como cajero…
    await expect(requireSesionVigente()).resolves.toEqual({
      userId: "user-1",
      tiendaId: "tienda-1",
      rol: "CAJERO",
    });
    // …pero la página de admin no lo deja pasar.
    await expectRedirect(() => requireAdminPage(), "/forbidden");
  });
});

describe("GET /api/exportar", () => {
  it("rechaza exportación cuando el usuario está inactivo (JWT todavía válido)", async () => {
    authMock.mockResolvedValue(JWT_ADMIN);
    userFindUnique.mockResolvedValue(FILA_INACTIVA);

    const { GET } = await import("@/app/api/exportar/route");
    await expectRedirect(
      () => GET(new Request("http://localhost/api/exportar?archivo=gastos")),
      "/login?inactive=1",
    );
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
