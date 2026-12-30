import { beforeEach, describe, expect, it, vi } from "vitest";
import { huellaDeClave } from "@/lib/huella-clave";

/**
 * AppSec fase 3 (B1–B7, I2).
 * Tests de comportamiento con mocks de Prisma/auth — no source-grep.
 */

const authMock = vi.hoisted(() => vi.fn());
const headersMock = vi.hoisted(() => vi.fn());
const userFindUnique = vi.hoisted(() => vi.fn());
const tiendaFindUnique = vi.hoisted(() => vi.fn());
const gastoCreate = vi.hoisted(() => vi.fn());
const retiroCreate = vi.hoisted(() => vi.fn());
const proveedorUpsert = vi.hoisted(() => vi.fn());
const borradorCreate = vi.hoisted(() => vi.fn());
const proveedorFindMany = vi.hoisted(() => vi.fn());
const randomIntMock = vi.hoisted(() => vi.fn());
const lectorLeer = vi.hoisted(() => vi.fn());
const consoleErrorMock = vi.hoisted(() => vi.fn());
const hashMock = vi.hoisted(() => vi.fn());
const transactionMock = vi.hoisted(() => vi.fn());
const tiendaCreate = vi.hoisted(() => vi.fn());
const userCreate = vi.hoisted(() => vi.fn());

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, cache: <T extends (...args: never[]) => unknown>(fn: T) => fn };
});

vi.mock("@/auth", () => ({
  auth: authMock,
  signOut: vi.fn(),
  signIn: vi.fn(),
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

vi.mock("node:crypto", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:crypto")>();
  return {
    ...actual,
    randomInt: (...args: number[]) => randomIntMock(...args),
  };
});

vi.mock("bcryptjs", () => ({
  hash: (...args: unknown[]) => hashMock(...args),
  compare: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => userFindUnique(...args),
      create: (...args: unknown[]) => userCreate(...args),
    },
    tienda: {
      findUnique: (...args: unknown[]) => tiendaFindUnique(...args),
      create: (...args: unknown[]) => tiendaCreate(...args),
    },
    gasto: {
      create: (...args: unknown[]) => gastoCreate(...args),
    },
    retiro: {
      create: (...args: unknown[]) => retiroCreate(...args),
    },
    proveedor: {
      upsert: (...args: unknown[]) => proveedorUpsert(...args),
      findMany: (...args: unknown[]) => proveedorFindMany(...args),
    },
    ingestaBorrador: {
      create: (...args: unknown[]) => borradorCreate(...args),
    },
    $transaction: (...args: unknown[]) => transactionMock(...args),
  },
}));

vi.mock("@/lib/vision", () => ({
  lectorActivo: () => ({
    nombre: "mock-lector",
    leer: (...args: unknown[]) => lectorLeer(...args),
  }),
}));

const FILA_ADMIN = {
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
  headersMock.mockReset();
  headersMock.mockResolvedValue({ get: () => null });
  userFindUnique.mockReset();
  tiendaFindUnique.mockReset();
  gastoCreate.mockReset();
  retiroCreate.mockReset();
  proveedorUpsert.mockReset();
  borradorCreate.mockReset();
  proveedorFindMany.mockReset();
  proveedorFindMany.mockResolvedValue([]);
  lectorLeer.mockReset();
  consoleErrorMock.mockReset();
  vi.spyOn(console, "error").mockImplementation(consoleErrorMock);
  hashMock.mockReset();
  hashMock.mockResolvedValue("hash-falso");
  tiendaCreate.mockReset();
  userCreate.mockReset();
  transactionMock.mockReset();
  transactionMock.mockImplementation(async (fn: unknown) => {
    if (typeof fn === "function") {
      return (fn as (tx: unknown) => Promise<unknown>)({
        gasto: { create: gastoCreate },
        retiro: { create: retiroCreate },
        proveedor: { upsert: proveedorUpsert },
        tienda: { create: tiendaCreate },
        user: { create: userCreate },
      });
    }
    return fn;
  });

  randomIntMock.mockReset();
  randomIntMock.mockImplementation((max: number) => {
    if (typeof max !== "number" || max <= 0) return 0;
    return 0;
  });

  const { resetRateLimitStoreForTests } = await import("@/lib/rate-limit");
  resetRateLimitStoreForTests();
});

// ---------------------------------------------------------------------------
// B1 — CSV formula neutralization
// ---------------------------------------------------------------------------

