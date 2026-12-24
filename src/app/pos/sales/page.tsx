"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { PAYMENT_METHOD_LABELS, type Paginated, type SaleDto } from "@zawyehtoo/shared";
import { DEFAULT_PAGE_SIZE, EmptyState, ErrorState, LoadingRows, Pagination } from "@/components/common";
import { PrintArea, printNow } from "@/components/print-area";
import { Receipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/forms";
import { ks, TopBar, useCurrentSession } from "../shared";

/** PRD §9.2 recent sales: this session's sales, newest first, with reprint. */
export default function RecentSalesPage() {
  const current = useCurrentSession();
  const session = current.data;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const sales = useQuery({
    queryKey: ["sales", { sessionId: session?.id, page, pageSize }],
    queryFn: () => api<Paginated<SaleDto>>("/sales", { query: { sessionId: session!.id, page, pageSize } }),
    placeholderData: keepPreviousData,
    enabled: !!session,
  });
  const [open, setOpen] = useState<SaleDto | null>(null);

  if (current.isPending) return <LoadingRows rows={6} />;
  if (!session) return <EmptyState title="No register open">Open a register on the POS first.</EmptyState>;

  return (
    <div className="flex min-h-svh flex-col">
      <TopBar session={session} back />
      <div className="mx-auto grid w-full max-w-3xl gap-4 p-4 md:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Recent sales</h1>
        {sales.isPending ? (
          <LoadingRows rows={6} />
        ) : sales.isError ? (
          <ErrorState error={sales.error} onRetry={() => sales.refetch()} />
        ) : sales.data.data.length === 0 ? (
          <EmptyState title="No sales in this session yet" />
        ) : (
          <div>
            <Card>
              <CardContent className="grid gap-1 p-2">
                {sales.data.data.map((s) => (
                  <button key={s.id} type="button" onClick={() => setOpen(s)} className="hover:bg-muted flex items-center justify-between gap-3 rounded-md px-3 py-3 text-left">
                    <span>
                      <span className="block font-medium">{s.number}</span>
                      <span className="text-muted-foreground text-xs">
                        {formatDateTime(s.createdAt, s.store.timezone)} · {s.items.length} item{s.items.length === 1 ? "" : "s"} ·{" "}
                        {s.payments.map((p) => PAYMENT_METHOD_LABELS[p.method]).join(" + ")}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">{ks(s.total)} Ks</span>
                  </button>
                ))}
              </CardContent>
            </Card>
            <Pagination page={page} pageSize={sales.data.pageSize} total={sales.data.total} onPage={setPage} onPageSize={(n) => (setPageSize(n), setPage(1))} />
          </div>
        )}
      </div>
      {open && (
        <>
          <Dialog open onOpenChange={(o) => !o && setOpen(null)}>
            <DialogContent className="max-h-[95svh] overflow-y-auto sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Sale {open.number}</DialogTitle>
              </DialogHeader>
              <div className="flex justify-center rounded-md border bg-white py-2">
                <Receipt sale={open} />
              </div>
              <DialogFooter>
                <Button className="h-12" onClick={printNow}>
                  <Printer /> Reprint
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <PrintArea>
            <Receipt sale={open} reprint />
          </PrintArea>
        </>
      )}
    </div>
  );
}
