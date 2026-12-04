import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PrintPage({ children, className, orientation = "portrait", style }: { children: ReactNode; className?: string; orientation?: "portrait" | "landscape"; style?: Record<string, string> }) {
  return <main className={cn("print-page", orientation === "landscape" && "print-page-landscape", className)} style={style as CSSProperties | undefined}><div className="print-page-body">{children}</div></main>;
}
