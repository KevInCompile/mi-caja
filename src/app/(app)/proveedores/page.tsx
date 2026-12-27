import { prisma } from "@/lib/db";
import { requireAdminPage, requireTienda } from "@/lib/auth-guard";
import { parseFiltrosComunes } from "@/lib/search-params";
import { ProveedoresView } from "./proveedores-view";

type Props = {
  searchParams: Promise<{
    desde?: string;
    hasta?: string;
    mes?: string;
  }>;
};

export default async function ProveedoresPage({ searchParams }: Props) {
  await requireAdminPage();
  const { id: tiendaId, diaCorte } = await requireTienda();
  const params = await searchParams;
  const filtros = await parseFiltrosComunes(
    Promise.resolve(params),
    undefined,
    diaCorte,
  );

  const [proveedores, comprasPeriodo, pedidosPendientes] = await Promise.all([
    prisma.proveedor.findMany({
      where: { tiendaId },
      orderBy: [{ activo: "desc" }, { nombre: "asc" }],
      include: {
        _count: { select: { gastos: true } },
      },
    }),
    prisma.gasto.groupBy({
      by: ["proveedorId"],
      where: {
        tiendaId,
        fecha: { gte: filtros.desde, lte: filtros.hasta },
      },
      _sum: { valor: true },
      _count: { _all: true },
    }),
    prisma.pedidoNota.groupBy({
      by: ["proveedorId"],
      where: {
        tiendaId,
        OR: [
          { estado: null },
          {
            AND: [
              {
                NOT: {
                  estado: { contains: "recibid", mode: "insensitive" },
                },
              },
              {
                NOT: {
                  estado: { contains: "cancel", mode: "insensitive" },
                },
              },
            ],
          },
        ],
      },
      _count: { _all: true },
    }),
  ]);

  const comprasPorProveedor = new Map(
    comprasPeriodo.map((g) => [
      g.proveedorId,
      { total: g._sum.valor ?? 0, count: g._count._all },
    ]),
  );
  const pendientesPorProveedor = new Map(
    pedidosPendientes.map((p) => [p.proveedorId, p._count._all]),
  );

  return (
    <div className="p-4 md:p-10 max-w-7xl">
      <ProveedoresView
        proveedores={proveedores.map((p) => {
          const compras = comprasPorProveedor.get(p.id);
          return {
            id: p.id,
            nombre: p.nombre,
            activo: p.activo,
            cantidadGastos: p._count.gastos,
            totalPeriodo: compras?.total ?? 0,
            gastosPeriodoCount: compras?.count ?? 0,
            pedidosPendientesCount: pendientesPorProveedor.get(p.id) ?? 0,
          };
        })}
      />
    </div>
  );
}
