"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, ChevronRight, Landmark, Plus, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { StatusBadge, type EstadoTono } from "@/components/status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DetailSheet } from "@/components/detail-sheet";
import { ResponsiveTable } from "@/components/responsive-table";
import { formatCOP, formatShortDate } from "@/lib/format";
import { PageHeading } from "@/components/page-heading";
import {
  claseTonoVencimiento,
  etiquetaVencimientoDeuda,
  OPCIONES_ESTADO,
  type DeudaResumen,
  type EstadoDeuda,
} from "@/lib/deudas";
import { detallePorId } from "@/lib/row-interaction";
import {
  alternarPagoDeudaAction,
  eliminarDeudaAction,
} from "@/server/actions/deudas";
import { DeudaForm } from "./deuda-form";
import { MOBILE_FAB_CLASS } from "@/lib/mobile-fab";

type DeudaView = DeudaResumen;

type Totales = {
  total: number;
  pendiente: number;
  pagado: number;
  cantidad: number;
  cantidadPendientes: number;
  cantidadPagadas: number;
};

export function DeudasView({
  deudas,
  estado,
  totales,
  hoy,
}: {
  deudas: DeudaView[];
  estado: EstadoDeuda;
  totales: Totales;
  hoy: Date;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-4 p-4 md:p-10">
      <PageHeading
        kicker="Los compromisos de su tienda"
        title="Deudas"
        description="Lo que la caja debe a personas, bancos o socios."
        actions={
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="hidden md:inline-flex h-9 px-4 py-2 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary-hover">
              <Plus className="size-4" />
              Anotar deuda
            </SheetTrigger>
            <SheetContent side="right" className="w-full sm:max-w-xl p-0 gap-0">
              <SheetHeader className="border-b border-border bg-accent px-6 py-4">
                <SheetTitle>Anotar deuda</SheetTitle>
                <SheetDescription>
                  Registre la plata que tomó prestada y que todavía debe
                  devolver.
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-6 py-4">
                <DeudaForm
                  onClose={() => setOpen(false)}
                  onSuccess={() => setOpen(false)}
                />
              </div>
            </SheetContent>
          </Sheet>
        }
      />

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-pending-soft text-pending">
            <Landmark className="size-5" />
          </span>
          <div>
            <p className="text-sm text-muted-foreground">Total pendiente</p>
            <p className="text-3xl font-bold font-numeric tabular-nums">
              {formatCOP(totales.pendiente)}
            </p>
          </div>
        </div>
        <span className="rounded-full border border-pending-border bg-pending-soft px-3 py-1 text-xs font-medium text-pending">
          {totales.cantidadPendientes} deuda
          {totales.cantidadPendientes === 1 ? "" : "s"} pendiente
          {totales.cantidadPendientes === 1 ? "" : "s"}
        </span>
      </section>

      <p className="rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
        Las deudas no mueven el balance. Aquí solo se lleva el control de lo que debe.
      </p>

      <FiltroEstado estado={estado} totales={totales} />

      <DeudasLista deudas={deudas} hoy={hoy} />

      <p className="text-xs text-muted-foreground">
        Cada deuda se marca como pendiente o pagada. No se registran pagos parciales.
      </p>

      <div className={MOBILE_FAB_CLASS}>
        <Button
          type="button"
          onClick={() => setOpen(true)}
          size="icon"
          className="size-14 rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary-hover"
          aria-label="Anotar deuda"
        >
          <Plus className="size-6" />
        </Button>
      </div>
    </div>
  );
}