describe("B1 celdaCsv / documentoCsv formula neutralization", () => {
  it("prefija fórmulas y deja números (incl. negativos) sin apostrofe", async () => {
    const { celdaCsv, documentoCsv } = await import("@/lib/csv");

    expect(celdaCsv("=CMD")).toBe("'=CMD");
    expect(celdaCsv("+1234")).toBe("'+1234");
    expect(celdaCsv("-pago")).toBe("'-pago");
    expect(celdaCsv("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(celdaCsv("\t=HIDDEN")).toBe("'\t=HIDDEN");
    expect(celdaCsv(" =1+1")).toBe("' =1+1");
    expect(celdaCsv("hola")).toBe("hola");

    // Números tipados: el descuadre negativo del Excel no se corrompe.
    expect(celdaCsv(-93777)).toBe("-93777");
    expect(celdaCsv(2750878)).toBe("2750878");
    expect(celdaCsv(0)).toBe("0");

    const doc = documentoCsv([
      ["Nota", "Valor"],
      ["=HYPERLINK(\"http://evil\")", -100],
    ]);
    expect(doc).toContain("'=HYPERLINK");
    expect(doc).toContain(";-100");
  });
});

// ---------------------------------------------------------------------------
// B2 — timing-safe TELEGRAM_WEBHOOK_SECRET
// ---------------------------------------------------------------------------

describe("B2 secretoWebhookCoincide / webhook Telegram", () => {
  it("acepta el secreto correcto y rechaza el incorrecto o ausente", async () => {
    const { secretoWebhookCoincide } = await import("@/lib/telegram");
    expect(secretoWebhookCoincide("secreto-ok", "secreto-ok")).toBe(true);
    expect(secretoWebhookCoincide("secreto-mal", "secreto-ok")).toBe(false);
    expect(secretoWebhookCoincide(null, "secreto-ok")).toBe(false);
    expect(secretoWebhookCoincide(undefined, "secreto-ok")).toBe(false);
    // Distinto largo: no tira y no coincide.
    expect(secretoWebhookCoincide("corto", "un-secreto-mucho-mas-largo")).toBe(
      false,
    );
  });

  it("POST /api/telegram responde 401 con token inválido y 200 con el bueno", async () => {
    const prev = process.env.TELEGRAM_WEBHOOK_SECRET;
    process.env.TELEGRAM_WEBHOOK_SECRET = "webhook-secret-fase3";

    const { POST } = await import("@/app/api/telegram/route");

    const bad = await POST(
      new Request("http://localhost/api/telegram", {
        method: "POST",
        headers: { "x-telegram-bot-api-secret-token": "nope" },
        body: "{}",
      }),
    );
    expect(bad.status).toBe(401);

    const missing = await POST(
      new Request("http://localhost/api/telegram", {
        method: "POST",
        body: "{}",
      }),
    );
    expect(missing.status).toBe(401);

    const ok = await POST(
      new Request("http://localhost/api/telegram", {
        method: "POST",
        headers: {
          "x-telegram-bot-api-secret-token": "webhook-secret-fase3",
          "content-type": "application/json",
        },
        body: JSON.stringify({ update_id: 1 }),
      }),
    );
    expect(ok.status).toBe(200);

    if (prev === undefined) delete process.env.TELEGRAM_WEBHOOK_SECRET;
    else process.env.TELEGRAM_WEBHOOK_SECRET = prev;
  });
});

// ---------------------------------------------------------------------------
// B3 — CSPRNG en generaCodigo
// ---------------------------------------------------------------------------

describe("B3 generaCodigo usa crypto.randomInt", () => {
  it("sin inyector llama randomInt y produce código válido", async () => {
    randomIntMock.mockImplementation(() => 0);
    const { generaCodigo, LARGO_CODIGO } = await import("@/lib/telegram");
    const codigo = generaCodigo();
    expect(codigo).toHaveLength(LARGO_CODIGO);
    expect(codigo).toMatch(/^[A-HJ-NP-Z2-9]+$/);
    expect(randomIntMock).toHaveBeenCalled();
    expect(randomIntMock.mock.calls[0]?.[0]).toBe(32);
  });

  it("el inyector de tests sigue funcionando sin tocar randomInt", async () => {
    randomIntMock.mockClear();
    const { generaCodigo } = await import("@/lib/telegram");
    expect(generaCodigo(() => 0)).toMatch(/^A+$/);
  });
});

// ---------------------------------------------------------------------------
// B4 — Zod en Undo snapshots
// ---------------------------------------------------------------------------

describe("B4 restaurarGastoAction / restaurarRetiroAction validan snapshot", () => {
  beforeEach(() => {
    authMock.mockResolvedValue({
      user: {
        id: "user-1",
        role: "ADMIN",
        tiendaId: "tienda-1",
        huellaClave: huellaDeClave("hash-vigente"),
        email: "admin@ejemplo.com",
      },
    });
    userFindUnique.mockResolvedValue(FILA_ADMIN);
  });

  it("rechaza gasto con campos extra o tipos inválidos y no inserta", async () => {
    const { restaurarGastoAction } = await import("@/server/actions/gastos");

    const r1 = await restaurarGastoAction({
      id: "g1",
      fecha: "2026-09-17T00:00:00.000Z",
      proveedorId: "p1",
      valor: 1000,
      pagadoCon: "CAJA",
      nota: null,
      userId: "user-1",
      tiendaId: "tienda-1",
      proveedorNombre: "Alpina",
      // campo arbitrario inyectado
      role: "ADMIN",
      passwordHash: "x",
    });
    expect(r1.ok).toBe(false);
    expect(gastoCreate).not.toHaveBeenCalled();

    const r2 = await restaurarGastoAction({
      id: "g1",
      fecha: "no-es-fecha",
      proveedorId: "p1",
      valor: -5,
      pagadoCon: "BITCOIN",
      nota: null,
      userId: "user-1",
      tiendaId: "tienda-1",
      proveedorNombre: "Alpina",
    });
    expect(r2.ok).toBe(false);
    expect(gastoCreate).not.toHaveBeenCalled();
  });

  it("restaura un gasto válido", async () => {
    proveedorUpsert.mockResolvedValue({ id: "prov-1" });
    gastoCreate.mockResolvedValue({});
    const { restaurarGastoAction } = await import("@/server/actions/gastos");

    const r = await restaurarGastoAction({
      id: "g1",
      fecha: "2026-09-17T00:00:00.000Z",
      proveedorId: "p1",
      valor: 45000,
      pagadoCon: "CAJA",
      nota: "ok",
      userId: "user-1",
      tiendaId: "tienda-1",
      proveedorNombre: "Alpina",
    });
    expect(r.ok).toBe(true);
    expect(gastoCreate).toHaveBeenCalled();
  });

  it("rechaza retiro malformado y acepta uno válido", async () => {
    const { restaurarRetiroAction } = await import("@/server/actions/retiros");

    const bad = await restaurarRetiroAction({
      id: "r1",
      fecha: "2026-09-17T00:00:00.000Z",
      tipo: "ARRIENDO",
      concepto: "Arriendo",
      valor: 1000,
      saleDe: "CAJA",
      nota: null,
      userId: "user-1",
      tiendaId: "tienda-1",
      hack: true,
    });
    expect(bad.ok).toBe(false);
    expect(retiroCreate).not.toHaveBeenCalled();

    retiroCreate.mockResolvedValue({});
    const ok = await restaurarRetiroAction({
      id: "r1",
      fecha: "2026-09-17T00:00:00.000Z",
      tipo: "ARRIENDO",
      concepto: "Arriendo",
      valor: 1000,
      saleDe: "CAJA",
      nota: null,
      userId: "user-1",
      tiendaId: "tienda-1",
    });
    expect(ok.ok).toBe(true);
    expect(retiroCreate).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// B5 — Zod .max() en textos
// ---------------------------------------------------------------------------

describe("B5 zod string .max bounds", () => {
  it("rechaza email/password/nombre demasiado largos en login y usuarios", async () => {
    const { autorizarCredenciales } = await import("@/lib/auth-credentials");
    const r = await autorizarCredenciales({
      email: `${"a".repeat(250)}@ejemplo.com`,
      password: "x",
    });
    expect(r).toBeNull();
    expect(userFindUnique).not.toHaveBeenCalled();

    authMock.mockResolvedValue({
      user: {
        id: "user-1",
        role: "ADMIN",
        tiendaId: "tienda-1",
        huellaClave: huellaDeClave("hash-vigente"),
        email: "admin@ejemplo.com",
      },
    });
    userFindUnique.mockResolvedValue(FILA_ADMIN);
    const { crearUsuarioAction } = await import("@/server/actions/usuarios");
    const fd = new FormData();
    fd.set("email", "nuevo@ejemplo.com");
    fd.set("nombre", "N".repeat(101));
    fd.set("password", "password123");
    fd.set("role", "CAJERO");
    const u = await crearUsuarioAction({ ok: true, ts: 0 }, fd);
    expect(u.ok).toBe(false);
  });

  it("rechaza acreedor/nota fuera de tope en validaDeuda", async () => {
    const { validaDeuda } = await import("@/lib/deudas");
    const hoy = new Date("2026-11-05T12:00:00Z");
    const r = validaDeuda(
      {
        fecha: "2026-11-05",
        acreedor: "a".repeat(121),
        valor: "1000",
        nota: "n".repeat(501),
      },
      hoy,
    );
    expect(r.ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// B6 — magic bytes de imagen
// ---------------------------------------------------------------------------

describe("B6 mimeImagenPorMagicBytes", () => {
  it("detecta JPEG, PNG y WebP reales", async () => {
    const { mimeImagenPorMagicBytes } = await import("@/lib/ingesta");

    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    expect(mimeImagenPorMagicBytes(jpeg)).toBe("image/jpeg");

    const png = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
    ]);
    expect(mimeImagenPorMagicBytes(png)).toBe("image/png");

    const webp = Uint8Array.from([
      0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    expect(mimeImagenPorMagicBytes(webp)).toBe("image/webp");
  });

  it("rechaza bytes no-imagen aunque el MIME diga image/jpeg", async () => {
    const { mimeImagenPorMagicBytes } = await import("@/lib/ingesta");
    const spoof = Buffer.from("<?php system($_GET['c']); ?>");
    expect(mimeImagenPorMagicBytes(spoof)).toBeNull();

    const exeHeader = Uint8Array.from([0x4d, 0x5a, 0x90, 0x00]);
    expect(mimeImagenPorMagicBytes(exeHeader)).toBeNull();
  });

  it("crearBorradorDesdeImagen rechaza payload disfrazado sin llamar al lector", async () => {
    borradorCreate.mockImplementation(async (args: { data: unknown }) => ({
      ...(args.data as object),
      id: "b1",
      lineas: [],
    }));

    const { crearBorradorDesdeImagen } = await import("@/server/ingesta-core");
    const r = await crearBorradorDesdeImagen({
      imagen: Buffer.from("not-an-image"),
      mimeType: "image/jpeg",
      origen: "APP",
      tiendaId: "tienda-1",
      userId: "user-1",
    });

    expect(lectorLeer).not.toHaveBeenCalled();
    expect(r.estado).toBe("ERROR");
    expect(String(r.error)).toMatch(/JPG|PNG|WebP/i);
  });
});

// ---------------------------------------------------------------------------
// B7 — registro sin enumeración de email / slug / carrera P2002
// ---------------------------------------------------------------------------

describe("B7 registroAction respuesta genérica", () => {
  function fdRegistro(overrides: Record<string, string> = {}) {
    const fd = new FormData();
    fd.set("email", overrides.email ?? "nuevo@ejemplo.com");
    fd.set("password", overrides.password ?? "password123");
    fd.set("nombre", overrides.nombre ?? "Admin");
    fd.set("nombreTienda", overrides.nombreTienda ?? "Mi Tienda");
    fd.set("slug", overrides.slug ?? "slug-libre");
    return fd;
  }

  const MENSAJE_GENERICO =
    "No se pudo completar el registro. Revise los datos e intente de nuevo.";

  it("email ocupado y slug ocupado (email libre) devuelven el mismo mensaje exacto", async () => {
    const { registroAction } = await import("@/server/actions/registro");

    userFindUnique.mockResolvedValue({ id: "existente" });
    tiendaFindUnique.mockResolvedValue({ id: "tienda-ocupada" });
    const rEmailYSlug = await registroAction(
      { ok: true, ts: 0 },
      fdRegistro({ email: "admin@ejemplo.com", slug: "slug-ocupado" }),
    );

    userFindUnique.mockResolvedValue(null);
    tiendaFindUnique.mockResolvedValue({ id: "tienda-ocupada" });
    const rSoloSlug = await registroAction(
      { ok: true, ts: 0 },
      fdRegistro({ email: "libre@ejemplo.com", slug: "slug-ocupado" }),
    );

    expect(rEmailYSlug.ok).toBe(false);
    expect(rSoloSlug.ok).toBe(false);
    if (rEmailYSlug.ok || rSoloSlug.ok) return;
    expect(rEmailYSlug.error).toBe(MENSAJE_GENERICO);
    expect(rSoloSlug.error).toBe(MENSAJE_GENERICO);
    expect(rEmailYSlug.error).toBe(rSoloSlug.error);
    expect(rEmailYSlug.error).not.toMatch(/email|identificador|ya existe/i);
    // bcrypt corre en ambos caminos (anti-timing).
    expect(hashMock).toHaveBeenCalled();
    expect(hashMock.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("email ocupado con slug libre también usa el mensaje genérico tras hashear", async () => {
    userFindUnique.mockResolvedValue({ id: "existente" });
    tiendaFindUnique.mockResolvedValue(null);

    const { registroAction } = await import("@/server/actions/registro");
    const r = await registroAction({ ok: true, ts: 0 }, fdRegistro());
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toBe(MENSAJE_GENERICO);
    expect(hashMock).toHaveBeenCalledWith("password123", 10);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("P2002 dentro de $transaction devuelve el mismo mensaje genérico", async () => {
    userFindUnique.mockResolvedValue(null);
    tiendaFindUnique.mockResolvedValue(null);

    const { Prisma } = await import("@prisma/client");
    transactionMock.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "6.19.3",
        meta: { target: ["email"] },
      }),
    );

    const { registroAction } = await import("@/server/actions/registro");
    const r = await registroAction({ ok: true, ts: 0 }, fdRegistro());
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toBe(MENSAJE_GENERICO);
    expect(hashMock).toHaveBeenCalled();
  });

  it("rechaza una contraseña de más de 72 bytes antes de hashear", async () => {
    const { registroAction } = await import("@/server/actions/registro");
    const larga = "á".repeat(37);
    const r = await registroAction({ ok: true, ts: 0 }, fdRegistro({ password: larga }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("La contraseña no puede superar 72 bytes.");
    expect(hashMock).not.toHaveBeenCalled();
    expect(transactionMock).not.toHaveBeenCalled();
  });
});

describe("crearUsuarioAction y el tope de bcrypt", () => {
  it("rechaza una contraseña de más de 72 bytes", async () => {
    authMock.mockResolvedValue({
      user: { id: "user-1", role: "ADMIN", tiendaId: "tienda-1", email: "admin@ejemplo.com" },
    });
    userFindUnique.mockResolvedValue(FILA_ADMIN);
    const { crearUsuarioAction } = await import("@/server/actions/usuarios");
    const fd = new FormData();
    fd.set("email", "nuevo@ejemplo.com");
    fd.set("nombre", "Nuevo");
    fd.set("password", "á".repeat(37));
    fd.set("role", "CAJERO");
    const r = await crearUsuarioAction({ ok: true, ts: 0 }, fd);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("La contraseña no puede superar 72 bytes.");
    expect(userCreate).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// I2 — error genérico en ingesta-core
// ---------------------------------------------------------------------------

describe("I2 crearBorradorDesdeImagen no filtra error interno", () => {
  it("loguea el detalle y persiste un mensaje genérico", async () => {
    lectorLeer.mockRejectedValue(
      new Error("GROK_API_KEY=sk-leak provider stack /home/secret"),
    );
    borradorCreate.mockImplementation(async (args: { data: Record<string, unknown> }) => ({
      id: "b-err",
      lineas: [],
      ...args.data,
    }));

    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
    const { crearBorradorDesdeImagen } = await import("@/server/ingesta-core");
    const r = await crearBorradorDesdeImagen({
      imagen: jpeg,
      mimeType: "image/jpeg",
      origen: "TELEGRAM",
      tiendaId: "tienda-1",
      userId: "user-1",
      chatId: "chat-1",
    });

    expect(r.estado).toBe("ERROR");
    expect(String(r.error)).not.toMatch(/GROK_API_KEY|sk-leak|\/home\/secret/i);
    expect(String(r.error)).toMatch(/no se pudo leer la foto/i);
    expect(consoleErrorMock).toHaveBeenCalled();
    const logged = consoleErrorMock.mock.calls.map((c) => String(c[1] ?? c[0])).join(" ");
    expect(logged).toMatch(/GROK_API_KEY|sk-leak/);
  });
});
