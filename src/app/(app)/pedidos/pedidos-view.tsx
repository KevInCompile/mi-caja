"use client";

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import { toast } from "sonner";
import { Check, Plus, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DetailSheet } from "@/components/detail-sheet";
import { PageHeading } from "@/components/page-heading";
import {
  StatusBadge,
  tonoDeEstadoTexto,
  type EstadoTono,
} from "@/components/status-badge";
import { formatCOP } from "@/lib/format";
import { MOBILE_FAB_CLASS } from "@/lib/mobile-fab";
import {
  OPCIONES_ESTADO_PEDIDO,
  etiquetaEstadoPedido,
  esEstadoPedidoAlternable,
  esPedidoPendiente,
  esPedidoRecibido,
  filtraPedidos,
  type EstadoPedidoFiltro,
  type PedidoResumen,
} from "@/lib/pedidos";
import { detallePorId, esTeclaDeActivacion } from "@/lib/row-interaction";
import {
  alternarEstadoPedidoAction,
  crearPedidoAction,
  eliminarPedidoAction,
} from "@/server/actions/pedidos";
import { INITIAL_ACTION_STATE } from "@/server/actions/_state";

type ProveedorOpt = { id: string; nombre: string };

function tonoDePedido(estado: string | null | undefined): EstadoTono {
  if (esPedidoRecibido(estado)) return "exito";
  if (esPedidoPendiente(estado)) return "alerta";
  return tonoDeEstadoTexto(estado ?? "");
}

export function PedidosView({
  pedidos,
  proveedores,
  total,
}: {
  pedidos: PedidoResumen[];
  proveedores: ProveedorOpt[];
  total: number;
}) {
  const [crearOpen, setCrearOpen] = useState(false);
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState<EstadoPedidoFiltro>("todos");
  const [proveedorId, setProveedorId] = useState("");

  const filtrados = filtraPedidos(pedidos, { q, estado, proveedorId });
  const detalle = detallePorId(pedidos, detalleId);

  return (
    <div className="space-y-4 p-4 md:p-10">
      <PageHeading
        kicker="Notas, sin mover la caja"
        title="Pedidos"
        description={`Total ${formatCOP(total)} · no afecta el balance`}
        actions={
          <Sheet open={crearOpen} onOpenChange={setCrearOpen}>
            <SheetTrigger className="hidden md:inline-flex h-9 px-4 py-2 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary-hover">
              <Plus className="size-4" />
              Crear nota
            </SheetTrigger>
            <SheetContent side="right" className="w-full sm:max-w-xl p-0 gap-0">
              <SheetHeader className="px-6 py-4 border-b border-border bg-muted/40">
                <SheetTitle>Crear nota</SheetTitle>
                <SheetDescription>
                  Anote un pedido pendiente. No genera gasto ni deuda.
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-6 py-4">
                <PedidoForm
                  proveedores={proveedores}
                  onSuccess={() => setCrearOpen(false)}
                />
              </div>
            </SheetContent>
          </Sheet>
        }
      />

      <p className="rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
        Marcar un pedido como recibido no genera un gasto ni una deuda.
      </p>

      <FiltrosPedidos
        q={q}
        estado={estado}
        proveedorId={proveedorId}
        proveedores={proveedores}
        onQChange={setQ}
        onEstadoChange={setEstado}
        onProveedorChange={setProveedorId}
      />

      {filtrados.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No hay pedidos en esta vista.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtrados.map((p) => (
            <PedidoCard
              key={p.id}
              pedido={p}
              onOpen={() => setDetalleId(p.id)}
            />
          ))}
        </div>
      )}

      <DetallePedidoSheet
        detalle={detalle}
        onOpenChange={(open) => {
          if (!open) setDetalleId(null);
        }}
      />

      <div className={MOBILE_FAB_CLASS}>
        <Button
          type="button"
          onClick={() => setCrearOpen(true)}
          size="icon"
          className="size-14 rounded-full shadow-lg bg-primary hover:bg-primary-hover text-primary-foreground"
          aria-label="Crear nota"
        >
          <Plus className="size-6" />
        </Button>
      </div>
    </div>
  );
}

