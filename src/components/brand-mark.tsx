import { cn } from "@/lib/utils";

/**
 * Monograma «M.» de la marca: tinta `#030a11` con acento azul 300.
 * En oscuro lleva borde para no fundirse con la barra.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-lg bg-ink text-ink-foreground dark:border dark:border-sidebar-border",
        className,
      )}
      aria-hidden
    >
      <span className="font-heading text-xl font-extrabold leading-none">
        M<span className="text-ink-accent">.</span>
      </span>
    </div>
  );
}
