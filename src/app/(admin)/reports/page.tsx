"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, use, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download, Loader2 } from "lucide-react";
import {
  SALES_REPORT_GROUPS,
  type InventoryReportDto,
  type SalesReportDto,
  type SalesReportGroup,
  type SessionsReportDto,
} from "@zawyehtoo/shared";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingRows, PageHeader, Paged } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, localDay, monthStart, rangeError } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { ks } from "../../pos/shared";
import { formatQty, StockBadge, StoreSelect, useStoresWith } from "../inventory/stock";

/** Filters live in the URL. from/to are inclusive local days (YYYY-MM-DD); the default is this month. */
type Params = { tab?: string; storeId?: string; from?: string; to?: string; groupBy?: string; lowOnly?: string };

const TABS = [
  { value: "sales", label: "Sales" },
  { value: "inventory", label: "Inventory" },
  { value: "sessions", label: "Sessions" },
] as const;
type Tab = (typeof TABS)[number]["value"];

const GROUP_LABELS: Record<SalesReportGroup, string> = { day: "Day", store: "Store", cashier: "Cashier", product: "Product", paymentMethod: "Payment method" };

const num = "text-right tabular-nums whitespace-nowrap";
const money = (v: string | null | undefined) => (v == null ? "—" : ks(v));

