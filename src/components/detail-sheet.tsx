"use client";

import type { ReactNode } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type DetailField = {
  label: string;
  value: ReactNode;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Píldora de estado opcional (p. ej. `<StatusBadge>`). */
  badge?: ReactNode;
  /** Monto destacado; el caller lo formatea. */
  monto?: ReactNode;
  fields: DetailField[];
  nota?: string | null;
  actions?: ReactNode;
};

/**
 * Panel de detalle al tocar una fila: cabecera neutra, grilla de campos,
 * nota opcional y acciones al pie. No escribe nada: solo presenta.
 */
export function DetailSheet({
  open,
  onOpenChange,
  title,
  description,
  badge,
  monto,
  fields,
  nota,
  actions,
}: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 sm:max-w-md"
      >
        <SheetHeader className="space-y-3 border-b border-border px-6 py-5 text-left">
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <SheetTitle className="font-heading text-lg font-semibold">
              {title}
            </SheetTitle>
            {badge}
          </div>
          {description ? (
            <SheetDescription>{description}</SheetDescription>
          ) : null}
          {monto != null ? (
            <p className="font-numeric text-2xl font-bold tabular-nums">
              {monto}
            </p>
          ) : null}
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {fields.length > 0 ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
              {fields.map((campo) => (
                <div key={campo.label} className="min-w-0 space-y-1">
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    {campo.label}
                  </dt>
                  <dd className="text-sm break-words">{campo.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {nota?.trim() ? (
            <div className="space-y-1 rounded-lg bg-muted/40 px-3 py-3">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Nota
              </p>
              <p className="text-sm whitespace-pre-wrap">{nota.trim()}</p>
            </div>
          ) : null}
        </div>

        {actions ? (
          <SheetFooter
            className={cn(
              "mt-auto flex-row flex-wrap justify-end gap-2 border-t border-border px-6 py-4",
            )}
          >
            {actions}
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
