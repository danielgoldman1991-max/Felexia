import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ children, className, id, "data-testid": testId }: { children: ReactNode; className?: string; id?: string; "data-testid"?: string }) {
  return (
    <section id={id} data-testid={testId} className={cn("ui-card min-w-0 rounded-[var(--radius-lg)] border", className)}>
      {children}
    </section>
  );
}

export function CardHeader({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("ui-card-header border-b px-5 py-4", className)}>{children}</div>;
}

export function CardContent({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("ui-card-content p-5", className)}>{children}</div>;
}
