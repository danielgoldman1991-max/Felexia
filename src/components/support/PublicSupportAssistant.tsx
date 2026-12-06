"use client";

import { usePathname } from "next/navigation";
import { showsPublicWhatsApp } from "@/lib/public-site";
import { PublicWhatsAppButton } from "./PublicWhatsAppButton";

/** WhatsApp on public visitor pages. The AI assistant component is not mounted. */
export function PublicSupportAssistant() {
  const pathname = usePathname();
  return pathname && showsPublicWhatsApp(pathname) ? <PublicWhatsAppButton /> : null;
}
