import type { ReactNode } from "react";
import { ModulePage } from "@/components/erp/module-page";
import { ShopChrome } from "@/components/shop/shop-chrome";
import { requireActiveWorkspace } from "@/lib/auth";

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const workspace = await requireActiveWorkspace();
  return (
    <ModulePage>
      <ShopChrome organization={workspace.organization.name} role={workspace.role}>
        {children}
      </ShopChrome>
    </ModulePage>
  );
}
