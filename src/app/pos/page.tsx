"use client";

import { Loader2 } from "lucide-react";
import { ErrorState } from "@/components/common";
import { Checkout } from "./checkout";
import { RegisterSelect } from "./register-select";
import { useCurrentSession } from "./shared";

/** No open session → choose a register; otherwise sell on it (PRD §9.2). */
export default function PosPage() {
  const current = useCurrentSession();
  if (current.isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Loader2 className="text-muted-foreground animate-spin" aria-label="Loading" />
      </div>
    );
  }
  if (current.isError) return <ErrorState error={current.error} onRetry={() => current.refetch()} />;
  return current.data ? <Checkout session={current.data} /> : <RegisterSelect />;
}
