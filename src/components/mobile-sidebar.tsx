"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogOut, Menu } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { SidebarNav, type NavBadges } from "@/components/sidebar-nav";
import { NAV_SECTIONS, rutaActiva } from "@/lib/nav";
import { cn } from "@/lib/utils";

const TABS_ADMIN = [
  { href: "/", label: "Balance" },
  { href: "/ingesta", label: "Foto" },
  { href: "/gastos", label: "Gastos" },
  { href: "/cierre", label: "Cierre" },
] as const;

const TABS_CAJERO = [
  { href: "/ingesta", label: "Foto" },
  { href: "/gastos", label: "Gastos" },
  { href: "/cierre", label: "Cierre" },
  { href: "/transferencia", label: "Transferencia" },
] as const;

/** Hamburger + sheet lateral con el menú completo (mobile). */
export function MobileMenuButton({
  isAdmin,
  nombreTienda,
  badges,
  nombreUsuario,
  roleLabel,
  logoutAction,
}: {
  isAdmin: boolean;
  nombreTienda: string;
  badges: NavBadges;
  nombreUsuario: string;
  roleLabel: string;
  logoutAction: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const inicial = inicialesDe(nombreUsuario);

  return (
    <>
      <button
        type="button"
        aria-label="Abrir menú"
        onClick={() => setOpen(true)}
        className="flex size-11 shrink-0 items-center justify-center rounded-md text-foreground hover:bg-muted md:hidden"
      >
        <Menu className="size-5" />
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="flex w-72 flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar p-0 text-sidebar-foreground [&_[data-slot=sheet-close]]:text-sidebar-muted [&_[data-slot=sheet-close]]:hover:bg-sidebar-hover [&_[data-slot=sheet-close]]:hover:text-sidebar-hover-foreground"
        >
          <SheetHeader className="space-y-0 px-4 py-4 text-left">
            <SheetTitle className="flex items-center text-sidebar-foreground">
              <span className="flex min-w-0 flex-col">
                <span className="font-heading text-base font-medium">Mi Caja</span>
                <span className="truncate text-xs font-normal text-sidebar-muted">
                  {nombreTienda}
                </span>
              </span>
            </SheetTitle>
          </SheetHeader>
          <SidebarNav
            isAdmin={isAdmin}
            badges={badges}
            onNavigate={() => setOpen(false)}
            className="min-h-0 flex-1 px-3 pb-6"
          />
          <div className="mt-auto flex items-center gap-2.5 border-t border-sidebar-border px-5 py-5">
            <div className="flex size-[34px] shrink-0 items-center justify-center rounded-full border border-sidebar-border bg-sidebar-accent text-xs font-bold text-sidebar-accent-foreground">
              {inicial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold">
                {nombreUsuario}
              </div>
              <div className="truncate text-xs text-sidebar-muted">
                {roleLabel}
              </div>
            </div>
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                aria-label="Cerrar sesión"
                className="size-11 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-hover-foreground"
              >
                <LogOut className="size-[17px]" />
              </Button>
            </form>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function MobileTabBar({
  isAdmin,
  badges,
}: {
  isAdmin: boolean;
  badges: NavBadges;
}) {
  const pathname = usePathname();
  const tabs = isAdmin ? TABS_ADMIN : TABS_CAJERO;
  const items = tabs
    .map((tab) => {
      const item = NAV_SECTIONS.flatMap((s) => s.items).find(
        (i) => i.href === tab.href,
      );
      return item ? { ...item, tabLabel: tab.label } : null;
    })
    .filter((i): i is NonNullable<typeof i> => i !== null);

  return (
    <nav
      aria-label="Atajos"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar text-sidebar-foreground backdrop-blur print:hidden md:hidden"
    >
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          const active = rutaActiva(pathname, item.href);
          const cuenta = item.badge ? badges[item.badge] : 0;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-11 flex-col items-center justify-center gap-0.5 px-1 py-2 text-xs",
                  active
                    ? "font-medium text-sidebar-hover-foreground"
                    : "text-sidebar-muted",
                )}
              >
                <item.icon className="size-5" />
                <span className="truncate">{item.tabLabel}</span>
                {item.href === "/cierre" && badges.alertaCierre ? (
                  <span
                    className="absolute top-2 right-3 size-1.5 rounded-full bg-danger"
                    aria-label="Hay un cierre por revisar"
                  />
                ) : null}
                {cuenta > 0 && (
                  <span className="absolute right-2 top-1 rounded-md border border-pending-border bg-pending-soft px-1 text-[10px] font-semibold text-pending">
                    {cuenta}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function inicialesDe(nombre?: string | null): string {
  const partes = (nombre ?? "").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "U";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}
