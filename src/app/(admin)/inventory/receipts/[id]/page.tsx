"use client";

import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ReceiptDto } from "@zawyehtoo/shared";
import { ErrorState, LoadingRows, PageHeader, Paged } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatDateTime, formatKs } from "@/lib/forms";
import { formatQty, itemName } from "../../stock";

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const receipt = useQuery({ queryKey: ["receipts", id], queryFn: () => api<ReceiptDto>(`/inventory/receipts/${id}`) });

  if (receipt.isPending) return <LoadingRows rows={6} />;
  if (receipt.isError) return <ErrorState error={receipt.error} onRetry={() => receipt.refetch()} />;
  const r = receipt.data;
  const details: [string, string | null][] = [
    ["Store", `${r.store.code} · ${r.store.name}`],
    ["Received", `${formatDateTime(r.receivedAt)} by ${r.receivedBy.name}`],
    ["Supplier", r.supplierName],
    ["Invoice or delivery number", r.reference],
    ["Note", r.note],
  ];

  return (
    <>
      <PageHeader
        title="Stock receipt"
        description={`${r.itemCount} item${r.itemCount === 1 ? "" : "s"} received into ${r.store.name}`}
        actions={
          <Button variant="outline" asChild>
            <Link href={`/inventory/movements?storeId=${r.store.id}`}>Stock movements</Link>
          </Button>
        }
      />
      <div className="grid max-w-4xl grid-cols-[minmax(0,1fr)] gap-6">
        <Card>
          <CardContent>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{value || "—"}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <Paged rows={r.items!}>
              {(rows) => (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      {r.total !== null && (
                        <>
                          <TableHead className="text-right">Unit cost</TableHead>
                          <TableHead className="text-right">Line total</TableHead>
                        </>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((i) => (
                      <TableRow key={i.variant.id}>
                        <TableCell>
                          {itemName(i.variant)}
                          <span className="text-muted-foreground block font-mono text-xs">{i.variant.sku}</span>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatQty(i.quantity)}</TableCell>
                        {r.total !== null && (
                          <>
                            <TableCell className="text-right tabular-nums">{formatKs(i.unitCost!)}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatKs(i.lineTotal!)}</TableCell>
                          </>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                  {r.total !== null && (
                    <TableFooter>
                      <TableRow>
                        <TableCell colSpan={4} className="text-right">
                          Total <span className="ml-2 font-semibold tabular-nums">{formatKs(r.total)}</span>
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  )}
                </Table>
              )}
            </Paged>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
