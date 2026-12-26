import { prisma } from "@/lib/db";
import { requireAdminPage, requireTiendaId } from "@/lib/auth-guard";
import { UsuariosView } from "./usuarios-view";

export default async function UsuariosPage() {
  const [sesion, tiendaId] = await Promise.all([
    requireAdminPage(),
    requireTiendaId(),
  ]);
  const usuarios = await prisma.user.findMany({
    where: { tiendaId },
    orderBy: [{ activo: "desc" }, { nombre: "asc" }],
  });

  return (
    <div className="p-4 md:p-10 max-w-3xl">
      <UsuariosView
        usuarios={usuarios.map((u) => ({
          id: u.id,
          nombre: u.nombre,
          email: u.email,
          role: u.role,
          activo: u.activo,
        }))}
        currentUserId={sesion.userId}
      />
    </div>
  );
}
