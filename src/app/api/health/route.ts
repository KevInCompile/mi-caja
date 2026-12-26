import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/**
 * Healthcheck público y mínimo.
 *
 * Solo confirma que el proceso responde y que la DB contesta un `SELECT 1`.
 * No expone variables de entorno, conteos, mensajes de error ni versiones:
 * un sondeo anónimo no debe filtrar la configuración del despliegue.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok" });
  } catch {
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}
