import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { huellaDeClave } from "@/lib/huella-clave";

/**
 * AppSec fase 2 (M1–M4, M6–M8) + polish de invalidar-sesión.
 * Tests de comportamiento con mocks de Prisma/auth — no source-grep.
 */

const authMock = vi.hoisted(() => vi.fn());
const signOutMock = vi.hoisted(() => vi.fn());
const signInMock = vi.hoisted(() => vi.fn());
const headersMock = vi.hoisted(() => vi.fn());
const userFindUnique = vi.hoisted(() => vi.fn());
const userUpdate = vi.hoisted(() => vi.fn());
const queryRaw = vi.hoisted(() => vi.fn());
const vinculoFindFirst = vi.hoisted(() => vi.fn());
const vinculoUpdate = vi.hoisted(() => vi.fn());
const vinculoUpdateMany = vi.hoisted(() => vi.fn());
const borradorFindFirst = vi.hoisted(() => vi.fn());
const borradorUpdateMany = vi.hoisted(() => vi.fn());
const transactionMock = vi.hoisted(() => vi.fn());

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, cache: <T extends (...args: never[]) => unknown>(fn: T) => fn };
});

vi.mock("@/auth", () => ({
  auth: authMock,
  signOut: signOutMock,
  signIn: signInMock,
}));

vi.mock("@/lib/renovar-sesion", () => ({
  huellaDelJwt: async () => huellaDeClave("hash-vigente"),
}));

vi.mock("next-auth", () => {
  class AuthError extends Error {
    type: string;
    constructor(message?: string) {
      super(message);
      this.type = "AuthError";
      this.name = "AuthError";
    }
  }
  class CredentialsSignin extends AuthError {
    code: string;
    constructor(code = "credentials") {
      super("CredentialsSignin");
      this.type = "CredentialsSignin";
      this.code = code;
      this.name = "CredentialsSignin";
    }
  }
  return { AuthError, CredentialsSignin };
});

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

vi.mock("next/cache", () => ({
  revalidatePath: () => {},
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    const err = new Error(`NEXT_REDIRECT:${url}`);
    (err as Error & { digest?: string }).digest =
      `NEXT_REDIRECT;replace;${url};307;`;
    throw err;
  },
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    $queryRaw: (...args: unknown[]) => queryRaw(...args),
    $transaction: (...args: unknown[]) => transactionMock(...args),
    user: {
      findUnique: (...args: unknown[]) => userFindUnique(...args),
      update: (...args: unknown[]) => userUpdate(...args),
    },
    telegramVinculo: {
      findFirst: (...args: unknown[]) => vinculoFindFirst(...args),
      update: (...args: unknown[]) => vinculoUpdate(...args),
      updateMany: (...args: unknown[]) => vinculoUpdateMany(...args),
    },
    ingestaBorrador: {
      findFirst: (...args: unknown[]) => borradorFindFirst(...args),
      updateMany: (...args: unknown[]) => borradorUpdateMany(...args),
    },
  },
}));

