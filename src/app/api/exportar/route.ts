import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { cargarUsuarioVigente } from "@/lib/auth-guard";
import {
  parseFiltrosComunes,
  parseMultiParam,
  pickTextParam,
} from "@/lib/search-params";
import { whereGastos, whereRetiros } from "@/lib/consulta-listas";
import { documentoCsv } from "@/lib/csv";
import { normalizarDiaCorte, toISODate } from "@/lib/dates";
import { cargarCierreDelPeriodo } from "@/server/cierre-periodo";

export const dynamic = "force-dynamic";

/**
 * Exportaciones que siguen la matriz de roles de la app (mismas rutas
 * ADMIN_ONLY del proxy). El rol se toma de la DB vía cargarUsuarioVigente,
 * no del JWT.
 */
const EXPORTS_SOLO_ADMIN = new Set([
  "retiros",
  "pedidos",
  "proveedores",
  "deudas",
  "usuarios",
]);

const PAGADO: Record<string, string> = {
  CAJA: "Caja",
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
};
const TIPO: Record<string, string> = {
  ARRIENDO: "Arriendo",
  NOMINA: "Nómina",
  SERVICIOS: "Servicios",
  IMPUESTOS: "Impuestos",
  PRESTAMO: "Préstamo",
  RETIRO_PERSONAL: "Retiro personal",
  OTRO: "Otro",
};

function archivo(tipo: string, mes: string | null, desde: Date, hasta: Date) {
  const rango = mes ?? `${toISODate(desde)}_${toISODate(hasta)}`;
  return `${tipo}-${rango}.csv`;
}

function respuesta(nombre: string, filas: Array<Array<string | number | null>>) {
  return new NextResponse(documentoCsv(filas), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(req: Request) {
  // API: 401 JSON (no 307 a /login) si no hay sesión vigente en DB.
  const carga = await cargarUsuarioVigente();
  if (carga.estado !== "ok") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const sesion = {
    userId: carga.user.id,
    tiendaId: carga.user.tiendaId,
    rol: carga.user.role,
  };

  const url = new URL(req.url);
  const tipo = url.searchParams.get("archivo");
  const entradas = [...url.searchParams.entries()];
  const params: Record<string, string | string[]> = {};
  for (const [key, value] of entradas) {
    const previo = params[key];
    if (previo == null) params[key] = value;
    else if (Array.isArray(previo)) previo.push(value);
    else params[key] = [previo, value];
  }

  if (tipo && EXPORTS_SOLO_ADMIN.has(tipo) && sesion.rol !== "ADMIN") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const tienda = await prisma.tienda.findUnique({
    where: { id: sesion.tiendaId },
    select: { id: true, diaCorte: true },
  });
  const tiendaId = sesion.tiendaId;
  const diaCorte = normalizarDiaCorte(tienda?.diaCorte);
  const filtros = await parseFiltrosComunes(
    Promise.resolve(params),
    undefined,
    diaCorte,
  );

  if (tipo === "retiros") {
    const retiros = await prisma.retiro.findMany({
      where: whereRetiros({
        tiendaId,
        desde: filtros.desde,
        hasta: filtros.hasta,
        tipos: parseMultiParam(params.tipo),
        saleDe: parseMultiParam(params.saleDe),
        q: pickTextParam(params.q),
      }),
      orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
      include: { user: { select: { nombre: true } } },
    });
    return respuesta(archivo("retiros", filtros.mes, filtros.desde, filtros.hasta), [
      ["Fecha", "Tipo", "Concepto", "Valor", "Sale de", "Nota", "Anotó"],
      ...retiros.map((r) => [
        toISODate(r.fecha),
        TIPO[r.tipo] ?? r.tipo,
        r.concepto,
        r.valor,
        PAGADO[r.saleDe] ?? r.saleDe,
        r.nota,
        r.user.nombre,
      ]),
    ]);
  }

  if (tipo === "gastos") {
    const gastos = await prisma.gasto.findMany({
      where: whereGastos({
        tiendaId,
        desde: filtros.desde,
        hasta: filtros.hasta,
        proveedoresIds: parseMultiParam(params.proveedores),
        pagadoCon: parseMultiParam(params.pagadoCon),
        q: pickTextParam(params.q),
      }),
      orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
      include: {
        proveedor: { select: { nombre: true } },
        user: { select: { nombre: true } },
      },
    });
    return respuesta(archivo("gastos", filtros.mes, filtros.desde, filtros.hasta), [
      ["Fecha", "Proveedor", "Valor", "Pagado con", "Nota", "Anotó"],
      ...gastos.map((g) => [
        toISODate(g.fecha),
        g.proveedor.nombre,
        g.valor,
        PAGADO[g.pagadoCon] ?? g.pagadoCon,
        g.nota,
        g.user.nombre,
      ]),
    ]);
  }

  if (tipo === "transferencia") {
    const filas = await prisma.transferenciaDia.findMany({
      where: {
        tiendaId,
        fecha: { gte: filtros.desde, lte: filtros.hasta },
        total: { gt: 0 },
      },
      orderBy: { fecha: "desc" },
      include: { user: { select: { nombre: true } } },
    });
    return respuesta(
      archivo("transferencia", filtros.mes, filtros.desde, filtros.hasta),
      [
        ["Fecha", "Total recibido", "Anotó"],
        ...filas.map((n) => [toISODate(n.fecha), n.total, n.user.nombre]),
      ],
    );
  }

  if (tipo === "cierre") {
    const { serie, anotadoPor } = await cargarCierreDelPeriodo(
      tiendaId,
      filtros.desde,
      filtros.hasta,
    );
    const dias = [...serie].reverse();
    return respuesta(archivo("cierre", filtros.mes, filtros.desde, filtros.hasta), [
      [
        "Fecha",
        "Caja de apertura",
        "Caja al cierre",
        "Efectivo guardado",
        "Conteo físico",
        "Descuadre",
        "Efectivo esperado",
        "Gastos de caja",
        "Gastos en efectivo",
        "Gastos por transferencia",
        "Retiros en efectivo",
        "Retiros por transferencia",
        "Transferencia recibida",
        "Total venta",
        "Anotó",
      ],
      ...dias.map((d) => [
        toISODate(d.fecha),
        d.cajaApertura,
        d.cajaCierre,
        d.efectivoGuardado,
        d.efectivoRealContado,
        d.descuadre,
        d.efectivoAcumulado,
        d.gastosCaja,
        d.gastosEfectivo,
        d.gastosTransferencia,
        d.retirosEfectivo,
        d.retirosTransferencia,
        d.transferenciaDia,
        d.totalVentaDelDia,
        anotadoPor[toISODate(d.fecha)] ?? "",
      ]),
    ]);
  }

  return NextResponse.json({ error: "tipo" }, { status: 400 });
}
