"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MonitorSmartphone } from "lucide-react";
import type { RegisterDto } from "@zawyehtoo/shared";
import { EmptyState, ErrorState, Field, LoadingRows } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { StoreSelect } from "../(admin)/inventory/stock";

const LAST = "retailpos.lastRegister";

/** PRD §9.2 register select: pick a register, enter the opening cash, start selling. */
export function RegisterSelect() {
  const { me, canIn } = useAuth();
  const queryClient = useQueryClient();
  const stores = (me?.stores ?? []).filter((s) => canIn("register.open", s.id));
  const [last] = useState<{ storeId?: string; registerId?: string }>(() => {
    try {
      return JSON.parse(localStorage.getItem(LAST) ?? "{}");
    } catch {
      return {};
    }
  });
  const [storeId, setStoreId] = useState(stores.some((s) => s.id === last.storeId) ? last.storeId! : (stores[0]?.id ?? ""));
  const [chosen, setChosen] = useState<RegisterDto | null>(null);
  const registers = useQuery({
    queryKey: ["registers", storeId],
    queryFn: () => api<{ data: RegisterDto[] }>("/registers", { query: { storeId } }).then((r) => r.data.filter((x) => x.status === "ACTIVE")),
    enabled: !!storeId,
  });

  if (stores.length === 0) return <EmptyState title="No store to sell in">Ask a manager to give you a register in a store.</EmptyState>;

  return (
    <div className="mx-auto grid max-w-4xl gap-6 p-4 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Choose a register</h1>
          <p className="text-muted-foreground text-sm">Signed in as {me?.user.name}</p>
        </div>
        {stores.length > 1 && <StoreSelect stores={stores} value={storeId} onChange={setStoreId} />}
      </div>
      {registers.isPending ? (
        <LoadingRows rows={3} />
      ) : registers.isError ? (
        <ErrorState error={registers.error} onRetry={() => registers.refetch()} />
      ) : registers.data.length === 0 ? (
        <EmptyState title="No registers in this store">A manager can add one under Stores.</EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {registers.data.map((r) => {
            const busy = !!r.openSession;
            return (
              <button key={r.id} type="button" disabled={busy} onClick={() => setChosen(r)} className="text-left disabled:cursor-not-allowed">
                <Card className={cn("h-full transition-colors", busy ? "opacity-60" : "hover:border-primary", r.id === last.registerId && !busy && "border-primary")}>
                  <CardContent className="flex items-start gap-3">
                    <MonitorSmartphone className="text-muted-foreground mt-0.5 size-5" />
                    <div>
                      <p className="font-medium">{r.name}</p>
                      <p className={cn("text-sm", busy ? "text-muted-foreground" : "text-green-700 dark:text-green-400")}>
                        {busy ? `In use by ${r.openSession!.openedBy.name} since ${formatDateTime(r.openSession!.openedAt)}` : "Available"}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </button>
            );
          })}
        </div>
      )}
      {chosen && (
        <OpenDialog
          register={chosen}
          onClose={() => setChosen(null)}
          onOpened={async () => {
            try {
              localStorage.setItem(LAST, JSON.stringify({ storeId, registerId: chosen.id }));
            } catch {
              // Not remembering the register is fine.
            }
            await queryClient.invalidateQueries({ queryKey: ["sessions", "current"] });
          }}
          onBusy={() => registers.refetch()}
        />
      )}
    </div>
  );
}

function OpenDialog({ register, onClose, onOpened, onBusy }: { register: RegisterDto; onClose: () => void; onOpened: () => Promise<void>; onBusy: () => void }) {
  const [cash, setCash] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!/^\d{1,16}(\.\d{1,2})?$/.test(cash.trim())) return setError("Enter the cash in the drawer, e.g. 50000");
            setPending(true);
            try {
              await api(`/registers/${register.id}/sessions/open`, { method: "POST", body: { openingCash: cash.trim() } });
              await onOpened();
            } catch (err) {
              setError(errorMessage(err));
              onBusy();
            } finally {
              setPending(false);
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>Open {register.name}</DialogTitle>
            <DialogDescription>Count the cash in the drawer before you start.</DialogDescription>
          </DialogHeader>
          <Field label="Opening cash (Ks)" htmlFor="opening" error={error}>
            <Input id="opening" inputMode="decimal" autoFocus value={cash} onChange={(e) => setCash(e.target.value)} className="h-12 text-lg" />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !cash.trim()}>
              {pending && <Loader2 className="animate-spin" />}
              Open register
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
