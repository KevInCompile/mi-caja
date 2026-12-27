import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock3,
  Landmark,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { cn } from "cn";
import type { Aviso, TipoAviso } from "@/lib/avisos";

const LIMITE_LISTA = 5;

const ICONO_POR_TIPO: Record<TipoAviso, LucideIcon> = {
  DESCUADRE: AlertTriangle,
  CIERRE_ABIERTO: Wallet,
  BORRADORES: Camera,
  DEUDA_VENCIDA: Landmark,
  DEUDA_POR_VENCER: Clock3,
};

const ACCION_POR_TIPO: Record<TipoAviso, string> = {
  DESCUADRE: "Ver cierre",
  CIERRE_ABIERTO: "Ver cierre",
  BORRADORES: "Revisar",
  DEUDA_VENCIDA: "Ver deuda",
  DEUDA_POR_VENCER: "Ver deuda",
};

export function tonoIconoAviso(tipo: TipoAviso): "peligro" | "pendiente" {
  if (tipo === "DESCUADRE" || tipo === "DEUDA_VENCIDA") return "peligro";
  return "pendiente";
}

export function etiquetaAccionAviso(tipo: TipoAviso): string {
  return ACCION_POR_TIPO[tipo];
}

export function avisosParaResolverHoy(
  avisos: readonly Aviso[],
  limite = LIMITE_LISTA,
): Aviso[] {
  return avisos.slice(0, limite);
}

export function ParaResolverHoy({ avisos }: { avisos: readonly Aviso[] }) {
  const pendientes = avisos.length;
  const visibles = avisosParaResolverHoy(avisos);
  const restantes = Math.max(0, pendientes - visibles.length);
  const alDia = pendientes === 0;

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-heading text-lg font-bold">Para resolver hoy</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Lo que todavía pide su atención en la caja.
          </p>
        </div>
        <StatusBadge tono={alDia ? "exito" : "alerta"} size="md">
          {alDia
            ? "Todo al día"
            : `${pendientes} pendiente${pendientes === 1 ? "" : "s"}`}
        </StatusBadge>
      </div>

      {alDia ? (
        <div className="mt-5 flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-success-soft text-success"
          >
            <CheckCircle2 className="size-4" />
          </span>
          <p className="text-sm text-muted-foreground">
            Su caja está al día. No hay pendientes por resolver hoy.
          </p>
        </div>
      ) : (
        <>
          <ul className="mt-4 list-none divide-y divide-border p-0">
            {visibles.map((aviso) => (
              <li key={aviso.clave}>
                <FilaAviso aviso={aviso} />
              </li>
            ))}
          </ul>
          {restantes > 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Y {restantes} pendiente{restantes === 1 ? "" : "s"} más en la
              campanita
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

function FilaAviso({ aviso }: { aviso: Aviso }) {
  const Icono = ICONO_POR_TIPO[aviso.tipo];
  const tono = tonoIconoAviso(aviso.tipo);
  const accion = etiquetaAccionAviso(aviso.tipo);

  return (
    <Link
      href={aviso.href}
      className="grid min-h-[56px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5 hover:bg-accent/40"
    >
      <span
        aria-hidden
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-lg",
          tono === "peligro"
            ? "bg-danger-soft text-danger"
            : "bg-pending-soft text-pending",
        )}
      >
        <Icono className="size-4" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{aviso.titulo}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {aviso.detalle}
        </span>
      </span>
      <span className="inline-flex items-center gap-1 text-sm font-medium text-link">
        <span className="hidden sm:inline">{accion}</span>
        <ArrowRight className="size-4 shrink-0" />
      </span>
    </Link>
  );
}
