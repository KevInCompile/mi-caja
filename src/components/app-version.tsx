import { formatAppVersion } from "@/lib/version";
import { cn } from "@/lib/utils";

export function AppVersion({
  className,
  tone = "muted",
}: {
  className?: string;
  tone?: "muted" | "sidebar";
}) {
  return (
    <p
      className={cn(
        "text-xs font-numeric tabular-nums",
        tone === "sidebar" ? "text-sidebar-muted" : "text-muted-foreground",
        className,
      )}
      data-testid="app-version"
    >
      {formatAppVersion()}
    </p>
  );
}