function FiltroEstado({
  estado,
  totales,
}: {
  estado: EstadoDeuda;
  totales: Totales;
}) {
  const conteo: Record<EstadoDeuda, number> = {
    pendientes: totales.cantidadPendientes,
    pagadas: totales.cantidadPagadas,
    todas: totales.cantidad,
  };
  return (
    <nav className="flex items-center gap-4 border-b border-border text-sm" aria-label="Filtrar deudas">
      {OPCIONES_ESTADO.map((opcion) => {
        const activo = opcion.valor === estado;
        return (
          <Link
            key={opcion.valor}
            href={`/deudas?estado=${opcion.valor}`}
            aria-current={activo ? "page" : undefined}
            className={
              activo
                ? "-mb-px border-b-2 border-primary pb-2 font-semibold text-foreground"
                : "-mb-px border-b-2 border-transparent pb-2 text-muted-foreground"
            }
          >
            {opcion.label}
            <span className="ml-1.5 font-numeric tabular-nums text-muted-foreground">
              {conteo[opcion.valor]}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "·";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function VencimientoTexto({
  deuda,
  hoy,
}: {
  deuda: DeudaView;
  hoy: Date;
}) {
  if (deuda.pagado) return null;
  const etiqueta = etiquetaVencimientoDeuda(deuda.fechaVencimiento, hoy);
  if (!etiqueta) return null;
  return (
    <p className={`text-xs ${claseTonoVencimiento(etiqueta.tono)}`}>
      {etiqueta.texto}
    </p>
  );
}

function DeudasLista({ deudas, hoy }: { deudas: DeudaView[]; hoy: Date }) {
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const detalle = detallePorId(deudas, detalleId);

  if (deudas.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No hay deudas en esta vista.
      </p>
    );
  }

  return (
    <>
      <ResponsiveTable
        rows={deudas}
        rowKey={(d) => d.id}
        onRowClick={(d) => setDetalleId(d.id)}
        rowLabel={(d) => `Ver deuda con ${d.acreedor}`}
        columns={[
          {
            key: "acreedor",
            header: "Acreedor",
            cell: (d) => (
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-xs font-semibold">
                  {iniciales(d.acreedor)}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-medium">{d.acreedor}</p>
                  {d.nota ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {d.nota}
                    </p>
                  ) : null}
                  <VencimientoTexto deuda={d} hoy={hoy} />
                </div>
              </div>
            ),
          },
          {
            key: "fecha",
            header: "Registro",
            cell: (d) => (
              <span className="text-sm text-muted-foreground">
                {formatShortDate(d.fecha)}
              </span>
            ),
          },
          {
            key: "estado",
            header: "Estado",
            cell: (d) => <EstadoDeudaBadge deuda={d} />,
          },
          {
            key: "valor",
            header: "Valor",
            align: "right",
            cell: (d) => (
              <span className="font-numeric text-base font-bold tabular-nums">
                {formatCOP(d.valor)}
              </span>
            ),
          },
          {
            key: "acciones",
            header: "",
            align: "right",
            cell: (d) => (
              <div className="flex justify-end gap-1">
                <AlternarPagoButton deuda={d} />
                <EliminarDeudaButton deuda={d} />
                <ChevronRight
                  className="size-4 self-center text-muted-foreground"
                  aria-hidden
                />
              </div>
            ),
          },
        ]}
        fields={[
          {
            key: "acreedor",
            label: "Acreedor",
            render: (d) => (
              <div className="text-right">
                <p className="font-semibold">{d.acreedor}</p>
                {d.nota ? (
                  <p className="truncate text-xs text-muted-foreground">
                    {d.nota}
                  </p>
                ) : null}
                <VencimientoTexto deuda={d} hoy={hoy} />
              </div>
            ),
          },
          {
            key: "estado",
            label: "Estado",
            render: (d) => <EstadoDeudaBadge deuda={d} />,
          },
          {
            key: "valor",
            label: "Valor",
            render: (d) => (
              <span className="font-numeric font-bold tabular-nums">
                {formatCOP(d.valor)}
              </span>
            ),
            fullWidth: true,
          },
          {
            key: "acciones",
            label: "",
            render: (d) => (
              <div className="flex justify-end gap-1">
                <AlternarPagoButton deuda={d} />
                <EliminarDeudaButton deuda={d} />
              </div>
            ),
          },
        ]}
      />

      <DetailSheet
        open={detalle != null}
        onOpenChange={(open) => {
          if (!open) setDetalleId(null);
        }}
        title={detalle?.acreedor ?? ""}
        description={
          detalle
            ? `Registrada el ${formatShortDate(detalle.fecha)}`
            : undefined
        }
        badge={detalle ? <EstadoDeudaBadge deuda={detalle} /> : undefined}
        monto={
          detalle ? (
            <span className="font-numeric tabular-nums">
              {formatCOP(detalle.valor)}
            </span>
          ) : undefined
        }
        fields={
          detalle
            ? [
                {
                  label: "Estado",
                  value: <EstadoDeudaBadge deuda={detalle} />,
                },
                {
                  label: "Fecha de registro",
                  value: formatShortDate(detalle.fecha),
                },
                {
                  label: "Vencimiento",
                  value: detalle.fechaVencimiento
                    ? (() => {
                        const etiqueta = etiquetaVencimientoDeuda(
                          detalle.fechaVencimiento,
                          hoy,
                        );
                        if (!etiqueta) {
                          return formatShortDate(detalle.fechaVencimiento);
                        }
                        return (
                          <span className={claseTonoVencimiento(etiqueta.tono)}>
                            {etiqueta.texto}
                          </span>
                        );
                      })()
                    : "Sin fecha",
                },
                {
                  label: "Pago",
                  value: detalle.pagado
                    ? detalle.fechaPago
                      ? `Pagada el ${formatShortDate(detalle.fechaPago)}`
                      : "Pagada"
                    : "Pendiente",
                },
              ]
            : []
        }
        nota={detalle?.nota}
        actions={
          detalle ? (
            <div className="flex w-full flex-col gap-3">
              <p className="text-xs text-muted-foreground">
                Marcarla pagada no resta dinero del balance.
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <AlternarPagoButton deuda={detalle} />
                <EliminarDeudaButton deuda={detalle} />
              </div>
            </div>
          ) : null
        }
      />
    </>
  );
}

const TONO: Record<"pendiente" | "pagada", EstadoTono> = {
  pendiente: "alerta",
  pagada: "exito",
};

function EstadoDeudaBadge({ deuda }: { deuda: DeudaView }) {
  if (deuda.pagado) {
    return (
      <StatusBadge tono={TONO.pagada}>
        Pagada{deuda.fechaPago ? ` el ${formatShortDate(deuda.fechaPago)}` : ""}
      </StatusBadge>
    );
  }
  return <StatusBadge tono={TONO.pendiente}>Pendiente</StatusBadge>;
}

function AlternarPagoButton({ deuda }: { deuda: DeudaView }) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const fd = new FormData();
      fd.append("id", deuda.id);
      await alternarPagoDeudaAction(fd);
      toast.success(
        deuda.pagado
          ? `La deuda con ${deuda.acreedor} volvió a pendiente`
          : `Deuda con ${deuda.acreedor} marcada como pagada`,
      );
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleClick}
      disabled={pending}
      title={deuda.pagado ? "Volver a pendiente" : "Marcar como pagada"}
    >
      {deuda.pagado ? (
        <>
          <Undo2 className="size-4" />
          Pendiente
        </>
      ) : (
        <>
          <Check className="size-4" />
          Pagada
        </>
      )}
    </Button>
  );
}

function EliminarDeudaButton({ deuda }: { deuda: DeudaView }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      const fd = new FormData();
      fd.append("id", deuda.id);
      await eliminarDeudaAction(fd);
      toast.success("Deuda eliminada");
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="text-muted-foreground hover:text-destructive"
        aria-label={`Eliminar la deuda con ${deuda.acreedor}`}
      >
        <Trash2 className="size-4" />
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Eliminar deuda"
        description={`¿Eliminar la deuda de ${formatCOP(deuda.valor)} con ${deuda.acreedor}? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        variant="destructive"
        onConfirm={handleConfirm}
        pending={pending}
      />
    </>
  );
}
