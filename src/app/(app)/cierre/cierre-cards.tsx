"use client";

import {
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Pencil,
  Save,
  Trash2,
} from "lucide-react";
import { DetailSheet } from "@/components/detail-sheet";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatCOP, formatShortDate } from "@/lib/format";
import { diaSemana } from "@/lib/dates";
import {
  guardarCierreAction,
  eliminarCierreAction,
} from "@/server/actions/cierre";
import { MOTIVOS_DESCUADRE, etiquetaMotivo } from "@/lib/cierre-constancia";
import {
  detallePorId,
  esObjetivoInteractivo,
  esTeclaDeActivacion,
} from "@/lib/row-interaction";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";

type RowView = {
  id: string;
  fecha: string;
  cajaApertura: number;
  /**
   * `cajaApertura` es una PROPUESTA (no un valor guardado): la caja de
   * cierre del último cierre anterior. El input la pre-carga y el usuario
   * la confirma al guardar.
   */
  cajaAperturaEsSugerida: boolean;
  cajaCierre: number;
  efectivoGuardado: number;
  efectivoRealContado: number | null;
  motivoDescuadre?: string | null;
  revisadoPor?: string | null;
  gastosCaja: number;
  gastosEfectivo: number;
  gastosTransferencia: number;
  totalGastos: number;
  entradaEstimada: number;
  retirosEfectivo: number;
  retirosTransferencia: number;
  transferenciaDia: number;
  efectivoAcumulado: number;
  transferenciaAcumulado: number;
  descuadre: number | null;
  totalVentaDelDia: number;
  anotadoPor: string | null;
};

export type TonoDescuadre = "danger" | "success" | "muted" | "default";

export function formatoDescuadreCompacto(descuadre: number | null): {
  texto: string;
  tono: TonoDescuadre;
  clase: string;
} {
  if (descuadre == null) {
    return {
      texto: "—",
      tono: "muted",
      clase: "font-numeric tabular-nums text-muted-foreground",
    };
  }
  const monto = formatCOP(Math.abs(descuadre));
  if (descuadre < 0) {
    return {
      texto: `−${monto}`,
      tono: "danger",
      clase: "font-numeric tabular-nums text-danger",
    };
  }
  if (descuadre === 0) {
    return {
      texto: formatCOP(0),
      tono: "success",
      clase: "font-numeric tabular-nums text-success",
    };
  }
  return {
    texto: `+${monto}`,
    tono: "default",
    clase: "font-numeric tabular-nums",
  };
}

async function persistirCierre(
  formData: FormData,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const fd = new FormData();
  fd.append("fecha", formData.get("fecha")?.toString() ?? "");
  fd.append("cajaApertura", formData.get("cajaApertura")?.toString() ?? "0");
  fd.append("cajaCierre", formData.get("cajaCierre")?.toString() ?? "0");
  fd.append(
    "efectivoGuardado",
    formData.get("efectivoGuardado")?.toString() ?? "0",
  );
  fd.append(
    "efectivoRealContado",
    formData.get("efectivoRealContado")?.toString() ?? "",
  );
  fd.append(
    "motivoDescuadre",
    formData.get("motivoDescuadre")?.toString() ?? "",
  );
  fd.append("revisadoPor", formData.get("revisadoPor")?.toString() ?? "");
  const result = await guardarCierreAction({ ok: true, ts: 0 }, fd);
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}

async function eliminarCierrePorFecha(fechaStr: string): Promise<void> {
  const fd = new FormData();
  fd.append("fecha", fechaStr);
  await eliminarCierreAction(fd);
}

export function estadoCierreDetalle(
  descuadre: number | null,
): "Cuadrado" | "Con descuadre" | "Sin conteo" {
  if (descuadre == null) return "Sin conteo";
  if (descuadre === 0) return "Cuadrado";
  return "Con descuadre";
}

const FILA_CLICKABLE =
  "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

