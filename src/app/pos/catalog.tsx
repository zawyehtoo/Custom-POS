"use client";

import { useDeferredValue, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Camera, Loader2, ScanBarcode, X } from "lucide-react";
import type { VariantSearchItem, VariantSearchResult } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useNames } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { CameraScanner } from "./camera-scanner";
import { ks } from "./shared";

const PAGE = 36;
const ALL = "";

export const itemName = (i: { productName: string; variantName: string | null }) => (i.variantName ? `${i.productName} · ${i.variantName}` : i.productName);

/**
 * The left side of the POS: a search box that also takes scans (a scanner types the code and presses
 * Enter), a category bar, and the product grid. With no search, the grid shows the chosen category,
 * so the cashier can tap items without typing.
 */
export function ProductBrowser({
  inputRef,
  storeId,
  allowNegative,
  inCart,
  onAdd,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  storeId: string;
  allowNegative: boolean;
  /** variantId → quantity already in the cart, for the badge on each card. */
  inCart: Map<string, number>;
  /** Returns false when the cart is locked (it explains why). */
  onAdd: (item: VariantSearchItem) => boolean;
}) {
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState(ALL);
  const [camera, setCamera] = useState(false);
  const term = useDeferredValue(q.trim());
  const categories = (useNames("categories").data ?? []).filter((c) => c.status === "ACTIVE" && c.productCount > 0);

  // Typing searches every item; the category applies again when the search is cleared.
  const browsing = term ? ALL : categoryId;
  const items = useInfiniteQuery({
    queryKey: ["variant-search", storeId, browsing, term],
    queryFn: ({ pageParam }) =>
      api<VariantSearchResult>("/variants/search", { query: { q: term, categoryId: browsing || undefined, storeId, limit: PAGE, page: pageParam } }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.hasMore ? pages.length + 1 : undefined),
  });
  const rows = items.data?.pages.flatMap((p) => p.data) ?? [];

  const soldOut = (i: VariantSearchItem) => i.trackInventory && Number(i.quantity ?? 0) <= 0 && !allowNegative;
  const add = (item: VariantSearchItem) => {
    if (soldOut(item)) return toast.error(`${itemName(item)} is out of stock`);
    onAdd(item);
    if (q) setQ("");
    inputRef.current?.focus();
  };
  /** A scan (scanner Enter or camera). Typed text that isn't a code falls back to the only search result. */
  const lookup = async (code: string, fromCamera = false) => {
    if (!code) return;
    try {
      const item = await api<VariantSearchItem>("/variants/lookup", { query: { code, storeId } });
      if (!fromCamera) return add(item);
      if (soldOut(item)) return toast.error(`${itemName(item)} is out of stock`);
      if (onAdd(item)) toast.success(`Added ${itemName(item)}`);
    } catch (e) {
      if (!fromCamera && rows.length === 1) add(rows[0]);
      else toast.error(e instanceof ApiError && e.code === "NOT_FOUND" ? `No item with barcode or SKU “${code}”` : errorMessage(e));
    }
  };

  return (
    <section className="flex min-h-0 flex-col gap-3 p-3 md:p-4">
      <div className="relative">
        <ScanBarcode className="text-muted-foreground pointer-events-none absolute top-3.5 left-3 size-5" />
        <Input
          ref={inputRef}
          autoFocus
          aria-label="Scan or search products"
          placeholder="Scan a barcode, or search by name or SKU"
          className="bg-background h-12 rounded-xl pr-28 pl-10 text-base shadow-sm"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void lookup(q.trim());
            }
            if (e.key === "Escape") setQ("");
          }}
        />
        <span className="absolute top-2 right-2 flex items-center gap-1">
          {q && (
            <Button variant="ghost" size="icon" className="size-8" aria-label="Clear search" onClick={() => (setQ(""), inputRef.current?.focus())}>
              <X />
            </Button>
          )}
          <Button variant="ghost" size="icon" className="size-8" aria-label="Scan with camera" title="Scan with camera" onClick={() => setCamera(true)}>
            <Camera />
          </Button>
          <kbd className="text-muted-foreground bg-muted hidden rounded px-1.5 py-0.5 text-[10px] md:inline">F2</kbd>
        </span>
      </div>
      {camera && (
        <CameraScanner
          onCode={(code) => void lookup(code, true)}
          onClose={() => {
            setCamera(false);
            inputRef.current?.focus();
          }}
        />
      )}

      <nav aria-label="Categories" className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 md:-mx-4 md:px-4">
        {[{ id: ALL, name: "All items" }, ...categories].map((c) => (
          <button
            key={c.id || "all"}
            type="button"
            aria-pressed={!term && categoryId === c.id}
            onClick={() => {
              setCategoryId(c.id);
              setQ("");
            }}
            className={cn(
              "h-10 shrink-0 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
              !term && categoryId === c.id ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted",
            )}
          >
            {c.name}
          </button>
        ))}
      </nav>

      {term && <p className="text-muted-foreground -mt-1 text-xs">Results for “{term}” in all items</p>}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {items.isPending ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2.5">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="bg-background h-24 animate-pulse rounded-xl border" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="text-muted-foreground p-10 text-center text-sm">
            {term ? "No products match. Check the spelling, or scan the barcode." : "No products here yet."}
          </p>
        ) : (
          <>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2.5">
              {rows.map((i) => (
                <li key={i.variantId}>
                  <ProductCard item={i} count={inCart.get(i.variantId)} soldOut={soldOut(i)} onAdd={() => add(i)} />
                </li>
              ))}
            </ul>
            {items.hasNextPage && (
              <div className="flex justify-center py-4">
                <Button variant="outline" onClick={() => items.fetchNextPage()} disabled={items.isFetchingNextPage}>
                  {items.isFetchingNextPage && <Loader2 className="animate-spin" />}
                  Show more
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function ProductCard({ item, count, soldOut, onAdd }: { item: VariantSearchItem; count?: number; soldOut: boolean; onAdd: () => void }) {
  const qty = Number(item.quantity ?? 0);
  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={soldOut}
      aria-label={`Add ${itemName(item)}, ${ks(item.price)} Ks${count ? `, ${count} in cart` : ""}`}
      className={cn(
        "bg-background flex h-full w-full flex-col overflow-hidden rounded-xl border text-left shadow-sm transition",
        "hover:border-primary hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:shadow-sm",
        count && "border-primary ring-primary/30 ring-2",
      )}
    >
      {item.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- images come from S3/MinIO; no image optimizer
        <img src={item.imageUrl} alt="" loading="lazy" className="bg-muted h-20 w-full object-cover" />
      )}
      <span className="flex flex-1 flex-col gap-1 p-3">
        {/* Two lines tall together, so prices line up across a row whether or not there's a variant. */}
        <span className="min-h-10">
          <span className="line-clamp-2 text-sm leading-5 font-medium">{item.productName}</span>
          {item.variantName && <span className="text-muted-foreground line-clamp-1 text-xs">{item.variantName}</span>}
        </span>
        <span className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 pt-1">
          <span className="text-base font-semibold tabular-nums">{ks(item.price)}</span>
          {count ? (
            <span className="bg-primary text-primary-foreground ml-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums">
              {count}
            </span>
          ) : null}
          {item.trackInventory && (
            <span className={cn("text-xs tabular-nums", qty <= 0 ? "text-destructive font-medium" : "text-muted-foreground")}>
              {qty <= 0 ? "Out of stock" : `${ks(qty)} ${item.unit}`}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
