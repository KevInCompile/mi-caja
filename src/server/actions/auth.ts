"use server";

import { signIn, signOut } from "@/auth";
import { AuthError, CredentialsSignin } from "next-auth";
import { redirect } from "next/navigation";
import { sanitizarRutaRedirect } from "@/lib/redirect";
import { type ActionState } from "./_state";

export type LoginState = ActionState;

function esRateLimited(e: AuthError): e is CredentialsSignin & {
  code: "rate_limited";
  retryAfterSec?: number;
} {
  if (e.type !== "CredentialsSignin") return false;
  const code = "code" in e ? String((e as CredentialsSignin).code) : "";
  return code === "rate_limited";
}

function mensajeRateLimit(e: AuthError): string {
  const retry =
    "retryAfterSec" in e && typeof e.retryAfterSec === "number"
      ? e.retryAfterSec
      : null;
  if (retry && retry > 0) {
    return `Demasiados intentos. Espere ${retry} segundos e intente de nuevo.`;
  }
  return "Demasiados intentos. Espere unos minutos e intente de nuevo.";
}

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = formData.get("email")?.toString() ?? "";
  const password = formData.get("password")?.toString() ?? "";
  const from = sanitizarRutaRedirect(formData.get("from")?.toString());

  // El rate limit se consume en `authorize()` (auth-credentials), no acá:
  // así un POST directo a /api/auth/callback/credentials también queda
  // limitado, y el flujo del form no cuenta dos veces el mismo intento.
  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: from,
    });
  } catch (e) {
    if (e instanceof AuthError) {
      if (esRateLimited(e)) {
        return { ok: false, error: mensajeRateLimit(e), ts: Date.now() };
      }
      if (e.type === "CredentialsSignin") {
        return {
          ok: false,
          error: "Correo o contraseña incorrectos.",
          ts: Date.now(),
        };
      }
      return {
        ok: false,
        error: "No se pudo iniciar sesión. Intente de nuevo.",
        ts: Date.now(),
      };
    }
    // signIn redirige con NEXT_REDIRECT cuando es exitoso — hay que relanzar.
    throw e;
  }
  return { ok: true, ts: Date.now() };
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
  redirect("/login");
}
