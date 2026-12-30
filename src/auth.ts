import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { autorizarCredenciales } from "@/lib/auth-credentials";
import { authConfig } from "@/auth.config";

type AppRole = "ADMIN" | "CAJERO";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: AppRole;
      tiendaId: string;
      huellaClave: string;
    } & DefaultSession["user"];
  }
  interface User {
    role: AppRole;
    tiendaId: string;
    huellaClave: string;
  }
}

export const { auth, handlers, signIn, signOut } = NextAuth({
  ...authConfig,
  // 12 h: acota el JWT stale. La revalidación viva está en
  // `requireSesionVigente()` (activo + rol + tienda + contraseña desde la DB
  // en cada lectura/página/export). No se agregó `sessionVersion` al schema
  // para no forzar migración en producción: `huellaClave` cumple ese papel.
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      // El rate limit corre dentro de `autorizarCredenciales` (antes del
      // findUnique), así un POST directo a /api/auth/callback/credentials
      // no bypasea el candado del loginAction.
      async authorize(raw, request) {
        return autorizarCredenciales(raw, request);
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user }) {
      if (user) {
        token.uid = user.id as string;
        token.role = user.role;
        token.tiendaId = (user as { tiendaId?: string }).tiendaId;
        // Solo al iniciar sesión: si `trigger: "update"` la refrescara, una
        // sesión vieja podría revalidarse sola con un POST a /api/auth/session.
        token.huellaClave = user.huellaClave;
      }
      return token;
    },
    async session({ session, token }) {
      const uid = token.uid as string | undefined;
      const role = token.role as AppRole | undefined;
      const tiendaId = token.tiendaId as string | undefined;
      const huellaClave = token.huellaClave as string | undefined;
      if (uid) session.user.id = uid;
      if (role) session.user.role = role;
      if (tiendaId) session.user.tiendaId = tiendaId;
      if (huellaClave) session.user.huellaClave = huellaClave;
      return session;
    },
  },
});
