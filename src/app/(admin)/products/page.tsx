"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Package, Plus, Printer, Search, Upload } from "lucide-react";
import type { Paginated, ProductDto } from "@zawyehtoo/shared";
import { DEFAULT_PAGE_SIZE, EmptyState, ErrorState, LoadingRows, PageHeader, Pagination, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatKs } from "@/lib/forms";
import { useNames } from "@/lib/queries";

const ALL = "all";

/** "1,200 Ks", or "1,200 – 1,800 Ks" across active variants. */
function priceLabel(p: ProductDto) {
  const prices = (p.variants.some((v) => v.status === "ACTIVE") ? p.variants.filter((v) => v.status === "ACTIVE") : p.variants)
    .map((v) => Number(v.price));
  const [min, max] = [Math.min(...prices), Math.max(...prices)];
  return min === max ? formatKs(String(min)) : `${min.toLocaleString("en-US")} – ${formatKs(String(max))}`;
}

export default function ProductsPage() {
  const router = useRouter();
  const { can } = useAuth();
  const categories = useNames("categories");
  const brands = useNames("brands");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState(ALL);
  const [brandId, setBrandId] = useState(ALL);
  const [status, setStatus] = useState("ACTIVE");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const deferredSearch = useDeferredValue(search);

  const query = {
    page,
    pageSize,
    search: deferredSearch.trim(),
    categoryId: categoryId === ALL ? undefined : categoryId,
    brandId: brandId === ALL ? undefined : brandId,
    status: status === ALL ? undefined : status,
  };
  const products = useQuery({
    queryKey: ["products", query],
    queryFn: () => api<Paginated<ProductDto>>("/products", { query }),
    placeholderData: keepPreviousData,
  });
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };
  const toggle = (id: string, on: boolean) =>
    setSelected((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const rows = products.data?.data ?? [];
  const allOnPage = rows.length > 0 && rows.every((p) => selected.has(p.id));

  return (
    <>
      <PageHeader
        title="Products"
        description="One price for every store. Stock is kept per store."
        actions={
          <>
            {selected.size > 0 && (
              <Button variant="outline" asChild>
                <Link href={`/products/labels?ids=${[...selected].join(",")}`}>
                  <Printer /> Print labels ({selected.size})
                </Link>
              </Button>
            )}
            {can("product.import") && (
              <Button variant="outline" asChild>
                <Link href="/products/import">
                  <Upload /> Import
                </Link>
              </Button>
            )}
            {can("product.create") && (
              <Button asChild>
                <Link href="/products/new">
                  <Plus /> New product
                </Link>
              </Button>
            )}
          </>
        }
      />
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-56 flex-1">
              <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
              <Input
                aria-label="Search products"
                placeholder="Search name, SKU or barcode"
                className="pl-8"
                value={search}
                onChange={(e) => filter(setSearch)(e.target.value)}
              />
            </div>
            <Select value={categoryId} onValueChange={filter(setCategoryId)}>
              <SelectTrigger className="w-40" aria-label="Category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All categories</SelectItem>
                {categories.data?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={brandId} onValueChange={filter(setBrandId)}>
              <SelectTrigger className="w-40" aria-label="Brand">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All brands</SelectItem>
                {brands.data?.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={filter(setStatus)}>
              <SelectTrigger className="w-36" aria-label="Status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="ARCHIVED">Archived</SelectItem>
                <SelectItem value={ALL}>All statuses</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {products.isPending ? (
            <LoadingRows rows={6} />
          ) : products.isError ? (
            <ErrorState error={products.error} onRetry={() => products.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState title={search || categoryId !== ALL || brandId !== ALL || status !== "ACTIVE" ? "No products match these filters" : "No products yet"}>
              {can("product.create") && !search && (
                <p>
                  Add them one by one, or <Link className="underline" href="/products/import">import a CSV file</Link>.
                </p>
              )}
            </EmptyState>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">
                      <input
                        type="checkbox"
                        aria-label="Select all on this page"
                        className="accent-primary size-4 align-middle"
                        checked={allOnPage}
                        onChange={(e) => rows.forEach((p) => toggle(p.id, e.target.checked))}
                      />
                    </TableHead>
                    <TableHead className="w-12" />
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden md:table-cell">SKU</TableHead>
                    <TableHead className="hidden lg:table-cell">Category</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="hidden sm:table-cell">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((p) => (
                    <TableRow key={p.id} className="cursor-pointer" onClick={() => router.push(`/products/${p.id}`)}>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${p.name}`}
                          className="accent-primary size-4 align-middle"
                          checked={selected.has(p.id)}
                          onChange={(e) => toggle(p.id, e.target.checked)}
                        />
                      </TableCell>
                      <TableCell>
                        {p.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- S3 URLs, no image optimizer
                          <img src={p.imageUrl} alt="" className="size-9 rounded border object-cover" />
                        ) : (
                          <div className="bg-muted text-muted-foreground flex size-9 items-center justify-center rounded">
                            <Package className="size-4" />
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">{p.name}</span>
                        {p.variants.length > 1 && <span className="text-muted-foreground block text-xs">{p.variants.length} variants</span>}
                      </TableCell>
                      <TableCell className="text-muted-foreground hidden font-mono text-xs md:table-cell">
                        {p.variants.length === 1 ? p.variants[0].sku : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground hidden lg:table-cell">{p.categoryName ?? "—"}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">{priceLabel(p)}</TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <StatusBadge status={p.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination page={page} pageSize={products.data.pageSize} total={products.data.total} onPage={setPage} onPageSize={(n) => (setPageSize(n), setPage(1))} />
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
