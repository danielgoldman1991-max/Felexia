"use client";

import { ShopFailure } from "@/components/shop/shop-failure";

export default function ShopAppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ShopFailure reset={reset} />;
}