export function CierreCards({
  rows,
  pendientes,
}: {
  rows: RowView[];
  pendientes: string[];
}) {
  const pendientesSet = new Set(pendientes);
  const anteriores = rows.slice(1);
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const detalle = detallePorId(anteriores, detalleId);

  return (
    <div className="space-y-3">
      {rows.length === 0 && pendientes.length === 0 && (
        <p className="text-sm text-muted-foreground py-6 text-center">
          Sin cierres en el periodo. Use el form de arriba para crear el primero.
        </p>
      )}

      {rows[0] ? (
        <CierreCard
          row={rows[0]}
          hasMovimiento={pendientesSet.has(rows[0].fecha.slice(0, 10))}
        />
      ) : null}

      {pendientes.map((fecha) => (
        <PendienteCard key={fecha} fecha={fecha} />
      ))}

      {anteriores.length > 0 ? (
        <CierresAnteriores
          rows={anteriores}
          onSelect={(id) => setDetalleId(id)}
        />
      ) : null}

      <DetalleCierreAnteriorSheet
        key={detalle?.id ?? "cerrado"}
        detalle={detalle}
        hasMovimiento={
          detalle
            ? pendientesSet.has(detalle.fecha.slice(0, 10))
            : false
        }
        onOpenChange={(open) => {
          if (!open) setDetalleId(null);
        }}
      />
    </div>
  );
}

