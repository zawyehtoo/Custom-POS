"use client";

import Link from "next/link";
import { use, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import {
  ADJUSTMENT_REASON_LABELS,
  STOCK_MOVEMENT_LABELS,
  STOCK_MOVEMENT_TYPES,
  type Paginated,
  type StockMovementDto,
  type StockMovementType,
} from "@zawyehtoo/shared";
import { EmptyState, ErrorState, LoadingRows, PageHeader, Pagination } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatDateTime, formatKs } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { formatQty, itemName, StoreSelect, useStoresWith } from "../stock";

const ALL = "all";
/** A local calendar day as an ISO instant: the start of `day`, or the start of the next day. */
const dayStart = (day: string, next = false) => {
  const d = new Date(`${day}T00:00:00`);
  if (next) d.setDate(d.getDate() + 1);
  return d.toISOString();
};

export default function MovementsPage({ searchParams }: { searchParams: Promise<{ storeId?: string; variantId?: string }> }) {
  const params = use(searchParams);
  const stores = useStoresWith("inventory.view");
  const [storeId, setStoreId] = useState(stores.some((s) => s.id === params.storeId) ? params.storeId! : "");
  const [variantId, setVariantId] = useState(params.variantId ?? "");
  const [type, setType] = useState<string>(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const reset = <T,>(set: (v: T) => void) => (v: T) => (set(v), setPage(1));

  const query = {
    storeId: storeId || undefined,
    variantId: variantId || undefined,
    type: type === ALL ? undefined : type,
    // "To" includes the whole day, so the API gets the start of the next one.
    from: from ? dayStart(from) : undefined,
    to: to ? dayStart(to, true) : undefined,
    page,
    pageSize: 50,
  };
  const movements = useQuery({
    queryKey: ["stock-movements", query],
    queryFn: () => api<Paginated<StockMovementDto>>("/inventory/movements", { query }),
    placeholderData: keepPreviousData,
  });
  const rows = movements.data?.data ?? [];
  const showCost = rows.some((m) => m.unitCost !== null);

  return (
    <>
      <PageHeader title="Stock movements" description="Every change to stock, newest first. Movements are never edited or deleted." />
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <StoreSelect stores={stores} value={storeId} onChange={reset(setStoreId)} allLabel="All my stores" />
            <Select value={type} onValueChange={reset(setType)}>
              <SelectTrigger aria-label="Type" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All types</SelectItem>
                {STOCK_MOVEMENT_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {STOCK_MOVEMENT_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-sm">
              From
              <Input type="date" aria-label="From date" className="w-40" value={from} onChange={(e) => reset(setFrom)(e.target.value)} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              To
              <Input type="date" aria-label="To date" className="w-40" value={to} onChange={(e) => reset(setTo)(e.target.value)} />
            </label>
            {variantId && (
              <Badge variant="secondary" className="gap-1 py-1 pr-1">
                {rows[0] ? itemName(rows[0].variant) : "One item"}
                <Button variant="ghost" size="icon" className="size-5" aria-label="Show all items" onClick={() => reset(setVariantId)("")}>
                  <X />
                </Button>
              </Badge>
            )}
          </div>

          {movements.isPending ? (
            <LoadingRows rows={6} />
          ) : movements.isError ? (
            <ErrorState error={movements.error} onRetry={() => movements.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState title="No stock movements" />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Type</TableHead>
                    {!storeId && <TableHead className="hidden md:table-cell">Store</TableHead>}
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Change</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    {showCost && <TableHead className="hidden text-right xl:table-cell">Unit cost</TableHead>}
                    <TableHead className="hidden lg:table-cell">Details</TableHead>
                    <TableHead className="hidden md:table-cell">By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-xs whitespace-nowrap tabular-nums">{formatDateTime(m.createdAt)}</TableCell>
                      <TableCell className="whitespace-nowrap">{STOCK_MOVEMENT_LABELS[m.type as StockMovementType]}</TableCell>
                      {!storeId && <TableCell className="hidden md:table-cell">{m.store.code}</TableCell>}
                      <TableCell>
                        {itemName(m.variant)}
                        <span className="text-muted-foreground block font-mono text-xs">{m.variant.sku}</span>
                      </TableCell>
                      <TableCell
                        className={cn("text-right font-medium tabular-nums", Number(m.quantity) < 0 ? "text-destructive" : "text-green-700 dark:text-green-400")}
                      >
                        {Number(m.quantity) > 0 && "+"}
                        {formatQty(m.quantity)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatQty(m.balanceAfter)}</TableCell>
                      {showCost && <TableCell className="hidden text-right tabular-nums xl:table-cell">{m.unitCost ? formatKs(m.unitCost) : "—"}</TableCell>}
                      <TableCell className="hidden max-w-64 text-sm lg:table-cell">
                        {m.reference?.type === "RECEIPT" && (
                          <Link className="underline" href={`/inventory/receipts/${m.reference.id}`}>
                            Receipt
                          </Link>
                        )}
                        {m.reference?.type === "SALE" && <span>Sale {m.reference.number}</span>}
                        {m.reason && ADJUSTMENT_REASON_LABELS[m.reason]}
                        {m.note && <span className="text-muted-foreground block truncate text-xs">{m.note}</span>}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{m.actor.name}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination page={page} pageSize={movements.data.pageSize} total={movements.data.total} onPage={setPage} />
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