export default function ReportsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = use(searchParams);
  const router = useRouter();
  const { can } = useAuth();
  const stores = useStoresWith("report.view");
  const [exporting, setExporting] = useState(false);

  const tab: Tab = TABS.find((t) => t.value === params.tab)?.value ?? "sales";
  const from = params.from || monthStart();
  const to = params.to || localDay();
  const groupBy = SALES_REPORT_GROUPS.find((g) => g === params.groupBy) ?? "day";
  const lowOnly = params.lowOnly === "true";
  const storeId = params.storeId || undefined;
  const invalid = tab === "inventory" ? null : rangeError(from, to);

  const href = (changes: Params) => {
    const next = Object.entries({ ...params, ...changes }).filter((e): e is [string, string] => !!e[1]);
    return next.length ? `/reports?${new URLSearchParams(next)}` : "/reports";
  };
  const update = (changes: Params) => router.push(href(changes), { scroll: false });

  // What the tab shows, and exactly what Export CSV downloads (same names as the server's).
  const request = {
    sales: { path: "/reports/sales", query: { groupBy, storeId, from, to }, file: `sales-by-${groupBy === "paymentMethod" ? "payment-method" : groupBy}-${from}-to-${to}.csv` },
    inventory: { path: "/reports/inventory", query: { storeId, lowOnly }, file: `inventory-${lowOnly ? "low-stock-" : ""}${localDay()}.csv` },
    sessions: { path: "/reports/sessions", query: { storeId, from, to }, file: `register-sessions-${from}-to-${to}.csv` },
  }[tab];

  const exportCsv = async () => {
    setExporting(true);
    try {
      const csv = await api<string>(request.path, { query: { ...request.query, format: "csv" } });
      // res.text() drops the server's BOM; Excel needs it to read Burmese text as UTF-8.
      const bom = csv.startsWith("\uFEFF") ? "" : "\uFEFF";
      const url = URL.createObjectURL(new Blob([bom + csv], { type: "text/csv;charset=utf-8" }));
      Object.assign(document.createElement("a"), { href: url, download: request.file }).click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Reports"
        description="Sales, stock and register sessions. Days follow each store’s local time."
        actions={
          can("report.export") && (
            <Button variant="outline" onClick={exportCsv} disabled={exporting || !!invalid}>
              {exporting ? <Loader2 className="animate-spin" /> : <Download />} Export CSV
            </Button>
          )
        }
      />
      <nav aria-label="Report" className="bg-muted mb-4 inline-flex rounded-lg p-1">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={href({ tab: t.value === "sales" ? undefined : t.value })}
            scroll={false}
            aria-current={tab === t.value ? "page" : undefined}
            className={cn(
              "text-muted-foreground rounded-md px-3 py-1.5 text-sm font-medium",
              tab === t.value ? "bg-background text-foreground shadow-sm" : "hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <StoreSelect stores={stores} value={params.storeId ?? ""} onChange={(id) => update({ storeId: id })} allLabel="All stores" />
            {tab === "sales" && (
              <Select value={groupBy} onValueChange={(v) => update({ groupBy: v === "day" ? undefined : v })}>
                <SelectTrigger aria-label="Group by" className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SALES_REPORT_GROUPS.map((g) => (
                    <SelectItem key={g} value={g}>
                      By {GROUP_LABELS[g].toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {tab === "inventory" ? (
              <label className="flex items-center gap-2 text-sm">
                <Switch aria-label="Low stock only" checked={lowOnly} onCheckedChange={(v) => update({ lowOnly: v ? "true" : undefined })} />
                Low stock only
              </label>
            ) : (
              <>
                <label className="flex items-center gap-2 text-sm">
                  From
                  <Input type="date" aria-label="From date" className="w-40" value={from} onChange={(e) => update({ from: e.target.value })} />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  To
                  <Input type="date" aria-label="To date" className="w-40" value={to} onChange={(e) => update({ to: e.target.value })} />
                </label>
              </>
            )}
          </div>
          {invalid ? (
            <p role="alert" className="text-destructive text-sm">
              {invalid}
            </p>
          ) : tab === "sales" ? (
            <Report key={tab} request={request} render={(d: SalesReportDto) => <SalesReport data={d} />} empty="No sales in this period" />
          ) : tab === "inventory" ? (
            <Report
              key={tab}
              request={request}
              render={(d: InventoryReportDto) => <InventoryReport data={d} showStore={!storeId} />}
              empty={lowOnly ? "Nothing is low on stock" : "No stock-tracked items"}
            />
          ) : (
            <Report key={tab} request={request} render={(d: SessionsReportDto) => <SessionsReport data={d} showStore={!storeId} />} empty="No register sessions in this period" />
          )}
        </CardContent>
      </Card>
    </>
  );
}

/** Loads one report and handles its loading, error and empty states. */
function Report<T extends { rows: unknown[] }>({
  request,
  render,
  empty,
}: {
  request: { path: string; query: Record<string, string | boolean | undefined> };
  render: (data: T) => React.ReactNode;
  empty: string;
}) {
  const report = useQuery({
    queryKey: ["reports", request.path, request.query],
    queryFn: () => api<T>(request.path, { query: request.query }),
    placeholderData: keepPreviousData,
  });
  if (report.isPending) return <LoadingRows rows={6} />;
  if (report.isError) return <ErrorState error={report.error} onRetry={() => report.refetch()} />;
  if (report.data.rows.length === 0) return <EmptyState title={empty} />;
  // A new report starts on its first page.
  return <Fragment key={JSON.stringify(request)}>{render(report.data)}</Fragment>;
}

function SalesReport({ data }: { data: SalesReportDto }) {
  const byMethod = data.groupBy === "paymentMethod";
  const product = data.groupBy === "product";
  const figures = (r: SalesReportDto["totals"] | SalesReportDto["rows"][number]) => (
    <>
      <TableCell className={cn(num, "hidden sm:table-cell")}>{r.transactions.toLocaleString("en-US")}</TableCell>
      {product && <TableCell className={cn(num, "hidden sm:table-cell")}>{r.quantity == null ? "—" : formatQty(r.quantity)}</TableCell>}
      {byMethod ? (
        <TableCell className={num}>{money(r.collected)}</TableCell>
      ) : (
        <>
          <TableCell className={cn(num, "hidden lg:table-cell")}>{money(r.grossSales)}</TableCell>
          <TableCell className={cn(num, "hidden lg:table-cell")}>{money(r.discounts)}</TableCell>
          <TableCell className={num}>{money(r.netSales)}</TableCell>
        </>
      )}
    </>
  );
  return (
    <div className="grid gap-3">
      <Paged rows={data.rows}>
        {(rows) => (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{GROUP_LABELS[data.groupBy]}</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Transactions</TableHead>
                {product && <TableHead className="hidden text-right sm:table-cell">Quantity</TableHead>}
                {byMethod ? (
                  <TableHead className="text-right">Collected (Ks)</TableHead>
                ) : (
                  <>
                    <TableHead className="hidden text-right lg:table-cell">Gross (Ks)</TableHead>
                    <TableHead className="hidden text-right lg:table-cell">Discounts (Ks)</TableHead>
                    <TableHead className="text-right">Net sales (Ks)</TableHead>
                  </>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.key}>
                  <TableCell className="whitespace-normal">
                    {data.groupBy === "day" ? formatDate(r.key, "UTC") : r.label}
                    {r.detail && <span className="text-muted-foreground block text-xs">{r.detail}</span>}
                  </TableCell>
                  {figures(r)}
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow className="font-semibold">
                <TableCell>Total</TableCell>
                {figures(data.totals)}
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </Paged>
      {byMethod && (
        <p className="text-muted-foreground text-xs">
          Amounts collected include cash rounding (±{ks(Math.abs(Number(data.totals.roundingAdjustment)))} Ks), so they can differ from net sales.
        </p>
      )}
    </div>
  );
}

function InventoryReport({ data, showStore }: { data: InventoryReportDto; showStore: boolean }) {
  const showCost = data.rows.some((r) => r.value !== undefined);
  return (
    <Paged rows={data.rows}>
      {(rows) => (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              {showStore && <TableHead className="hidden lg:table-cell">Store</TableHead>}
              <TableHead className="text-right">On hand</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Threshold</TableHead>
              {showCost && <TableHead className="hidden text-right xl:table-cell">Unit cost (Ks)</TableHead>}
              {showCost && <TableHead className="hidden text-right lg:table-cell">Value (Ks)</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={`${r.storeId}-${r.variantId}`}>
                <TableCell className="whitespace-normal">
                  <span className="mr-2">{r.name}</span>
                  {r.low && <StockBadge status={Number(r.quantity) <= 0 ? "OUT" : "LOW"} />}
                  <span className="text-muted-foreground block text-xs">{r.sku}</span>
                </TableCell>
                {showStore && <TableCell className="hidden lg:table-cell">{r.storeName}</TableCell>}
                <TableCell className={num}>
                  {formatQty(r.quantity)} <span className="text-muted-foreground text-xs">{r.unit}</span>
                </TableCell>
                <TableCell className={cn(num, "hidden sm:table-cell")}>{r.threshold == null ? "—" : formatQty(r.threshold)}</TableCell>
                {showCost && <TableCell className={cn(num, "hidden xl:table-cell")}>{money(r.unitCost)}</TableCell>}
                {showCost && <TableCell className={cn(num, "hidden lg:table-cell")}>{money(r.value)}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow className="font-semibold">
              <TableCell className="whitespace-normal">
                Total · {data.totals.lines.toLocaleString("en-US")} items, {data.totals.lowCount.toLocaleString("en-US")} low
              </TableCell>
              {showStore && <TableCell className="hidden lg:table-cell" />}
              <TableCell className={num}>{formatQty(data.totals.quantity)}</TableCell>
              <TableCell className="hidden sm:table-cell" />
              {showCost && <TableCell className="hidden xl:table-cell" />}
              {showCost && <TableCell className={cn(num, "hidden lg:table-cell")}>{money(data.totals.value)}</TableCell>}
            </TableRow>
          </TableFooter>
        </Table>
      )}
    </Paged>
  );
}

/** Difference as on the session pages: Balanced in green, Short or Over in red. */
function Difference({ value }: { value: string | null }) {
  if (value == null) return <>—</>;
  const diff = Number(value);
  return (
    <span className={diff === 0 ? "text-green-700 dark:text-green-400" : "text-destructive"}>
      {diff > 0 ? "+" : ""}
      {ks(value)}
      <span className="block text-xs font-normal">{diff === 0 ? "Balanced" : diff > 0 ? "Over" : "Short"}</span>
    </span>
  );
}

function SessionsReport({ data, showStore }: { data: SessionsReportDto; showStore: boolean }) {
  return (
    <Paged rows={data.rows}>
      {(rows) => (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Register</TableHead>
              <TableHead className="hidden lg:table-cell">Opened by</TableHead>
              <TableHead className="hidden sm:table-cell">Opened</TableHead>
              <TableHead>Closed</TableHead>
              <TableHead className="hidden text-right xl:table-cell">Expected (Ks)</TableHead>
              <TableHead className="hidden text-right xl:table-cell">Counted (Ks)</TableHead>
              <TableHead className="text-right">Difference (Ks)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="whitespace-normal">
                  {showStore ? `${s.storeName} · ${s.registerName}` : s.registerName}
                  <span className="text-muted-foreground block text-xs lg:hidden">{s.openedBy}</span>
                </TableCell>
                <TableCell className="hidden lg:table-cell">{s.openedBy}</TableCell>
                <TableCell className="hidden text-xs tabular-nums sm:table-cell">{formatDateTime(s.openedAt, s.timezone)}</TableCell>
                <TableCell className="text-xs tabular-nums">
                  {s.closedAt ? (
                    <>
                      {formatDateTime(s.closedAt, s.timezone)}
                      {s.forceClosed && <span className="text-muted-foreground block">force closed</span>}
                    </>
                  ) : (
                    <Badge variant="outline" className="border-green-300 text-green-700 dark:text-green-400">
                      Open
                    </Badge>
                  )}
                </TableCell>
                <TableCell className={cn(num, "hidden xl:table-cell")}>{money(s.expectedCash)}</TableCell>
                <TableCell className={cn(num, "hidden xl:table-cell")}>{money(s.countedCash)}</TableCell>
                <TableCell className={num}>
                  <Difference value={s.difference} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow className="font-semibold">
              <TableCell className="whitespace-normal">
                Total · {data.totals.sessions} closed {data.totals.sessions === 1 ? "session" : "sessions"}
              </TableCell>
              <TableCell className="hidden lg:table-cell" />
              <TableCell className="hidden sm:table-cell" />
              <TableCell />
              <TableCell className={cn(num, "hidden xl:table-cell")}>{ks(data.totals.expectedCash)}</TableCell>
              <TableCell className={cn(num, "hidden xl:table-cell")}>{ks(data.totals.countedCash)}</TableCell>
              <TableCell className={num}>
                <Difference value={data.totals.difference} />
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      )}
    </Paged>
  );
}
