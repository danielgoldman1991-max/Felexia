import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EssentialEmptyCta } from "@/lib/essential-empty-states";

/** The single primary button of an ESSENTIEL empty state. */
export function EssentialEmptyAction({ cta }: { cta: EssentialEmptyCta }) {
  return <Button asChild><Link prefetch={false} href={cta.href}><Plus className="h-4 w-4" aria-hidden="true" />{cta.label}</Link></Button>;
}
