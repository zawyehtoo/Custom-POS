"use client";

import { useDeferredValue, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ScanBarcode } from "lucide-react";
import type { PermissionKey, StockStatus, VariantSearchItem } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

/** Active stores where the user holds the permission; the first is the default. */
export function useStoresWith(permission: PermissionKey) {
  const { me, canIn } = useAuth();
  return (me?.stores ?? []).filter((s) => canIn(permission, s.id));
}

export function StoreSelect({
  stores,
  value,
  onChange,
  allLabel,
}: {
  stores: { id: string; code: string; name: string }[];
  value: string;
  onChange: (id: string) => void;
  /** Adds an "all stores" option with the value "". */
  allLabel?: string;
}) {
  return (
    <Select value={value || "all"} onValueChange={(v) => onChange(v === "all" ? "" : v)}>
      <SelectTrigger aria-label="Store" className="w-full sm:w-56">
        <SelectValue placeholder="Choose a store" />
      </SelectTrigger>
      <SelectContent>
        {allLabel && <SelectItem value="all">{allLabel}</SelectItem>}
        {stores.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            {s.code} · {s.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export const itemName = (i: { productName: string; variantName: string | null }) =>
  i.variantName ? `${i.productName} · ${i.variantName}` : i.productName;

/**
 * Find an item by typing (name, SKU) or scanning: a scanner types the code and presses Enter,
 * which looks up the exact barcode or SKU. Only stock-tracked items can be picked.
 */
export function VariantPicker({ storeId, onPick }: { storeId: string; onPick: (item: VariantSearchItem) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const term = useDeferredValue(q.trim());
  const results = useQuery({
    queryKey: ["variant-search", storeId, term],
    queryFn: () => api<{ data: VariantSearchItem[] }>("/variants/search", { query: { q: term, storeId, limit: 8 } }).then((r) => r.data),
    enabled: !!term && !!storeId,
  });

  const pick = (item: VariantSearchItem) => {
    if (!item.trackInventory) return toast.error(`${itemName(item)} doesn’t track stock`);
    onPick(item);
    setQ("");
    setOpen(false);
  };
  const lookup = async () => {
    const code = q.trim();
    if (!code) return;
    try {
      pick(await api<VariantSearchItem>("/variants/lookup", { query: { code, storeId } }));
    } catch (e) {
      const only = results.data?.length === 1 ? results.data[0] : null;
      if (only) pick(only);
      else toast.error(e instanceof ApiError && e.code === "NOT_FOUND" ? `No item with barcode or SKU “${code}”` : errorMessage(e));
    }
  };

  return (
    <div className="relative">
      <ScanBarcode className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
      <Input
        aria-label="Add item"
        placeholder="Scan a barcode, or type a name or SKU"
        className="pl-8"
        value={q}
        disabled={!storeId}
        onChange={(e) => (setQ(e.target.value), setOpen(true))}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void lookup();
          }
          if (e.key === "Escape") setQ("");
        }}
      />
      {open && term && results.data && (
        <ul className="bg-popover absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border p-1 shadow-md" role="listbox">
          {results.data.length === 0 && <li className="text-muted-foreground px-2 py-1.5 text-sm">No items found</li>}
          {results.data.map((item) => (
            <li key={item.variantId} role="option" aria-selected={false}>
              <button
                type="button"
                disabled={!item.trackInventory}
                // Keep focus in the input so the list doesn't close before the click lands.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(item)}
                className="hover:bg-muted flex w-full items-center justify-between gap-3 rounded-sm px-2 py-1.5 text-left text-sm disabled:opacity-50"
              >
                <span className="min-w-0">
                  <span className="block truncate">{itemName(item)}</span>
                  <span className="text-muted-foreground font-mono text-xs">{item.sku}</span>
                </span>
                <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                  {item.trackInventory ? `${Number(item.quantity ?? 0).toLocaleString("en-US")} ${item.unit}` : "No stock tracking"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function StockBadge({ status }: { status: StockStatus }) {
  const label = { OK: "In stock", LOW: "Low", OUT: "Out" }[status];
  return (
    <Badge
      variant="outline"
      className={cn(
        status === "LOW" && "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
        status === "OUT" && "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
      )}
    >
      {label}
    </Badge>
  );
}

export const formatQty = (q: string | number) => Number(q).toLocaleString("en-US");

/**
 * Per-line errors from a stock request: field errors like "lines.2.quantity", or a stock error
 * naming a variant. Keyed by variant id, then field. Anything else is returned as `message`.
 */
export function lineErrors(e: unknown, variantIds: string[]): { byVariant: Record<string, Record<string, string>>; message?: string } {
  const byVariant: Record<string, Record<string, string>> = {};
  const add = (variantId: string | undefined, field: string, message: string) => {
    if (!variantId) return false;
    (byVariant[variantId] ??= {})[field] = message;
    return true;
  };
  let mapped = false;
  if (e instanceof ApiError) {
    if (Array.isArray(e.details)) {
      for (const d of e.details as { path: string; message: string }[]) {
        const [, index, field] = d.path.match(/^(?:lines|items)\.(\d+)\.(\w+)$/) ?? [];
        if (index) mapped = add(variantIds[Number(index)], field, d.message) || mapped;
      }
    }
    // OPENING_STOCK_EXISTS: { variantId }. INSUFFICIENT_STOCK: [{ variantId, requested, available }].
    const variantId = (e.details as { variantId?: string } | undefined)?.variantId;
    if (variantId) mapped = add(variantId, "variantId", e.message) || mapped;
    if (e.code === "INSUFFICIENT_STOCK" && Array.isArray(e.details)) {
      for (const d of e.details as { variantId: string }[]) mapped = add(d.variantId, "variantId", e.message) || mapped;
    }
  }
  return { byVariant, message: mapped ? undefined : errorMessage(e) };
}
