"use client";

import { useMemo, useState, useTransition, type KeyboardEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, Search, Truck } from "lucide-react";
import { toast } from "sonner";
import { PageHeading } from "@/components/page-heading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { DetailSheet } from "@/components/detail-sheet";
import { StatusBadge } from "@/components/status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ProveedorForm } from "./proveedor-form";
import { MOBILE_FAB_CLASS } from "@/lib/mobile-fab";
import { formatCOP } from "@/lib/format";
import {
  hrefGastosProveedor,
  normalizaBusqueda,
} from "@/lib/proveedores";
import {
  detallePorId,
  esObjetivoInteractivo,
  esTeclaDeActivacion,
} from "@/lib/row-interaction";
import { toggleProveedorAction } from "@/server/actions/proveedores";
import { cn } from "@/lib/utils";

export type ProveedorView = {
  id: string;
  nombre: string;
  activo: boolean;
  cantidadGastos: number;
  totalPeriodo: number;
  gastosPeriodoCount: number;
  pedidosPendientesCount: number;
};

export function ProveedoresView({
  proveedores,
}: {
  proveedores: ProveedorView[];
}) {
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [detalleId, setDetalleId] = useState<string | null>(null);

  const filtrados = useMemo(() => {
    const q = normalizaBusqueda(busqueda.trim());
    if (!q) return proveedores;
    return proveedores.filter((p) =>
      normalizaBusqueda(p.nombre).includes(q),
    );
  }, [proveedores, busqueda]);

  const detalle = detallePorId(proveedores, detalleId);

  const hrefGastos = detalle
    ? hrefGastosProveedor(detalle.id, {
        mes: searchParams.get("mes"),
        desde: searchParams.get("desde"),
        hasta: searchParams.get("hasta"),
      })
    : "/gastos";

  return (
    <div className="space-y-4">
      <PageHeading
        kicker="Quién le vende"
        title="Proveedores"
        description={`${proveedores.length} proveedores · ${proveedores.filter((p) => p.activo).length} activos`}
        actions={
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="hidden md:inline-flex h-9 px-4 py-2 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary-hover">
              <Plus className="size-4" />
              Nuevo proveedor
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-full sm:max-w-xl p-0 gap-0"
            >
              <SheetHeader className="px-6 py-4 border-b bg-muted/40">
                <SheetTitle>Nuevo proveedor</SheetTitle>
                <SheetDescription>
                  Se autocompleta al registrar gastos.
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-6 py-4">
                <ProveedorForm
                  onClose={() => setOpen(false)}
                  onSuccess={() => setOpen(false)}
                />
              </div>
            </SheetContent>
          </Sheet>
        }
      />

      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre"
          aria-label="Buscar proveedor por nombre"
          className="pl-8"
        />
      </div>

      {filtrados.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {proveedores.length === 0
            ? "Sin proveedores todavía."
            : "Ningún proveedor coincide con la búsqueda."}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtrados.map((p) => (
            <li key={p.id}>
              <ProveedorCard
                proveedor={p}
                onOpen={() => setDetalleId(p.id)}
              />
            </li>
          ))}
        </ul>
      )}

      <DetailSheet
        open={detalle != null}
        onOpenChange={(next) => {
          if (!next) setDetalleId(null);
        }}
        title={detalle?.nombre ?? ""}
        badge={
          detalle && !detalle.activo ? (
            <StatusBadge tono="neutro">Inactivo</StatusBadge>
          ) : undefined
        }
        monto={detalle ? formatCOP(detalle.totalPeriodo) : undefined}
        description={detalle ? "Compras del periodo" : undefined}
        fields={
          detalle
            ? [
                {
                  label: "Gastos del periodo",
                  value: String(detalle.gastosPeriodoCount),
                },
                {
                  label: "Pedidos pendientes",
                  value: String(detalle.pedidosPendientesCount),
                },
                {
                  label: "Gastos",
                  value: (
                    <Link
                      href={hrefGastos}
                      className="text-link underline-offset-4 hover:underline"
                    >
                      Ver en gastos
                    </Link>
                  ),
                },
                {
                  label: "Pedidos",
                  value: (
                    <Link
                      href="/pedidos"
                      className="text-link underline-offset-4 hover:underline"
                    >
                      Ir a pedidos
                    </Link>
                  ),
                },
              ]
            : []
        }
        actions={
          detalle ? <ProveedorToggleButton p={detalle} /> : null
        }
      />

      <div className={MOBILE_FAB_CLASS}>
        <Button
          type="button"
          onClick={() => setOpen(true)}
          size="icon"
          className="size-14 rounded-full shadow-lg bg-primary hover:bg-primary-hover text-primary-foreground"
          aria-label="Nuevo proveedor"
        >
          <Plus className="size-6" />
        </Button>
      </div>
    </div>
  );
}