function CierresAnteriores({
  rows,
  onSelect,
}: {
  rows: RowView[];
  onSelect: (id: string) => void;
}) {
  function handleClick(row: RowView, event: MouseEvent) {
    if (esObjetivoInteractivo(event.target)) return;
    onSelect(row.id);
  }

  function handleKeyDown(row: RowView, event: KeyboardEvent) {
    if (!esTeclaDeActivacion(event.key)) return;
    if (esObjetivoInteractivo(event.target)) return;
    event.preventDefault();
    onSelect(row.id);
  }

  return (
    <section className="space-y-3 pt-2">
      <header>
        <h2 className="font-heading text-lg font-bold">Cierres anteriores</h2>
        <p className="text-sm text-muted-foreground">
          Toque una fila para ver el motivo y el responsable
        </p>
      </header>

      <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
        <table className="w-full text-sm" data-slot="cierres-anteriores-tabla">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-3 font-medium">Fecha / Revisión</th>
              <th className="px-4 py-3 text-right font-medium">Esperado</th>
              <th className="px-4 py-3 text-right font-medium">Contado</th>
              <th className="px-4 py-3 text-right font-medium">Descuadre</th>
              <th className="w-8 px-3 py-3" aria-hidden />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const date = new Date(row.fecha);
              const descuadre = formatoDescuadreCompacto(row.descuadre);
              const revision = row.revisadoPor ?? row.anotadoPor;
              const label = `Ver cierre del ${formatShortDate(date)}`;
              return (
                <tr
                  key={row.id}
                  tabIndex={0}
                  aria-label={label}
                  className={cn(
                    "border-b border-border last:border-0 hover:bg-muted/30",
                    FILA_CLICKABLE,
                  )}
                  onClick={(e) => handleClick(row, e)}
                  onKeyDown={(e) => handleKeyDown(row, e)}
                >
                  <td className="px-4 py-3">
                    <div className="font-medium">
                      {diaSemana(date)} {formatShortDate(date)}
                    </div>
                    {revision ? (
                      <div className="text-xs text-muted-foreground">
                        {revision}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right font-numeric tabular-nums">
                    {formatCOP(row.efectivoAcumulado)}
                  </td>
                  <td className="px-4 py-3 text-right font-numeric tabular-nums">
                    {row.efectivoRealContado == null
                      ? "—"
                      : formatCOP(row.efectivoRealContado)}
                  </td>
                  <td className={cn("px-4 py-3 text-right", descuadre.clase)}>
                    {descuadre.texto}
                  </td>
                  <td className="px-3 py-3 text-muted-foreground">
                    <ChevronRight className="size-4" aria-hidden />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul
        className="space-y-2 md:hidden"
        data-slot="cierres-anteriores-mobile"
      >
        {rows.map((row) => {
          const date = new Date(row.fecha);
          const descuadre = formatoDescuadreCompacto(row.descuadre);
          const label = `Ver cierre del ${formatShortDate(date)}`;
          return (
            <li key={row.id}>
              <div
                role="button"
                tabIndex={0}
                aria-label={label}
                className={cn(
                  "flex min-h-[60px] flex-col justify-center gap-1 rounded-xl border border-border bg-card px-4 py-3 hover:bg-muted/30",
                  FILA_CLICKABLE,
                )}
                onClick={(e) => handleClick(row, e)}
                onKeyDown={(e) => handleKeyDown(row, e)}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">
                    {diaSemana(date)} {formatShortDate(date)}
                  </span>
                  <span className={descuadre.clase}>{descuadre.texto}</span>
                </div>
                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span>
                    Esperado{" "}
                    <span className="font-numeric tabular-nums text-foreground">
                      {formatCOP(row.efectivoAcumulado)}
                    </span>
                  </span>
                  <span>
                    Contado{" "}
                    <span className="font-numeric tabular-nums text-foreground">
                      {row.efectivoRealContado == null
                        ? "—"
                        : formatCOP(row.efectivoRealContado)}
                    </span>
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function montoCampo(valor: number): ReactNode {
  return <span className="font-numeric tabular-nums">{formatCOP(valor)}</span>;
}

function DetalleCierreAnteriorSheet({
  detalle,
  hasMovimiento,
  onOpenChange,
}: {
  detalle: RowView | null;
  hasMovimiento: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const date = detalle ? new Date(detalle.fecha) : null;
  const fechaStr = detalle?.fecha.slice(0, 10) ?? "";
  const estado = detalle ? estadoCierreDetalle(detalle.descuadre) : "Sin conteo";
  const descuadre = detalle
    ? formatoDescuadreCompacto(detalle.descuadre)
    : null;

  async function handleSubmit(formData: FormData) {
    setSaving(true);
    try {
      const result = await persistirCierre(formData);
      if (!result.ok) {
        toast.error(result.error);
      } else {
        toast.success("Cierre guardado");
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    await eliminarCierrePorFecha(fechaStr);
    toast.success("Cierre eliminado");
    onOpenChange(false);
  }

  return (
    <>
      <DetailSheet
        open={detalle != null}
        onOpenChange={(open) => {
          if (!open) setEditing(false);
          onOpenChange(open);
        }}
        title={
          date
            ? `${diaSemana(date)} ${formatShortDate(date)}`
            : "Cierre"
        }
        description={date ? formatShortDate(date) : undefined}
        badge={
          detalle ? (
            <StatusBadge
              tono={
                estado === "Cuadrado"
                  ? "exito"
                  : estado === "Con descuadre"
                    ? "peligro"
                    : "alerta"
              }
            >
              {estado}
            </StatusBadge>
          ) : undefined
        }
        monto={
          descuadre ? (
            <span className={descuadre.clase}>{descuadre.texto}</span>
          ) : undefined
        }
        fields={
          detalle
            ? [
                {
                  label: "Caja de apertura",
                  value: montoCampo(detalle.cajaApertura),
                },
                {
                  label: "Caja al cierre",
                  value: montoCampo(detalle.cajaCierre),
                },
                {
                  label: "Efectivo guardado",
                  value: montoCampo(detalle.efectivoGuardado),
                },
                {
                  label: "Conteo físico",
                  value:
                    detalle.efectivoRealContado == null
                      ? "Sin conteo"
                      : montoCampo(detalle.efectivoRealContado),
                },
                {
                  label: "Efectivo esperado",
                  value: montoCampo(detalle.efectivoAcumulado),
                },
                {
                  label: "Total venta del día",
                  value: montoCampo(detalle.totalVentaDelDia),
                },
                {
                  label: "Gastos de caja",
                  value: montoCampo(detalle.gastosCaja),
                },
                {
                  label: "Gastos en efectivo",
                  value: montoCampo(detalle.gastosEfectivo),
                },
                {
                  label: "Gastos por transferencia",
                  value: montoCampo(detalle.gastosTransferencia),
                },
                {
                  label: "Retiros en efectivo",
                  value: montoCampo(detalle.retirosEfectivo),
                },
                {
                  label: "Retiros por transferencia",
                  value: montoCampo(detalle.retirosTransferencia),
                },
                {
                  label: "Transferencia recibida",
                  value: montoCampo(detalle.transferenciaDia),
                },
                {
                  label: "Revisado por",
                  value:
                    detalle.revisadoPor ??
                    detalle.anotadoPor ??
                    "Sin responsable",
                },
                {
                  label: "Motivo de descuadre",
                  value: detalle.motivoDescuadre
                    ? etiquetaMotivo(detalle.motivoDescuadre)
                    : "Sin motivo anotado",
                },
              ]
            : []
        }
        actions={
          detalle ? (
            editing ? (
              <form action={handleSubmit} className="w-full space-y-4">
                <input type="hidden" name="fecha" value={fechaStr} />
                <MoneyField
                  name="cajaApertura"
                  label="Caja de apertura"
                  defaultValue={detalle.cajaApertura}
                  idKey={`${fechaStr}-detalle`}
                  help="Con lo que empezó el día."
                />
                <MoneyField
                  name="cajaCierre"
                  label="Caja al cierre"
                  defaultValue={detalle.cajaCierre}
                  idKey={`${fechaStr}-detalle`}
                  help="Lo que quedó contado en caja."
                />
                <MoneyField
                  name="efectivoGuardado"
                  label="Efectivo guardado"
                  defaultValue={detalle.efectivoGuardado}
                  idKey={`${fechaStr}-detalle`}
                  help="Apartado de la caja del día."
                />
                <div className="space-y-1.5">
                  <Label htmlFor={`real-${fechaStr}-detalle`}>
                    Conteo físico
                  </Label>
                  <Input
                    id={`real-${fechaStr}-detalle`}
                    name="efectivoRealContado"
                    type="text"
                    inputMode="numeric"
                    defaultValue={detalle.efectivoRealContado ?? ""}
                    placeholder="Dejar vacío si no se contó"
                    className="font-numeric tabular-nums"
                  />
                </div>
                {detalle.descuadre != null && detalle.descuadre !== 0 ? (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`motivo-${fechaStr}-detalle`}>
                        Motivo del descuadre
                      </Label>
                      <select
                        id={`motivo-${fechaStr}-detalle`}
                        name="motivoDescuadre"
                        defaultValue={detalle.motivoDescuadre ?? ""}
                        className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
                      >
                        <option value="">Seleccione un motivo</option>
                        {MOTIVOS_DESCUADRE.map((m) => (
                          <option key={m} value={m}>
                            {etiquetaMotivo(m)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`revisado-${fechaStr}-detalle`}>
                        Revisado por
                      </Label>
                      <Input
                        id={`revisado-${fechaStr}-detalle`}
                        name="revisadoPor"
                        defaultValue={detalle.revisadoPor ?? ""}
                        maxLength={80}
                        placeholder="Quién contó la plata"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <input type="hidden" name="motivoDescuadre" value="" />
                    <input type="hidden" name="revisadoPor" value="" />
                  </>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditing(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" size="sm" disabled={saving}>
                    <Save className="size-4" />
                    {saving ? "Guardando…" : "Guardar"}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(true)}
                >
                  <Pencil className="size-4" />
                  Editar
                </Button>
                {!hasMovimiento ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteOpen(true)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                    Eliminar
                  </Button>
                ) : null}
              </div>
            )
          ) : null
        }
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Eliminar cierre"
        description={
          date
            ? `¿Eliminar el cierre del ${formatShortDate(date)}? Esta acción no se puede deshacer.`
            : "¿Eliminar este cierre?"
        }
        confirmLabel="Eliminar"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </>
  );
}

function PendienteCard({ fecha }: { fecha: string }) {
  const [open, setOpen] = useState(false);
  const date = new Date(fecha);

  return (
    <Card className="border-pending-border bg-pending-soft">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full text-left px-4 py-3 flex items-center gap-3"
      >
        {open ? (
          <ChevronDown className="size-4 shrink-0" />
        ) : (
          <ChevronRight className="size-4 shrink-0" />
        )}
        <AlertTriangle className="size-4 shrink-0 text-pending" />
        <div className="flex-1">
          <div className="font-medium text-sm">
            {diaSemana(date)} {formatShortDate(date)}
          </div>
          <div className="text-xs text-muted-foreground">
            Hay movimientos pero todavía no se hizo el cierre
          </div>
        </div>
      </button>
      {open && (
        <CardContent className="pt-0 pb-4">
          <Separator className="my-3" />
          <p className="text-sm text-muted-foreground">
            Para hacer el cierre de este día, primero cargue los gastos / retiros /
            Transferencia en sus respectivas páginas. Después regrese acá y cree el cierre
            con el botón de arriba.
          </p>
        </CardContent>
      )}
    </Card>
  );
}

function CierreCard({
  row,
  hasMovimiento,
}: {
  row: RowView;
  hasMovimiento: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const date = new Date(row.fecha);
  const fechaStr = row.fecha.slice(0, 10);
  const tieneDescuadre = row.descuadre != null && row.descuadre !== 0;
  const sinDescuadreYContado =
    row.descuadre === 0 && row.efectivoRealContado != null;

  async function handleSubmit(formData: FormData) {
    setSaving(true);
    try {
      const result = await persistirCierre(formData);
      if (!result.ok) {
        toast.error(result.error);
      } else {
        toast.success("Cierre guardado");
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    await eliminarCierrePorFecha(fechaStr);
    toast.success("Cierre eliminado");
  }

  return (
    <CierreDeHoy
      row={row}
      date={date}
      fechaStr={fechaStr}
      tieneDescuadre={tieneDescuadre}
      sinDescuadreYContado={sinDescuadreYContado}
      editing={editing}
      setEditing={setEditing}
      saving={saving}
      hasMovimiento={hasMovimiento}
      onSubmit={handleSubmit}
      onDelete={() => setDeleteOpen(true)}
      deleteOpen={deleteOpen}
      setDeleteOpen={setDeleteOpen}
      onConfirmDelete={handleDelete}
    />
  );
}

function CierreDeHoy({
  row,
  date,
  fechaStr,
  tieneDescuadre,
  sinDescuadreYContado,
  editing,
  setEditing,
  saving,
  hasMovimiento,
  onSubmit,
  onDelete,
  deleteOpen,
  setDeleteOpen,
  onConfirmDelete,
}: {
  row: RowView;
  date: Date;
  fechaStr: string;
  tieneDescuadre: boolean;
  sinDescuadreYContado: boolean;
  editing: boolean;
  setEditing: (v: boolean) => void;
  saving: boolean;
  hasMovimiento: boolean;
  onSubmit: (formData: FormData) => void;
  onDelete: () => void;
  deleteOpen: boolean;
  setDeleteOpen: (v: boolean) => void;
  onConfirmDelete: () => void;
}) {
  const falta = row.descuadre != null && row.descuadre < 0;
  const sobra = row.descuadre != null && row.descuadre > 0;
  const previo =
    row.efectivoAcumulado -
    row.efectivoGuardado +
    row.gastosEfectivo +
    row.retirosEfectivo;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1.45fr_0.9fr]">
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="mb-2 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold">La caja del día</h2>
            <p className="text-sm text-muted-foreground">
              Revise el efectivo antes de cerrar.
            </p>
            {row.anotadoPor ? (
              <p className="text-xs text-muted-foreground">Anotó {row.anotadoPor}.</p>
            ) : null}
          </div>
          <span
            className={
              sinDescuadreYContado
                ? "rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-medium text-success"
                : "rounded-full bg-pending-soft px-2.5 py-1 text-[11px] font-medium text-pending"
            }
          >
            {sinDescuadreYContado ? "Cuadra" : "Por revisar"}
          </span>
        </div>

        {editing ? (
          <form action={onSubmit} className="mt-4 space-y-4">
            <input type="hidden" name="fecha" value={fechaStr} />
            <MoneyField
              name="cajaApertura"
              label="01 · Caja de apertura"
              defaultValue={row.cajaApertura}
              idKey={`${fechaStr}-hoy`}
              help={
                row.cajaAperturaEsSugerida
                  ? "Propuesta: la caja de cierre del día anterior. Cámbiela si el día arrancó con otra plata."
                  : "Con lo que empezó el día."
              }
            />
            <MoneyField
              name="cajaCierre"
              label="02 · Caja al cierre"
              defaultValue={row.cajaCierre}
              idKey={`${fechaStr}-hoy`}
              help="Lo que el sistema espera en caja."
            />
            <MoneyField
              name="efectivoGuardado"
              label="03 · Efectivo guardado"
              defaultValue={row.efectivoGuardado}
              idKey={`${fechaStr}-hoy`}
              help="Apartado de la caja del día."
            />
            <div className="space-y-1.5">
              <Label htmlFor={`real-${fechaStr}-hoy`}>04 · Conteo físico</Label>
              <Input
                id={`real-${fechaStr}-hoy`}
                name="efectivoRealContado"
                type="text"
                inputMode="numeric"
                defaultValue={row.efectivoRealContado ?? ""}
                placeholder="Lo que usted contó"
                className="font-numeric tabular-nums"
              />
            </div>

            {/*
              La constancia aparece solo cuando el dia no cuadra. Pedirla
              siempre seria pedir explicacion por algo que esta bien.
            */}
            {tieneDescuadre ? (
              <div className="space-y-3 rounded-lg border border-danger-border bg-danger-soft p-4">
                <div>
                  <p className="text-[13px] font-semibold text-danger">
                    Deje constancia antes de confirmar
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    El motivo y el responsable ayudan a revisar este cierre
                    después.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`motivo-${fechaStr}`}>
                    Motivo del descuadre
                  </Label>
                  <select
                    id={`motivo-${fechaStr}`}
                    name="motivoDescuadre"
                    defaultValue={row.motivoDescuadre ?? ""}
                    required
                    className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
                  >
                    <option value="">Seleccione un motivo</option>
                    {MOTIVOS_DESCUADRE.map((m) => (
                      <option key={m} value={m}>
                        {etiquetaMotivo(m)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`revisado-${fechaStr}`}>Revisado por</Label>
                  <Input
                    id={`revisado-${fechaStr}`}
                    name="revisadoPor"
                    defaultValue={row.revisadoPor ?? ""}
                    maxLength={80}
                    required
                    placeholder="Quién contó la plata"
                  />
                </div>
              </div>
            ) : null}

            <Button
              type="submit"
              disabled={saving}
              className="h-11 w-full rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover"
            >
              <Check className="size-4" />
              {saving ? "Guardando…" : "Confirmar cierre"}
            </Button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="w-full text-center text-sm text-muted-foreground"
            >
              Cancelar
            </button>
          </form>
        ) : (
          <>
            <ol className="mt-2 divide-y divide-border">
              <FilaCierre
                n="01"
                titulo="Caja de apertura"
                detalle="Con lo que empezó el día"
                valor={formatCOP(row.cajaApertura)}
                accion={
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    aria-label="Corregir caja de apertura"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                }
              />
              <FilaCierre
                n="02"
                titulo="Caja al cierre"
                detalle="Lo que el sistema espera en caja"
                valor={formatCOP(row.cajaCierre)}
              />
              <FilaCierre
                n="03"
                titulo="Efectivo guardado"
                detalle="Apartado de la caja del día"
                valor={formatCOP(row.efectivoGuardado)}
              />
              <FilaCierre
                n="04"
                titulo="Conteo físico"
                detalle="Lo que usted contó"
                valor={
                  row.efectivoRealContado == null
                    ? "Sin conteo"
                    : formatCOP(row.efectivoRealContado)
                }
              />
              <FilaCierre
                n="05"
                titulo="Descuadre"
                detalle={
                  row.descuadre == null
                    ? "Aparece cuando hay conteo"
                    : falta
                      ? "Falta plata en la caja"
                      : sobra
                        ? "Sobra plata en la caja"
                        : "La caja cuadra"
                }
                valor={row.descuadre == null ? "—" : formatCOP(row.descuadre)}
                alerta={tieneDescuadre}
              />
            </ol>
            <p className="mt-4 text-sm text-muted-foreground">
              Si la apertura no es correcta,{" "}
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="font-medium text-link underline-offset-4 hover:underline"
              >
                corríjala aquí
              </button>
              .
            </p>
            <Button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-3 h-11 w-full rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover"
            >
              <Check className="size-4" />
              Confirmar cierre
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              {tieneDescuadre
                ? "La diferencia queda visible aunque confirme el cierre."
                : "Al confirmar, el conteo queda guardado en este día."}
            </p>
            {!hasMovimiento ? (
              <button
                type="button"
                onClick={onDelete}
                className="mt-2 w-full text-center text-xs text-muted-foreground hover:text-destructive"
              >
                Eliminar este cierre
              </button>
            ) : null}
          </>
        )}
      </section>

      <div className="space-y-4">
        {tieneDescuadre && row.descuadre != null ? (
          <section className="rounded-xl border border-danger-border bg-danger-soft p-5">
            <div className="flex items-start gap-2 text-danger">
              <AlertTriangle className="mt-0.5 size-5 shrink-0" />
              <div>
                <h2 className="font-heading text-lg font-bold">
                  {falta ? "Hay un faltante por revisar" : "Hay un sobrante por revisar"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Compare el efectivo con la planilla y revise que no falte un gasto.
                </p>
                <p className="mt-3 text-3xl font-bold font-numeric tabular-nums">
                  {formatCOP(Math.abs(row.descuadre))}
                </p>
              </div>
            </div>
          </section>
        ) : null}

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-heading text-lg font-bold">Cómo llegamos al cierre</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            {diaSemana(date)} {formatShortDate(date)}
          </p>
          <dl className="space-y-2 text-sm">
            <LineaCuenta etiqueta="Efectivo anterior" valor={previo} />
            <LineaCuenta etiqueta="+ Efectivo guardado" valor={row.efectivoGuardado} />
            <LineaCuenta etiqueta="− Gastos en efectivo" valor={row.gastosEfectivo} />
            <LineaCuenta etiqueta="− Retiros en efectivo" valor={row.retirosEfectivo} />
            <LineaCuenta
              etiqueta="Efectivo esperado"
              valor={row.efectivoAcumulado}
              fuerte
            />
          </dl>
          <p className="mt-4 text-xs text-muted-foreground">
            Para el día siguiente se propondrá {formatCOP(row.cajaCierre)} como
            apertura. Usted debe revisarla y confirmarla.
          </p>
        </section>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Eliminar cierre"
        description={`¿Eliminar el cierre del ${formatShortDate(date)}? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        variant="destructive"
        onConfirm={onConfirmDelete}
      />
    </div>
  );
}

function LineaCuenta({
  etiqueta,
  valor,
  fuerte,
}: {
  etiqueta: string;
  valor: number;
  fuerte?: boolean;
}) {
  return (
    <div
      className={
        fuerte
          ? "flex items-baseline justify-between gap-3 border-t border-border pt-2 font-semibold"
          : "flex items-baseline justify-between gap-3"
      }
    >
      <dt className="text-muted-foreground">{etiqueta}</dt>
      <dd className="font-numeric tabular-nums">{formatCOP(valor)}</dd>
    </div>
  );
}

function FilaCierre({
  n,
  titulo,
  detalle,
  valor,
  alerta,
  accion,
}: {
  n: string;
  titulo: string;
  detalle: string;
  valor: string;
  alerta?: boolean;
  accion?: ReactNode;
}) {
  return (
    <li className={alerta ? "flex items-center gap-3 bg-danger-soft px-1 py-3" : "flex items-center gap-3 px-1 py-3"}>
      <span className="w-6 text-xs font-semibold text-muted-foreground">{n}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{titulo}</span>
        <span className="block text-xs text-muted-foreground">{detalle}</span>
      </span>
      <span className={alerta ? "font-semibold font-numeric tabular-nums text-danger" : "font-semibold font-numeric tabular-nums"}>
        {valor}
      </span>
      {accion}
    </li>
  );
}

function MoneyField({
  name,
  label,
  defaultValue,
  idKey,
  help,
  highlight,
}: {
  name: string;
  label: string;
  defaultValue: number;
  /** Clave única por fila (la fecha): evita ids duplicados en el DOM. */
  idKey: string;
  help: string;
  highlight?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`${name}-${idKey}`} className={highlight ? "font-semibold" : ""}>
        {label}
      </Label>
      <Input
        id={`${name}-${idKey}`}
        name={name}
        type="text"
        inputMode="numeric"
        defaultValue={defaultValue}
        className={
          "font-numeric tabular-nums " + (highlight ? "border-primary font-semibold" : "")
        }
      />
      <p className="text-xs text-muted-foreground">{help}</p>
    </div>
  );
}