vi.mock("@/app/login/login-form", () => ({
  LoginForm: ({ from }: { from: string }) =>
    createElement("div", { "data-testid": "login-form", "data-from": from }, "formulario"),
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

const FILA_ACTIVA = {
  id: "user-1",
  role: "ADMIN" as const,
  nombre: "Admin",
  email: "admin@ejemplo.com",
  activo: true,
  tiendaId: "tienda-1",
  passwordHash: "hash-vigente",
};

beforeEach(async () => {
  authMock.mockReset();
  signOutMock.mockReset();
  signOutMock.mockResolvedValue(undefined);
  signInMock.mockReset();
  headersMock.mockReset();
  headersMock.mockResolvedValue({
    get: (name: string) =>
      name === "x-forwarded-for" ? "203.0.113.10" : null,
  });
  userFindUnique.mockReset();
  userUpdate.mockReset();
  queryRaw.mockReset();
  vinculoFindFirst.mockReset();
  vinculoUpdate.mockReset();
  vinculoUpdateMany.mockReset();
  borradorFindFirst.mockReset();
  borradorUpdateMany.mockReset();
  transactionMock.mockReset();

  const { resetRateLimitStoreForTests } = await import("@/lib/rate-limit");
  resetRateLimitStoreForTests();
});

// ---------------------------------------------------------------------------
// M1 — /api/health mínimo
// ---------------------------------------------------------------------------

describe("M1 GET /api/health", () => {
  it("responde { status: 'ok' } sin filtrar checks ni env cuando la DB contesta", async () => {
    queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    const { GET } = await import("@/app/api/health/route");
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ status: "ok" });
    expect(body).not.toHaveProperty("checks");
    expect(body).not.toHaveProperty("env");
    expect(body).not.toHaveProperty("ok");
    expect(JSON.stringify(body)).not.toMatch(/AUTH_SECRET|DATABASE_URL|counts|error:/i);
  });

  it("responde { status: 'error' } 503 sin filtrar el mensaje de la excepción", async () => {
    queryRaw.mockRejectedValue(new Error("connection refused to neon.tech secret=abc"));
    const { GET } = await import("@/app/api/health/route");
    const res = await GET();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body).toEqual({ status: "error" });
    expect(JSON.stringify(body)).not.toContain("neon.tech");
    expect(JSON.stringify(body)).not.toContain("secret");
  });
});

// ---------------------------------------------------------------------------
// M2 — rate limiting
// ---------------------------------------------------------------------------

