"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS, type CustomerDetailDto, type Paginated, type SaleDto, type UserDto } from "@zawyehtoo/shared";
import { DEFAULT_PAGE_SIZE, EmptyState, ErrorState, LoadingRows, PageHeader, Pagination } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dayStart } from "@/lib/forms";
import { StoreSelect, useStoresWith } from "../inventory/stock";
import { SalesTable } from "./sales-table";

const ALL = "all";
/** Filters live in the URL so links, reloads and the back button keep them. from/to are local dates (YYYY-MM-DD). */
type Filters = { q?: string; storeId?: string; from?: string; to?: string; method?: string; cashierId?: string; customerId?: string; page?: string };

/** PRD sales history: every sale the user may see, newest first. Cashiers get only their own (API). */
export default function SalesPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const params = use(searchParams);
  const router = useRouter();
  const { can } = useAuth();
  const stores = useStoresWith("sale.view");
  const page = Math.max(1, Number(params.page) || 1);

  /** Changing a filter goes back to page 1. The search box replaces the history entry instead of adding one. */
  const update = (changes: Filters, replace = false) => {
    const next = Object.entries({ ...params, page: undefined, ...changes }).filter((e): e is [string, string] => !!e[1]);
    const url = next.length ? `/sales?${new URLSearchParams(next)}` : "/sales";
    if (replace) router.replace(url, { scroll: false });
    else router.push(url, { scroll: false });
  };

  // Debounced search. `sent` is the last search we put in the URL, so a back/forward to a different
  // search refills the box while our own updates never overwrite what's being typed.
  const [q, setQ] = useState(params.q ?? "");
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const sent = useRef(params.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if ((params.q ?? "") === sent.current) return;
    sent.current = params.q ?? "";
    setQ(sent.current);
  }, [params.q]);
  useEffect(() => {
    const t = timer;
    return () => clearTimeout(t.current);
  }, []);
  const onSearch = (value: string) => {
    setQ(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      sent.current = value.trim();
      update({ q: value.trim() }, true);
    }, 300);
  };
  const clearFilters = () => {
    clearTimeout(timer.current);
    setQ("");
    sent.current = "";
    router.push("/sales", { scroll: false });
  };

  const query = {
    q: params.q,
    storeId: params.storeId,
    cashierId: params.cashierId,
    customerId: params.customerId,
    method: params.method,
    // "To" includes the whole day, so the API gets the start of the next one.
    from: params.from ? dayStart(params.from) : undefined,
    to: params.to ? dayStart(params.to, true) : undefined,
    page,
    pageSize,
  };
  const sales = useQuery({
    queryKey: ["sales", "list", query],
    queryFn: () => api<Paginated<SaleDto>>("/sales", { query }),
    placeholderData: keepPreviousData,
  });
  const cashiers = useQuery({
    queryKey: ["users", { pageSize: 200 }],
    queryFn: () => api<Paginated<UserDto>>("/users", { query: { pageSize: 200 } }).then((r) => r.data),
    enabled: can("user.view"),
  });
  const customer = useQuery({
    queryKey: ["customers", params.customerId],
    queryFn: () => api<CustomerDetailDto>(`/customers/${params.customerId}`),
    enabled: !!params.customerId && can("customer.view"),
  });

  const rows = sales.data?.data ?? [];
  const filtered = !!(params.q || params.storeId || params.from || params.to || params.method || params.cashierId || params.customerId);
  const customerName = customer.data?.name ?? rows.find((s) => s.customer)?.customer?.name ?? "One customer";

  return (
    <>
      <PageHeader title="Sales" description="Completed sales, newest first. Open one to see its items or reprint the receipt." />
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-56 flex-1">
              <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
              <Input
                aria-label="Search sales"
                placeholder="Sale number or payment reference"
                className="pl-8"
                value={q}
                onChange={(e) => onSearch(e.target.value)}
              />
            </div>
            <StoreSelect stores={stores} value={params.storeId ?? ""} onChange={(id) => update({ storeId: id })} allLabel="All stores" />
            <Select value={params.method ?? ALL} onValueChange={(v) => update({ method: v === ALL ? undefined : v })}>
              <SelectTrigger aria-label="Payment method" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All payment methods</SelectItem>
                {PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {can("user.view") && (
              <Select value={params.cashierId ?? ALL} onValueChange={(v) => update({ cashierId: v === ALL ? undefined : v })}>
                <SelectTrigger aria-label="Cashier" className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All cashiers</SelectItem>
                  {cashiers.data?.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <label className="flex items-center gap-2 text-sm">
              From
              <Input type="date" aria-label="From date" className="w-40" value={params.from ?? ""} onChange={(e) => update({ from: e.target.value })} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              To
              <Input type="date" aria-label="To date" className="w-40" value={params.to ?? ""} onChange={(e) => update({ to: e.target.value })} />
            </label>
            {params.customerId && (
              <Badge variant="secondary" className="gap-1 py-1 pr-1">
                Customer: {customerName}
                <Button variant="ghost" size="icon" className="size-5" aria-label="Show all customers" onClick={() => update({ customerId: undefined })}>
                  <X />
                </Button>
              </Badge>
            )}
          </div>

          {sales.isPending ? (
            <LoadingRows rows={6} />
          ) : sales.isError ? (
            <ErrorState error={sales.error} onRetry={() => sales.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState title={filtered ? "No sales match these filters" : "No sales yet"}>
              {filtered && (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
            </EmptyState>
          ) : (
            <>
              <SalesTable sales={rows} />
              <Pagination page={page} pageSize={sales.data.pageSize} total={sales.data.total} onPage={(p) => update({ page: String(p) })} onPageSize={(n) => (setPageSize(n), update({ page: undefined }))} />
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
