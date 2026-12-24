"use client";

import Link from "next/link";
import { use, useDeferredValue, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, PackagePlus, Search, SlidersHorizontal } from "lucide-react";
import type { InventoryItemDto, Paginated } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { DEFAULT_PAGE_SIZE, EmptyState, ErrorState, LoadingRows, PageHeader, Pagination } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatKs } from "@/lib/forms";
import { formatQty, itemName, StockBadge, StoreSelect, useStoresWith } from "./stock";

export default function InventoryPage({ searchParams }: { searchParams: Promise<{ storeId?: string; lowStock?: string }> }) {
  const { canIn } = useAuth();
  const stores = useStoresWith("inventory.view");
  const params = use(searchParams);
  const initial = params.storeId;
  const [storeId, setStoreId] = useState(stores.some((s) => s.id === initial) ? initial! : (stores[0]?.id ?? ""));
  const [search, setSearch] = useState("");
  const [lowStock, setLowStock] = useState(params.lowStock === "true");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const term = useDeferredValue(search.trim());

  const query = { storeId, search: term, lowStock: lowStock || undefined, page, pageSize };
  const items = useQuery({
    queryKey: ["inventory", query],
    queryFn: () => api<Paginated<InventoryItemDto>>("/inventory", { query }),
    placeholderData: keepPreviousData,
    enabled: !!storeId,
  });
  const showValue = items.data?.data.some((i) => i.value !== null) ?? false;
  const canAdjust = canIn("inventory.adjust", storeId);
  const withStore = (path: string) => `${path}?storeId=${storeId}`;

  if (stores.length === 0) return <EmptyState title="No stores to show">You don’t have inventory access in any active store.</EmptyState>;

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Stock per store. Every change is recorded as a stock movement."
        actions={
          <>
            {canAdjust && (
              <>
                <Button variant="outline" asChild>
                  <Link href={withStore("/inventory/opening")}>
                    <ClipboardList /> Opening stock
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href={withStore("/inventory/adjust")}>
                    <SlidersHorizontal /> Adjust
                  </Link>
                </Button>
              </>
            )}
            {canIn("inventory.receive", storeId) && (
              <Button asChild>
                <Link href={withStore("/inventory/receive")}>
                  <PackagePlus /> Receive
                </Link>
              </Button>
            )}
          </>
        }
      />
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <StoreSelect stores={stores} value={storeId} onChange={(id) => (setStoreId(id), setPage(1))} />
            <div className="relative min-w-56 flex-1">
              <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
              <Input
                aria-label="Search stock"
                placeholder="Search name, SKU or barcode"
                className="pl-8"
                value={search}
                onChange={(e) => (setSearch(e.target.value), setPage(1))}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Switch aria-label="Low stock only" checked={lowStock} onCheckedChange={(v) => (setLowStock(v), setPage(1))} />
              Low stock only
            </label>
          </div>

          {items.isPending ? (
            <LoadingRows rows={6} />
          ) : items.isError ? (
            <ErrorState error={items.error} onRetry={() => items.refetch()} />
          ) : items.data.data.length === 0 ? (
            <EmptyState title={lowStock ? "Nothing is low on stock" : term ? "No matching items" : "No stock-tracked products yet"} />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="hidden md:table-cell">SKU</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead className="w-28">Low at</TableHead>
                    <TableHead>Status</TableHead>
                    {showValue && <TableHead className="hidden text-right lg:table-cell">Value at cost</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.data.data.map((i) => (
                    <TableRow key={i.variantId}>
                      <TableCell className="hidden font-mono text-xs md:table-cell">{i.sku}</TableCell>
                      <TableCell>
                        <Link className="hover:underline" href={`/products/${i.productId}`}>
                          {itemName(i)}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Link
                          className="hover:underline"
                          title="Stock movements"
                          href={`/inventory/movements?storeId=${storeId}&variantId=${i.variantId}`}
                        >
                          {formatQty(i.quantity)} <span className="text-muted-foreground">{i.unit}</span>
                        </Link>
                      </TableCell>
                      <TableCell>
                        {canAdjust ? (
                          <ThresholdInput key={`${storeId}-${i.variantId}-${i.lowStockThreshold}`} storeId={storeId} item={i} />
                        ) : (
                          <span className="tabular-nums">{i.lowStockThreshold ? formatQty(i.lowStockThreshold) : "—"}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StockBadge status={i.status} />
                      </TableCell>
                      {showValue && <TableCell className="hidden text-right tabular-nums lg:table-cell">{i.value ? formatKs(i.value) : "—"}</TableCell>}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination page={page} pageSize={items.data.pageSize} total={items.data.total} onPage={setPage} onPageSize={(n) => (setPageSize(n), setPage(1))} />
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}

/** Saves on Enter or when leaving the field. Blank clears the threshold. */
function ThresholdInput({ storeId, item }: { storeId: string; item: InventoryItemDto }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(item.lowStockThreshold ?? "");
  const save = async () => {
    const next = value.trim();
    if (next === (item.lowStockThreshold ?? "")) return;
    if (next && !/^\d{1,9}$/.test(next)) {
      toast.error("Enter a whole number, or leave it blank");
      return setValue(item.lowStockThreshold ?? "");
    }
    try {
      await api("/inventory/thresholds", { method: "PUT", body: { storeId, variantId: item.variantId, lowStockThreshold: next || null } });
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      toast.error(errorMessage(e));
      setValue(item.lowStockThreshold ?? "");
    }
  };
  return (
    <Input
      inputMode="numeric"
      aria-label={`Low-stock level for ${itemName(item)}`}
      placeholder="—"
      className="h-8 w-20 tabular-nums"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}
