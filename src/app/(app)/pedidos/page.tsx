import { prisma } from "@/lib/db";
import { requireAdminPage, requireTiendaId } from "@/lib/auth-guard";
import { PedidosView } from "./pedidos-view";

export default async function PedidosPage() {
  await requireAdminPage();
  const tiendaId = await requireTiendaId();

  const [pedidos, proveedores] = await Promise.all([
    prisma.pedidoNota.findMany({
      where: { tiendaId },
      orderBy: [{ dia: "asc" }, { createdAt: "asc" }],
      include: { proveedor: { select: { nombre: true } } },
    }),
    prisma.proveedor.findMany({
      where: { tiendaId, activo: true },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
  ]);

  const total = pedidos.reduce((s, p) => s + p.valor, 0);

  return (
    <PedidosView
      pedidos={pedidos.map((p) => ({
        id: p.id,
        proveedorId: p.proveedorId,
        proveedor: p.proveedor.nombre,
        dia: p.dia,
        estado: p.estado,
        valor: p.valor,
        nota: p.nota,
      }))}
      proveedores={proveedores}
      total={total}
    />
  );
}
