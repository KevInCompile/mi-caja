export const APP_VERSION: string =
  process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";

function normalizarSha(raw: string | undefined | null): string | null {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return null;
  return trimmed.slice(0, 7).toLowerCase();
}

export const BUILD_SHA: string | null = normalizarSha(
  process.env.NEXT_PUBLIC_BUILD_SHA,
);

export function formatAppVersion(
  version: string = APP_VERSION,
  sha: string | null | undefined = BUILD_SHA,
): string {
  const base = version.replace(/^v/i, "");
  const short = normalizarSha(sha ?? null);
  if (short) return `v${base} · ${short}`;
  return `v${base}`;
}
