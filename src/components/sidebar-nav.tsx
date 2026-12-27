"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { AppVersion } from "@/components/app-version";
import {
  NAV_SECTIONS,
  navItemForPathname,
  rutaActiva,
  type NavItem,
  type NavSection,
} from "@/lib/nav";
import { cn } from "@/lib/utils";

export type NavBadges = {
  borradores: number;
  deudas: number;
  alertaCierre?: boolean;
};

export function SidebarNav({
  isAdmin,
  onNavigate,
  className,
  badges,
}: {
  /** Muestra los items `adminOnly` (el proxy igual bloquea la URL directa). */
  isAdmin: boolean;
  /** Se dispara al navegar, para cerrar el `Sheet` de mobile. */
  onNavigate?: () => void;
  className?: string;
  badges?: NavBadges;
}) {
  const pathname = usePathname();

  const secciones = useMemo<NavSection[]>(() => {
    return NAV_SECTIONS.map((s) => {
      if (!isAdmin && s.adminOnly) return { title: s.title, items: [] };
      const items = s.items.filter(
        (i) => (isAdmin || !i.adminOnly) && (isAdmin || !i.ocultoParaCajero),
      );
      return { title: s.title, items };
    }).filter((s) => s.items.length > 0);
  }, [isAdmin]);

  return (
    <nav className={cn("flex flex-col gap-4", className)} aria-label="Menú principal">
      {secciones.map((section) => (
        <div key={section.title}>
          <p className="mb-3 px-3.5 text-xs font-semibold tracking-[0.16em] text-sidebar-muted uppercase">
            {section.title}
          </p>
          <div className="space-y-0.5">
            {section.items.map((item) => (
              <SidebarNavLink
                key={item.href}
                item={item}
                pathname={pathname}
                onNavigate={onNavigate}
                badge={cuentaDe(item, badges)}
                alertaCierre={badges?.alertaCierre}
              />
            ))}
          </div>
        </div>
      ))}
      <AppVersion tone="sidebar" className="mt-2 px-3.5" />
    </nav>
  );
}

/**
 * Identidad de la ruta activa para la barra superior: icono + label tomados
 * de `NAV_SECTIONS`, así que sigue a la navegación sin duplicar el catálogo.
 * Las páginas que no están en el menú (ej. `/configuracion`) caen al último
 * segmento de la URL.
 */
export function PageIdentity({ className }: { className?: string }) {
  const pathname = usePathname();
  const item = navItemForPathname(pathname);
  const label =
    item?.label ??
    (pathname.split("/").filter(Boolean).pop() ?? "Balance");

  return (
    <div className={cn("flex min-w-0 items-center gap-2 text-sm", className)}>
      {/*
        En un teléfono la barra ya va justa de ancho: el prefijo se esconde y
        queda el nombre de la pantalla, que es el dato que ubica a quien mira.
      */}
      <span className="hidden text-muted-foreground sm:inline">Mi tienda</span>
      <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground sm:inline" />
      <span className="truncate font-medium">{label}</span>
    </div>
  );
}

function cuentaDe(item: NavItem, badges?: NavBadges): number {
  if (!item.badge || !badges) return 0;
  return badges[item.badge] ?? 0;
}

function SidebarNavLink({
  item,
  pathname,
  onNavigate,
  badge = 0,
  alertaCierre = false,
}: {
  item: NavItem;
  pathname: string;
  onNavigate?: () => void;
  badge?: number;
  alertaCierre?: boolean;
}) {
  const active = rutaActiva(pathname, item.href);
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex min-h-11 items-center gap-3 rounded-[7px] px-[13px] text-[13px] font-medium transition-colors",
        active
          ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
          : "text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-hover-foreground",
      )}
    >
      <item.icon className="size-[19px] shrink-0" />
      <span className="truncate">{item.label}</span>
      {item.href === "/cierre" && alertaCierre ? (
        <span
          className="ml-auto size-1.5 shrink-0 rounded-full bg-danger"
          aria-label="Hay un cierre por revisar"
        />
      ) : null}
      {badge > 0 && (
        <span className="ml-auto rounded-[5px] border border-pending-border bg-pending-soft px-1.5 py-px text-[10px] font-medium font-numeric tabular-nums text-pending">
          {badge}
        </span>
      )}
    </Link>
  );
}
