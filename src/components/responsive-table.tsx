"use client";

import type { KeyboardEvent, MouseEvent } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import {
  esObjetivoInteractivo,
  esTeclaDeActivacion,
} from "@/lib/row-interaction";
import { cn } from "@/lib/utils";

type Column<T> = {
  key: string;
  header: React.ReactNode;
  cell: (row: T, index: number) => React.ReactNode;
  align?: "left" | "right" | "center";
  width?: string;
  hideOnMobile?: boolean;
};

type Field<T> = {
  key: string;
  label: React.ReactNode;
  render: (row: T) => React.ReactNode;
  fullWidth?: boolean;
};

type Props<T> = {
  rows: T[];
  columns: Column<T>[];
  fields?: Field<T>[];
  emptyMessage?: React.ReactNode;
  rowClassName?: (row: T) => string | undefined;
  rowKey: (row: T, index: number) => string;
  onRowClick?: (row: T) => void;
  /** Etiqueta accesible cuando la fila/tarjeta abre el detalle. */
  rowLabel?: (row: T) => string;
};

const FILA_CLICKABLE =
  "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

export function ResponsiveTable<T>({
  rows,
  columns,
  fields,
  emptyMessage = "Sin resultados.",
  rowClassName,
  rowKey,
  onRowClick,
  rowLabel,
}: Props<T>) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-6 text-center">
        {emptyMessage}
      </p>
    );
  }

  const visibleCols = columns.filter((c) => !c.hideOnMobile);
  const cardFields: Field<T>[] =
    fields ??
    visibleCols.map((c) => ({
      key: c.key,
      label: c.header,
      render: (row) => c.cell(row, rows.indexOf(row)),
    }));

  function handleClick(row: T, event: MouseEvent) {
    if (!onRowClick) return;
    if (esObjetivoInteractivo(event.target)) return;
    onRowClick(row);
  }

  function handleKeyDown(row: T, event: KeyboardEvent) {
    if (!onRowClick) return;
    if (!esTeclaDeActivacion(event.key)) return;
    if (esObjetivoInteractivo(event.target)) return;
    event.preventDefault();
    onRowClick(row);
  }

  function etiqueta(row: T): string | undefined {
    if (!onRowClick) return undefined;
    return rowLabel?.(row) ?? "Ver detalle";
  }

  return (
    <>
      <div className="hidden md:block overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead
                  key={c.key}
                  className={cn(
                    c.align === "right" && "text-right",
                    c.align === "center" && "text-center",
                  )}
                  style={c.width ? { width: c.width } : undefined}
                >
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, i) => (
              <TableRow
                key={rowKey(row, i)}
                className={cn(
                  rowClassName?.(row),
                  onRowClick && FILA_CLICKABLE,
                )}
                tabIndex={onRowClick ? 0 : undefined}
                aria-label={etiqueta(row)}
                onClick={(e) => handleClick(row, e)}
                onKeyDown={(e) => handleKeyDown(row, e)}
              >
                {columns.map((c) => (
                  <TableCell
                    key={c.key}
                    className={cn(
                      c.align === "right" && "text-right",
                      c.align === "center" && "text-center",
                    )}
                  >
                    {c.cell(row, i)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div data-slot="responsive-cards" className="md:hidden space-y-3">
        {rows.map((row, i) => (
          <Card
            key={rowKey(row, i)}
            className={cn(
              rowClassName?.(row),
              onRowClick && FILA_CLICKABLE,
            )}
            tabIndex={onRowClick ? 0 : undefined}
            aria-label={etiqueta(row)}
            onClick={(e) => handleClick(row, e)}
            onKeyDown={(e) => handleKeyDown(row, e)}
          >
            <CardContent className="p-4 space-y-2">
              {cardFields.map((f) => (
                <div
                  key={f.key}
                  className={cn(
                    "flex justify-between items-baseline gap-2",
                    f.fullWidth && "block",
                  )}
                >
                  <span className="text-xs uppercase tracking-wide text-muted-foreground shrink-0">
                    {f.label}
                  </span>
                  <span className="text-sm text-right">{f.render(row)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
