import "server-only";
import { cookies, headers } from "next/headers";
import { encode, getToken } from "next-auth/jwt";
import { NOMBRES_COOKIE_SESION } from "@/lib/invalidar-sesion";

const MAX_AGE_SESION = 12 * 60 * 60;

function cookieDeSesion(cookieHeader: string): {
  nombre: (typeof NOMBRES_COOKIE_SESION)[number];
  secure: boolean;
} {
  const segura = /(?:^|;\s*)__Secure-authjs\.session-token(?:\.\d+)?=/.test(
    cookieHeader,
  );
  return segura
    ? { nombre: "__Secure-authjs.session-token", secure: true }
    : { nombre: "authjs.session-token", secure: false };
}

export async function huellaDelJwt(): Promise<string | undefined> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return undefined;
  const cookieHeader = (await headers()).get("cookie") ?? "";
  const { nombre, secure } = cookieDeSesion(cookieHeader);
  const token = await getToken({
    req: new Request("http://localhost/", { headers: { cookie: cookieHeader } }),
    secret,
    secureCookie: secure,
    cookieName: nombre,
    salt: nombre,
  });
  return typeof token?.huellaClave === "string" ? token.huellaClave : undefined;
}

/**
 * Reescribe la cookie de esta sesión con la huella nueva, sin pasar por el
 * login ni por su límite de intentos.
 */
export async function renovarSesionActual(huellaClave: string): Promise<boolean> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return false;

  const cookieHeader = (await headers()).get("cookie") ?? "";
  const { nombre, secure } = cookieDeSesion(cookieHeader);
  const actual = await getToken({
    req: new Request("http://localhost/", { headers: { cookie: cookieHeader } }),
    secret,
    secureCookie: secure,
    cookieName: nombre,
    salt: nombre,
  });
  if (!actual?.uid) return false;

  const jwt = await encode({
    token: { ...actual, huellaClave },
    secret,
    salt: nombre,
    maxAge: MAX_AGE_SESION,
  });

  const jar = await cookies();
  const opts = {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure,
    maxAge: MAX_AGE_SESION,
  };
  jar.set(nombre, jwt, opts);
  for (let i = 0; i < 5; i++) {
    jar.set(`${nombre}.${i}`, "", { ...opts, maxAge: 0 });
  }
  return true;
}