describe("M2 rate limit (login, registro, vincularChat)", () => {
  it("checkRateLimit bloquea al superar max y poda entradas vencidas", async () => {
    const { checkRateLimit, resetRateLimitStoreForTests } = await import(
      "@/lib/rate-limit"
    );

    resetRateLimitStoreForTests();
    const now = 1_000_000;
    expect(checkRateLimit("k", 2, 60_000, now).ok).toBe(true);
    expect(checkRateLimit("k", 2, 60_000, now).ok).toBe(true);
    const blocked = checkRateLimit("k", 2, 60_000, now);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.retryAfterSec).toBeGreaterThan(0);

    // Ventana vencida: vuelve a permitir y reemplaza la entrada.
    expect(checkRateLimit("k", 2, 60_000, now + 61_000).ok).toBe(true);
  });

  it("checkRateLimit no crece sin tope (MAX_ENTRIES)", async () => {
    const {
      checkRateLimit,
      resetRateLimitStoreForTests,
      sizeRateLimitStoreForTests,
    } = await import("@/lib/rate-limit");
    resetRateLimitStoreForTests();
    const now = 2_000_000;
    for (let i = 0; i < 10_050; i++) {
      checkRateLimit(`flood-${i}`, 5, 60_000, now);
    }
    expect(sizeRateLimitStoreForTests()).toBeLessThanOrEqual(10_000);
  });

  it("authorize bloquea tras el límite sin llamar a prisma.user.findUnique", async () => {
    const { autorizarCredenciales, RateLimitedSignin } = await import(
      "@/lib/auth-credentials"
    );
    const { LIMITES, resetRateLimitStoreForTests } = await import(
      "@/lib/rate-limit"
    );
    resetRateLimitStoreForTests();
    userFindUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/auth/callback/credentials", {
      headers: { "x-forwarded-for": "198.51.100.20" },
    });
    const creds = { email: "brute@ejemplo.com", password: "x" };

    for (let i = 0; i < LIMITES.login.max; i++) {
      await autorizarCredenciales(creds, req);
    }
    expect(userFindUnique).toHaveBeenCalledTimes(LIMITES.login.max);

    userFindUnique.mockClear();
    await expect(autorizarCredenciales(creds, req)).rejects.toBeInstanceOf(
      RateLimitedSignin,
    );
    expect(userFindUnique).not.toHaveBeenCalled();
  });

  it("authorize sin Request también rate-limita (IP unknown) antes del findUnique", async () => {
    const { autorizarCredenciales, RateLimitedSignin } = await import(
      "@/lib/auth-credentials"
    );
    const { LIMITES, resetRateLimitStoreForTests } = await import(
      "@/lib/rate-limit"
    );
    resetRateLimitStoreForTests();
    userFindUnique.mockResolvedValue(null);

    const creds = { email: "sin-req@ejemplo.com", password: "x" };
    for (let i = 0; i < LIMITES.login.max; i++) {
      await autorizarCredenciales(creds);
    }
    userFindUnique.mockClear();
    await expect(autorizarCredenciales(creds)).rejects.toBeInstanceOf(
      RateLimitedSignin,
    );
    expect(userFindUnique).not.toHaveBeenCalled();
  });

  it("loginAction muestra el mensaje de rate limit y no consume un segundo token", async () => {
    const { loginAction } = await import("@/server/actions/auth");
    const { RateLimitedSignin } = await import("@/lib/auth-credentials");
    const {
      checkRateLimit,
      resetRateLimitStoreForTests,
      sizeRateLimitStoreForTests,
      LIMITES,
    } = await import("@/lib/rate-limit");

    resetRateLimitStoreForTests();
    // Un intento previo vía authorize deja 1 entrada en el store.
    checkRateLimit("login:203.0.113.10:a@b.com", LIMITES.login.max, LIMITES.login.windowMs);
    const sizeAntes = sizeRateLimitStoreForTests();

    const rateErr = new RateLimitedSignin(77);
    signInMock.mockRejectedValue(rateErr);

    const fd = new FormData();
    fd.set("email", "a@b.com");
    fd.set("password", "x");
    const blocked = await loginAction({ ok: true, ts: 0 }, fd);

    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.error).toMatch(/Demasiados intentos/i);
      expect(blocked.error).toContain("77");
    }
    expect(signInMock).toHaveBeenCalledTimes(1);
    // loginAction no llama checkRateLimit: el store no crece por este intento.
    expect(sizeRateLimitStoreForTests()).toBe(sizeAntes);
  });

  it("loginAction no cuenta dos veces: N signIn reales = N tokens, no 2N", async () => {
    const { loginAction } = await import("@/server/actions/auth");
    const { autorizarCredenciales } = await import("@/lib/auth-credentials");
    const { LIMITES, resetRateLimitStoreForTests } = await import(
      "@/lib/rate-limit"
    );
    resetRateLimitStoreForTests();
    userFindUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/auth/callback/credentials", {
      headers: { "x-forwarded-for": "203.0.113.10" },
    });

    // Simula lo que haría signIn: delegar en authorize (un solo consume).
    signInMock.mockImplementation(async (_provider: string, opts: { email: string; password: string }) => {
      await autorizarCredenciales(
        { email: opts.email, password: opts.password },
        req,
      );
      const redirectErr = new Error("NEXT_REDIRECT");
      (redirectErr as Error & { digest?: string }).digest =
        "NEXT_REDIRECT;replace;/;303;";
      throw redirectErr;
    });

    for (let i = 0; i < LIMITES.login.max; i++) {
      const fd = new FormData();
      fd.set("email", "doble@ejemplo.com");
      fd.set("password", "x");
      try {
        await loginAction({ ok: true, ts: 0 }, fd);
      } catch {
        // redirect tras authorize OK (user null → signIn fallaría en prod;
        // acá el mock redirige para simular un solo consume por intento)
      }
    }

    expect(userFindUnique).toHaveBeenCalledTimes(LIMITES.login.max);

    signInMock.mockImplementation(async (_provider: string, opts: { email: string; password: string }) => {
      await autorizarCredenciales(
        { email: opts.email, password: opts.password },
        req,
      );
    });
    userFindUnique.mockClear();
    const fd = new FormData();
    fd.set("email", "doble@ejemplo.com");
    fd.set("password", "x");
    const blocked = await loginAction({ ok: true, ts: 0 }, fd);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.error).toMatch(/Demasiados intentos/i);
    expect(userFindUnique).not.toHaveBeenCalled();
  });

  it("registroAction bloquea tras superar el límite por IP", async () => {
    const { registroAction } = await import("@/server/actions/registro");
    const { LIMITES } = await import("@/lib/rate-limit");

    // Agotar el cupo con payloads inválidos (no tocan Prisma de creación).
    for (let i = 0; i < LIMITES.registro.max; i++) {
      const fd = new FormData();
      fd.set("email", "malo");
      fd.set("password", "corta");
      fd.set("nombre", "a");
      fd.set("nombreTienda", "a");
      fd.set("slug", "!");
      const r = await registroAction({ ok: true, ts: 0 }, fd);
      expect(r.ok).toBe(false);
    }

    const fd = new FormData();
    fd.set("email", "nuevo@ejemplo.com");
    fd.set("password", "password123");
    fd.set("nombre", "Dueño");
    fd.set("nombreTienda", "Mi Tienda");
    fd.set("slug", "mi-tienda");
    const blocked = await registroAction({ ok: true, ts: 0 }, fd);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.error).toMatch(/Demasiados intentos/i);
  });

  it("vincularChat responde rate-limit sin consultar códigos", async () => {
    const { vincularChat } = await import("@/server/telegram-vinculo");
    const { LIMITES } = await import("@/lib/rate-limit");

    vinculoFindFirst.mockResolvedValue(null);
    for (let i = 0; i < LIMITES.vincularChat.max; i++) {
      await vincularChat("chat-1", "AAAAAA");
    }
    vinculoFindFirst.mockClear();
    const msg = await vincularChat("chat-1", "BBBBBB");
    expect(msg).toMatch(/Demasiados intentos/i);
    expect(vinculoFindFirst).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// M3 — sanitizar from
// ---------------------------------------------------------------------------

describe("M3 sanitizarRutaRedirect", () => {
  it("acepta rutas relativas seguras y rechaza open redirects", async () => {
    const { sanitizarRutaRedirect } = await import("@/lib/redirect");
    expect(sanitizarRutaRedirect("/gastos")).toBe("/gastos");
    expect(sanitizarRutaRedirect("/retiros?mes=2026-09")).toBe(
      "/retiros?mes=2026-09",
    );
    expect(sanitizarRutaRedirect("//evil.com")).toBe("/");
    expect(sanitizarRutaRedirect("/\\evil.com")).toBe("/");
    expect(sanitizarRutaRedirect("https://evil.com")).toBe("/");
    expect(sanitizarRutaRedirect("http://evil.com")).toBe("/");
    expect(sanitizarRutaRedirect("javascript:alert(1)")).toBe("/");
    expect(sanitizarRutaRedirect("")).toBe("/");
    expect(sanitizarRutaRedirect(null)).toBe("/");
    expect(sanitizarRutaRedirect("/gastos\nSet-Cookie:x=1")).toBe("/");
  });

  it("login con from malicioso redirige a / y el form recibe destino limpio", async () => {
    authMock.mockResolvedValue({
      user: {
        id: "user-1",
        role: "ADMIN",
        tiendaId: "tienda-1",
        huellaClave: huellaDeClave("hash-vigente"),
        email: "admin@ejemplo.com",
      },
    });
    userFindUnique.mockResolvedValue(FILA_ACTIVA);

    const LoginPage = (await import("@/app/login/page")).default;
    try {
      await LoginPage({
        searchParams: Promise.resolve({ from: "//evil.com/phish" }),
      });
      expect.fail("se esperaba redirect");
    } catch (err) {
      expect(destinoRedirect(err)).toBe("/");
    }
  });

  it("login sin sesión pasa from sanitizado al formulario", async () => {
    authMock.mockResolvedValue(null);
    const LoginPage = (await import("@/app/login/page")).default;
    const tree = await LoginPage({
      searchParams: Promise.resolve({ from: "/\\evil.com" }),
    });
    const html = renderToStaticMarkup(tree);
    expect(html).toContain('data-from="/"');
    expect(html).not.toContain("evil.com");
  });
});

// ---------------------------------------------------------------------------
// M4 — next.config headers
// ---------------------------------------------------------------------------

describe("M4 next.config security headers", () => {
  it("desactiva poweredByHeader y declara los headers de seguridad", async () => {
    const mod = await import("../next.config");
    const config = mod.default;
    expect(config.poweredByHeader).toBe(false);
    expect(typeof config.headers).toBe("function");
    const rules = await config.headers!();
    expect(rules.length).toBeGreaterThan(0);
    const headers = rules[0].headers;
    const byKey = Object.fromEntries(headers.map((h) => [h.key, h.value]));

    expect(byKey["X-Content-Type-Options"]).toBe("nosniff");
    expect(byKey["X-Frame-Options"]).toBe("DENY");
    expect(byKey["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(byKey["Permissions-Policy"]).toMatch(/camera=\(\)/);
    expect(byKey["Strict-Transport-Security"]).toMatch(/max-age=/);
    expect(byKey["Content-Security-Policy"]).toMatch(/frame-ancestors 'none'/);
    expect(byKey["Content-Security-Policy"]).toMatch(/default-src 'self'/);
  });
});

// ---------------------------------------------------------------------------
// M6 — money parsers
// ---------------------------------------------------------------------------

describe("M6 parseMoneyString / parseOptionalMoneyString", () => {
  it("acepta enteros no negativos y formato COP con miles", async () => {
    const {
      parseMoneyString,
      parseOptionalMoneyString,
      MAX_DINERO_CIERRE,
    } = await import("@/lib/cierre-money");

    expect(parseMoneyString("")).toBe(0);
    expect(parseMoneyString("100000")).toBe(100000);
    expect(parseMoneyString("100.000")).toBe(100000);
    expect(parseMoneyString("$180.000")).toBe(180000);
    expect(parseMoneyString(String(MAX_DINERO_CIERRE))).toBe(MAX_DINERO_CIERRE);
    expect(parseOptionalMoneyString("")).toBeNull();
    expect(parseOptionalMoneyString("   ")).toBeNull();
    expect(parseOptionalMoneyString("50000")).toBe(50000);
  });

  it("rechaza negativos, NaN, Infinity, científicos, decimales y overflow", async () => {
    const {
      parseMoneyString,
      parseOptionalMoneyString,
      MAX_DINERO_CIERRE,
    } = await import("@/lib/cierre-money");

    expect(parseMoneyString("-1")).toBeNull();
    expect(parseMoneyString("-1000")).toBeNull();
    expect(parseMoneyString("NaN")).toBeNull();
    expect(parseMoneyString("Infinity")).toBeNull();
    expect(parseMoneyString("1e6")).toBeNull();
    expect(parseMoneyString("1E10")).toBeNull();
    expect(parseMoneyString("12.5")).toBeNull();
    expect(parseMoneyString("12,50")).toBeNull();
    expect(parseMoneyString(String(MAX_DINERO_CIERRE + 1))).toBeNull();
    expect(parseMoneyString("9".repeat(12))).toBeNull();
    expect(parseOptionalMoneyString("-5")).toBeUndefined();
    expect(parseOptionalMoneyString("1e3")).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// M7 — claim atómico en confirmarBorrador
// ---------------------------------------------------------------------------

describe("M7 confirmarBorrador claim atómico", () => {
  it("si updateMany devuelve count 0, no crea registros y reporta ya cargado", async () => {
    const fecha = new Date("2026-12-10T00:00:00.000Z");
    borradorFindFirst.mockResolvedValue({
      id: "borrador-1",
      tiendaId: "tienda-1",
      estado: "PENDIENTE",
      lineas: [
        {
          id: "lin-1",
          orden: 1,
          tipo: "GASTO",
          fecha,
          descripcion: "Postobón",
          valor: 10000,
          cajaApertura: null,
          efectivoGuardado: null,
          pagadoCon: "CAJA",
          saleDe: null,
          tipoRetiro: null,
          nota: null,
          incluir: true,
        },
      ],
    });

    const gastoCreate = vi.fn();
    transactionMock.mockImplementation(async (fn: (tx: unknown) => Promise<void>) => {
      const tx = {
        ingestaBorrador: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
        proveedor: { upsert: vi.fn() },
        gasto: { create: gastoCreate },
        ingestaLinea: { update: vi.fn() },
      };
      await fn(tx);
    });

    const { confirmarBorrador } = await import("@/server/ingesta-core");
    const r = await confirmarBorrador({
      borradorId: "borrador-1",
      tiendaId: "tienda-1",
      userId: "user-1",
    });

    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores[0]).toMatch(/ya fue cargado/i);
    expect(gastoCreate).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// M8 — vinculoDelChat + revocación al desactivar
// ---------------------------------------------------------------------------

describe("M8 Telegram vinculoDelChat y revocación", () => {
  it("vinculoDelChat exige user.activo=true en el where", async () => {
    vinculoFindFirst.mockResolvedValue(null);
    const { vinculoDelChat } = await import("@/server/telegram-vinculo");
    await vinculoDelChat("chat-99");
    expect(vinculoFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          chatId: "chat-99",
          activo: true,
          user: { activo: true },
        }),
      }),
    );
  });

  it("vinculoDelChat no devuelve vínculo si el usuario está inactivo", async () => {
    vinculoFindFirst.mockResolvedValue(null);
    const { vinculoDelChat } = await import("@/server/telegram-vinculo");
    expect(await vinculoDelChat("chat-99")).toBeNull();
  });

  it("toggleUsuarioAction revoca vínculos al desactivar", async () => {
    authMock.mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN", tiendaId: "tienda-1", huellaClave: huellaDeClave("hash-vigente") },
    });
    const adminFila = {
      id: "admin-1",
      role: "ADMIN" as const,
      nombre: "Admin",
      email: "admin@ejemplo.com",
      activo: true,
      tiendaId: "tienda-1",
      passwordHash: "hash-vigente",
    };
    userFindUnique.mockImplementation(async (args: { where: { id: string } }) => {
      if (args.where.id === "admin-1") return adminFila;
      if (args.where.id === "cajero-1") {
        return { id: "cajero-1", tiendaId: "tienda-1", activo: true };
      }
      return null;
    });
    userUpdate.mockResolvedValue({});
    vinculoUpdateMany.mockResolvedValue({ count: 2 });

    const { toggleUsuarioAction } = await import("@/server/actions/usuarios");
    const fd = new FormData();
    fd.set("id", "cajero-1");
    await toggleUsuarioAction(fd);

    expect(userUpdate).toHaveBeenCalledWith({
      where: { id: "cajero-1" },
      data: { activo: false },
    });
    expect(vinculoUpdateMany).toHaveBeenCalledWith({
      where: { userId: "cajero-1", activo: true },
      data: { activo: false },
    });
  });
});

// ---------------------------------------------------------------------------
// Phase 1 polish — invalidar-sesion no tumba sesión activa
// ---------------------------------------------------------------------------

describe("GET /api/auth/invalidar-sesion guarda sesión activa", () => {
  it("si el usuario está vigente, redirige a / sin signOut ni borrar cookies", async () => {
    authMock.mockResolvedValue({
      user: { id: "user-1", role: "ADMIN", tiendaId: "tienda-1", huellaClave: huellaDeClave("hash-vigente") },
    });
    userFindUnique.mockResolvedValue(FILA_ACTIVA);

    const { GET } = await import("@/app/api/auth/invalidar-sesion/route");
    const res = await GET(
      new Request("http://localhost/api/auth/invalidar-sesion?reason=inactive"),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/");
    expect(signOutMock).not.toHaveBeenCalled();
    const setCookie = res.headers.getSetCookie?.() ?? [];
    expect(setCookie.join("\n")).not.toMatch(/authjs\.session-token=/);
  });

  it("si el usuario está inactivo, sigue limpiando cookies y manda al login", async () => {
    authMock.mockResolvedValue({
      user: { id: "user-1", role: "ADMIN", tiendaId: "tienda-1", huellaClave: huellaDeClave("hash-vigente") },
    });
    userFindUnique.mockResolvedValue({ ...FILA_ACTIVA, activo: false });

    const { GET } = await import("@/app/api/auth/invalidar-sesion/route");
    const res = await GET(
      new Request("http://localhost/api/auth/invalidar-sesion?reason=inactive"),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost/login?inactive=1",
    );
    expect(signOutMock).toHaveBeenCalledWith({ redirect: false });
  });
});
