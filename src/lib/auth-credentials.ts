import bcrypt from "bcryptjs";
import { CredentialsSignin } from "next-auth";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ipDesdeRequest } from "@/lib/client-ip";
import { huellaDeClave } from "@/lib/huella-clave";
import { checkRateLimit, LIMITES } from "@/lib/rate-limit";

type AppRole = "ADMIN" | "CAJERO";

const credentialsSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(200),
});

/**
 * Credenciales rechazadas por rate limit.
 *
 * Auth.js propaga `code` al cliente (`error=CredentialsSignin&code=…`).
 * `loginAction` mira ese `code` para mostrar el aviso amigable sin consumir
 * un segundo token del limiter.
 */
export class RateLimitedSignin extends CredentialsSignin {
  code = "rate_limited";
  retryAfterSec: number;

  constructor(retryAfterSec: number) {
    super("rate_limited");
    this.retryAfterSec = retryAfterSec;
  }
}

export function normalizarEmailLogin(email: string): string {
  return email.trim().toLowerCase().slice(0, 254);
}

export function claveRateLimitLogin(ip: string, emailNorm: string): string {
  return `login:${ip}:${emailNorm}`;
}

/**
 * `authorize` del provider Credentials.
 *
 * El rate limit vive ACÁ (no en `loginAction`) para que un
 * `POST /api/auth/callback/credentials` directo también quede cubierto,
 * antes de tocar `prisma.user.findUnique`.
 */
export async function autorizarCredenciales(
  raw: Partial<Record<"email" | "password", unknown>>,
  request?: Request,
): Promise<{
  id: string;
  email: string;
  name: string;
  role: AppRole;
  tiendaId: string;
  huellaClave: string;
} | null> {
  const parsed = credentialsSchema.safeParse(raw);
  if (!parsed.success) return null;

  const emailNorm = normalizarEmailLogin(parsed.data.email);
  const ip = ipDesdeRequest(request);
  const limite = checkRateLimit(
    claveRateLimitLogin(ip, emailNorm),
    LIMITES.login.max,
    LIMITES.login.windowMs,
  );
  if (!limite.ok) {
    throw new RateLimitedSignin(limite.retryAfterSec);
  }

  const user = await prisma.user.findUnique({
    where: { email: emailNorm },
  });
  if (!user || !user.activo) return null;

  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.nombre,
    role: user.role,
    tiendaId: user.tiendaId,
    huellaClave: huellaDeClave(user.passwordHash),
  };
}