function FiltrosPedidos({
  q,
  estado,
  proveedorId,
  proveedores,
  onQChange,
  onEstadoChange,
  onProveedorChange,
}: {
  q: string;
  estado: EstadoPedidoFiltro;
  proveedorId: string;
  proveedores: ProveedorOpt[];
  onQChange: (v: string) => void;
  onEstadoChange: (v: EstadoPedidoFiltro) => void;
  onProveedorChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="min-w-0 flex-1 space-y-1.5">
        <Label htmlFor="pedidos-q">Buscar</Label>
        <Input
          id="pedidos-q"
          value={q}
          onChange={(e) => onQChange(e.target.value)}
          placeholder="Proveedor o nota"
        />
      </div>
      <div className="w-full space-y-1.5 sm:w-44">
        <Label htmlFor="pedidos-estado">Estado</Label>
        <Select
          value={estado}
          onValueChange={(v) => {
            if (!v) return;
            onEstadoChange(v as EstadoPedidoFiltro);
          }}
        >
          <SelectTrigger id="pedidos-estado" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OPCIONES_ESTADO_PEDIDO.map((op) => (
              <SelectItem key={op.valor} value={op.valor}>
                {op.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="w-full space-y-1.5 sm:w-56">
        <Label htmlFor="pedidos-proveedor">Proveedor</Label>
        <Select
          value={proveedorId || "__todos__"}
          onValueChange={(v) => {
            if (!v || v === "__todos__") onProveedorChange("");
            else onProveedorChange(v);
          }}
        >
          <SelectTrigger id="pedidos-proveedor" className="w-full">
            <SelectValue placeholder="Todos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__todos__">Todos</SelectItem>
            {proveedores.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function PedidoCard({
  pedido,
  onOpen,
}: {
  pedido: PedidoResumen;
  onOpen: () => void;
}) {
  const etiqueta = etiquetaEstadoPedido(pedido.estado);

  function handleKeyDown(event: KeyboardEvent) {
    if (!esTeclaDeActivacion(event.key)) return;
    event.preventDefault();
    onOpen();
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={handleKeyDown}
      className="flex cursor-pointer flex-col gap-3 rounded-xl border border-border bg-card p-4 text-left outline-none transition-colors hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <div className="flex items-start justify-between gap-2">
        <StatusBadge tono={tonoDePedido(pedido.estado)}>{etiqueta}</StatusBadge>
        <span className="text-xs text-muted-foreground">{pedido.dia}</span>
      </div>
      <h2 className="font-heading text-base font-semibold leading-snug">
        {pedido.proveedor}
      </h2>
      {pedido.nota ? (
        <p className="line-clamp-3 text-sm text-muted-foreground">
          {pedido.nota}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Sin nota</p>
      )}
      <div className="mt-auto flex items-end justify-between gap-2 pt-1">
        {pedido.valor > 0 ? (
          <span className="font-numeric text-sm font-semibold tabular-nums">
            {formatCOP(pedido.valor)}
          </span>
        ) : (
          <span />
        )}
        <span className="text-xs font-medium text-muted-foreground">
          Revisar nota →
        </span>
      </div>
    </article>
  );
}

function DetallePedidoSheet({
  detalle,
  onOpenChange,
}: {
  detalle: PedidoResumen | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const recibido = esPedidoRecibido(detalle?.estado);
  const alternable = esEstadoPedidoAlternable(detalle?.estado);

  function alternar() {
    if (!detalle) return;
    const fd = new FormData();
    fd.append("id", detalle.id);
    startTransition(async () => {
      const r = await alternarEstadoPedidoAction(fd);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(
        recibido
          ? "Pedido vuelto a pendiente"
          : "Pedido marcado como recibido",
      );
    });
  }

  function eliminar() {
    if (!detalle) return;
    const fd = new FormData();
    fd.append("id", detalle.id);
    startTransition(async () => {
      const r = await eliminarPedidoAction(fd);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Pedido eliminado");
      onOpenChange(false);
    });
  }

  return (
    <>
      <DetailSheet
        open={detalle != null}
        onOpenChange={onOpenChange}
        title={detalle?.proveedor ?? ""}
        description={detalle ? `Día ${detalle.dia}` : undefined}
        badge={
          detalle ? (
            <StatusBadge tono={tonoDePedido(detalle.estado)}>
              {etiquetaEstadoPedido(detalle.estado)}
            </StatusBadge>
          ) : undefined
        }
        monto={
          detalle && detalle.valor > 0 ? formatCOP(detalle.valor) : undefined
        }
        fields={
          detalle
            ? [
                { label: "Proveedor", value: detalle.proveedor },
                { label: "Día", value: detalle.dia },
                {
                  label: "Estado",
                  value: etiquetaEstadoPedido(detalle.estado),
                },
                {
                  label: "Valor",
                  value:
                    detalle.valor > 0 ? formatCOP(detalle.valor) : "Sin valor",
                },
              ]
            : []
        }
        nota={detalle?.nota}
        actions={
          detalle ? (
            <>
              {alternable ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={alternar}
                  disabled={pending}
                >
                  {recibido ? (
                    <>
                      <Undo2 className="size-4" />
                      Volver a pendiente
                    </>
                  ) : (
                    <>
                      <Check className="size-4" />
                      Marcar recibido
                    </>
                  )}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => setConfirmOpen(true)}
                disabled={pending}
              >
                <Trash2 className="size-4" />
                Eliminar
              </Button>
            </>
          ) : null
        }
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Eliminar pedido"
        description={
          detalle
            ? `¿Eliminar la nota de ${detalle.proveedor}? Esta acción no se puede deshacer.`
            : undefined
        }
        confirmLabel="Eliminar"
        variant="destructive"
        pending={pending}
        onConfirm={eliminar}
      />
    </>
  );
}

function PedidoForm({
  proveedores,
  onSuccess,
}: {
  proveedores: ProveedorOpt[];
  onSuccess?: () => void;
}) {
  const [state, action, pending] = useActionState(
    crearPedidoAction,
    INITIAL_ACTION_STATE,
  );
  const [proveedorId, setProveedorId] = useState(proveedores[0]?.id ?? "");
  const lastTs = useRef(0);

  useEffect(() => {
    if (state.ts && state.ts !== lastTs.current) {
      lastTs.current = state.ts;
      if (state.error) {
        toast.error(state.error);
      } else if (state.ok) {
        toast.success("Nota creada");
        onSuccess?.();
      }
    }
  }, [state, onSuccess]);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="proveedorId" value={proveedorId} />
      <div className="space-y-1.5">
        <Label htmlFor="proveedorId">Proveedor</Label>
        <Select
          value={proveedorId}
          onValueChange={(v) => {
            if (v) setProveedorId(v);
          }}
        >
          <SelectTrigger id="proveedorId" className="w-full">
            <SelectValue placeholder="Seleccione un proveedor" />
          </SelectTrigger>
          <SelectContent>
            {proveedores.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="dia">Día</Label>
        <Input
          id="dia"
          name="dia"
          placeholder="Ej. 15/09 o Jueves"
          maxLength={40}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="valor">Valor</Label>
        <Input
          id="valor"
          name="valor"
          inputMode="numeric"
          defaultValue="0"
          className="font-numeric tabular-nums"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="nota">Nota</Label>
        <Textarea
          id="nota"
          name="nota"
          placeholder="Qué pidió, cuándo llega, etc."
          maxLength={500}
          required
          rows={4}
        />
        <p className="text-xs text-muted-foreground">Máximo 500 caracteres.</p>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending || !proveedorId}>
          {pending ? "Guardando…" : "Crear nota"}
        </Button>
      </div>
    </form>
  );
}