function esInteractivoInterno(
  target: EventTarget | null,
  current: EventTarget | null,
): boolean {
  if (!(target instanceof Element) || !(current instanceof Element)) {
    return false;
  }
  if (!esObjetivoInteractivo(target)) return false;
  const interactive = target.closest(
    "button, a, input, select, textarea, label, [role='button'], [role='link'], [role='menuitem'], [role='checkbox'], [contenteditable='true']",
  );
  return interactive != null && interactive !== current;
}

function ProveedorCard({
  proveedor,
  onOpen,
}: {
  proveedor: ProveedorView;
  onOpen: () => void;
}) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!esTeclaDeActivacion(event.key)) return;
    if (esInteractivoInterno(event.target, event.currentTarget)) return;
    event.preventDefault();
    onOpen();
  }

  const gastosLabel =
    proveedor.gastosPeriodoCount === 1
      ? "1 gasto"
      : `${proveedor.gastosPeriodoCount} gastos`;
  const pedidosLabel =
    proveedor.pedidosPendientesCount > 0
      ? ` · ${proveedor.pedidosPendientesCount} pedido${proveedor.pedidosPendientesCount === 1 ? "" : "s"} pendiente${proveedor.pedidosPendientesCount === 1 ? "" : "s"}`
      : "";

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Ver detalle de ${proveedor.nombre}`}
      onClick={(event) => {
        if (esInteractivoInterno(event.target, event.currentTarget)) return;
        onOpen();
      }}
      onKeyDown={handleKeyDown}
      className={cn(
        "flex h-full cursor-pointer flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-colors",
        "hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        !proveedor.activo && "opacity-70",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-lg bg-sidebar-accent text-sidebar-accent-foreground"
        >
          <Truck className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-heading text-lg font-semibold truncate">
              {proveedor.nombre}
            </h2>
            {!proveedor.activo ? (
              <StatusBadge tono="neutro">Inactivo</StatusBadge>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {gastosLabel}
            {pedidosLabel}
          </p>
        </div>
      </div>
      <div className="mt-auto border-t border-border pt-3">
        <p className="text-[11px] text-muted-foreground">Compras del periodo</p>
        <p className="mt-1 font-numeric text-lg font-semibold tabular-nums">
          {formatCOP(proveedor.totalPeriodo)}
        </p>
      </div>
    </div>
  );
}

function ProveedorToggleButton({ p }: { p: ProveedorView }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const bloqueadoPorGastos = p.activo && p.cantidadGastos > 0;

  function handleConfirm() {
    startTransition(async () => {
      const fd = new FormData();
      fd.append("id", p.id);
      await toggleProveedorAction(fd);
      toast.success(p.activo ? `${p.nombre} desactivado` : `${p.nombre} activado`);
      setConfirmOpen(false);
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setConfirmOpen(true)}
        disabled={bloqueadoPorGastos || pending}
        title={
          bloqueadoPorGastos
            ? `No se puede desactivar: tiene ${p.cantidadGastos} gasto(s) asociado(s)`
            : undefined
        }
      >
        {p.activo ? "Desactivar" : "Activar"}
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={p.activo ? `Desactivar ${p.nombre}` : `Activar ${p.nombre}`}
        description={
          p.activo
            ? "El proveedor no aparecerá en los selects de gastos, pero sus gastos existentes se mantienen."
            : "El proveedor volverá a estar disponible en los selects."
        }
        confirmLabel={p.activo ? "Desactivar" : "Activar"}
        onConfirm={handleConfirm}
        pending={pending}
      />
    </>
  );
}
