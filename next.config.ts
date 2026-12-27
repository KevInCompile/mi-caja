import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const rootDir = dirname(fileURLToPath(import.meta.url));
const packageJson = JSON.parse(
  readFileSync(join(rootDir, "package.json"), "utf8"),
) as { version: string };

const vercelSha = process.env.VERCEL_GIT_COMMIT_SHA ?? "";
const buildSha = vercelSha ? vercelSha.slice(0, 7).toLowerCase() : "";

/**
 * CSP compatible con Next.js 16 (App Router), Tailwind (estilos inline
 * en runtime) y Recharts (SVG en el mismo origen). Las fuentes van
 * self-hosted vía `next/font`, sin CDNs externos.
 *
 * `unsafe-inline` en script/style es el trade-off sin nonces por request;
 * `frame-ancestors 'none'` refuerza lo mismo que X-Frame-Options.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline'",
  "connect-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: packageJson.version,
    NEXT_PUBLIC_BUILD_SHA: buildSha,
  },
  poweredByHeader: false,
  experimental: {
    // Habilita forbidden() / unauthorized() helpers
    authInterrupts: true,
    serverActions: {
      // Las fotos de /ingesta viajan por una Server Action y el límite por
      // defecto es 1 MB: cualquier foto de celular daba 413 antes de llegar
      // a la validación. El tope real lo pone `subirFotoAction` (8 MB).
      bodySizeLimit: "9mb",
    },
  },
  // Prisma y bcryptjs son dependencias solo de servidor: no las bundlees
  // en el cliente. Evita errores de build tipo "Can't resolve '.prisma/client'"
  // con Turbopack en serverless.
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  // El módulo de "/prestamos" pasó a ser "/deudas": la URL vieja sigue
  // apuntando a la misma lista.
  async redirects() {
    return [
      { source: "/prestamos", destination: "/deudas", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default nextConfig;
