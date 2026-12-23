"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { PAYMENT_METHOD_LABELS, type DashboardDto } from "@zawyehtoo/shared";
import { EmptyState, ErrorState, LoadingRows, Paged } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { localDay, monthStart, rangeError } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { ks } from "../pos/shared";
import { formatQty, StoreSelect, useStoresWith } from "./inventory/stock";

/** Filters kept in the URL of the Home page. from/to are only used with range=custom. */
export type DashboardParams = { storeId?: string; range?: string; from?: string; to?: string };

const PRESETS = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "month", label: "This month" },
  { value: "custom", label: "Custom" },
] as const;
type Preset = (typeof PRESETS)[number]["value"];
const DEFAULT = "7d" satisfies Preset;

/** Calendar days (local time) for a preset. */
const presetRange = (preset: Exclude<Preset, "custom">) => {
  const to = localDay();
  const from = { today: to, "7d": localDay(undefined, -6), "30d": localDay(undefined, -29), month: monthStart() }[preset];
  return { from, to };
};

/** "7 Dec" for a YYYY-MM-DD day. */
const dayLabel = (day: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day));

export function Dashboard({ params }: { params: DashboardParams }) {
  const router = useRouter();
  const { can } = useAuth();
  const stores = useStoresWith("dashboard.view");
  const preset: Preset = PRESETS.find((p) => p.value === params.range)?.value ?? DEFAULT;
  const { from, to } = preset === "custom" ? { from: params.from || presetRange(DEFAULT).from, to: params.to || localDay() } : presetRange(preset);
  const invalid = rangeError(from, to);

  const update = (changes: DashboardParams) => {
    const next = Object.entries({ ...params, ...changes }).filter((e): e is [string, string] => !!e[1]);
    router.push(next.length ? `/?${new URLSearchParams(next)}` : "/", { scroll: false });
  };
  // Custom starts from the range on screen; the presets don't keep dates in the URL.
  const choosePreset = (value: Preset) =>
    value === "custom" ? update({ range: value, from, to }) : update({ range: value === DEFAULT ? undefined : value, from: undefined, to: undefined });

  const query = { storeId: params.storeId, from, to };
  const dashboard = useQuery({
    queryKey: ["dashboard", query],
    queryFn: () => api<DashboardDto>("/dashboard", { query }),
    placeholderData: keepPreviousData,
    enabled: !invalid,
  });
  const d = dashboard.data;
  const lowStockHref = `/inventory?${new URLSearchParams({ lowStock: "true", ...(params.storeId ? { storeId: params.storeId } : {}) })}`;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <StoreSelect stores={stores} value={params.storeId ?? ""} onChange={(id) => update({ storeId: id })} allLabel="All stores" />
        <Select value={preset} onValueChange={(v) => choosePreset(v as Preset)}>
          <SelectTrigger aria-label="Date range" className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRESETS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {preset === "custom" && (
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
      ) : dashboard.isPending ? (
        <LoadingRows rows={6} />
      ) : dashboard.isError ? (
        <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />
      ) : (
        d && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Stat label="Net sales today" value={`${ks(d.today.netSales)} Ks`} />
              <Stat label="Sales today" value={d.today.transactions.toLocaleString("en-US")} />
              <Stat
                label="Low-stock items"
                value={d.lowStock.count.toLocaleString("en-US")}
                href={can("inventory.view") ? lowStockHref : undefined}
                tone={d.lowStock.count > 0 ? "text-amber-700 dark:text-amber-400" : undefined}
              />
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Net sales by day</CardTitle>
                <CardDescription className="tabular-nums">
                  {dayLabel(from)} – {dayLabel(to)} · {ks(d.series.reduce((sum, p) => sum + Number(p.netSales), 0))} Ks
                </CardDescription>
              </CardHeader>
              <CardContent>
                <SalesChart series={d.series} />
              </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Sales by store</CardTitle>
                </CardHeader>
                <CardContent>
                  {d.byStore.length === 0 ? (
                    <EmptyState title="No sales in this period" />
                  ) : (
                    <Paged rows={d.byStore}>
                      {(rows) => (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Store</TableHead>
                              <TableHead className="text-right">Sales</TableHead>
                              <TableHead className="text-right">Net (Ks)</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {rows.map((s) => (
                              <TableRow key={s.storeId}>
                                <TableCell className="whitespace-normal">{s.storeName}</TableCell>
                                <TableCell className="text-right tabular-nums">{s.transactions.toLocaleString("en-US")}</TableCell>
                                <TableCell className="text-right tabular-nums">{ks(s.netSales)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </Paged>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Sales by payment method</CardTitle>
                </CardHeader>
                <CardContent>
                  {d.byPaymentMethod.length === 0 ? (
                    <EmptyState title="No payments in this period" />
                  ) : (
                    <>
                      <Paged rows={d.byPaymentMethod}>
                        {(rows) => (
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Method</TableHead>
                                <TableHead className="text-right">Payments</TableHead>
                                <TableHead className="text-right">Amount (Ks)</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {rows.map((m) => (
                                <TableRow key={m.method}>
                                  <TableCell>{PAYMENT_METHOD_LABELS[m.method]}</TableCell>
                                  <TableCell className="text-right tabular-nums">{m.count.toLocaleString("en-US")}</TableCell>
                                  <TableCell className="text-right tabular-nums">{ks(m.amount)}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}
                      </Paged>
                      <p className="text-muted-foreground mt-3 text-xs">Amounts collected include cash rounding, so they can differ from net sales.</p>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Low stock</CardTitle>
                <CardDescription>
                  {d.lowStock.count > d.lowStock.top.length
                    ? `The ${d.lowStock.top.length} lowest of ${d.lowStock.count} items at or below their threshold.`
                    : "Items at or below their low-stock threshold."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {d.lowStock.top.length === 0 ? (
                  <EmptyState title="Nothing is low on stock" />
                ) : (
                  <Paged rows={d.lowStock.top}>
                    {(rows) => (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Item</TableHead>
                            <TableHead className="hidden xl:table-cell">SKU</TableHead>
                            <TableHead className="hidden lg:table-cell">Store</TableHead>
                            <TableHead className="text-right">On hand</TableHead>
                            <TableHead className="hidden text-right sm:table-cell">Threshold</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {rows.map((i) => (
                            <TableRow key={`${i.storeId}-${i.variantId}`}>
                              <TableCell className="whitespace-normal">
                                {i.name}
                                <span className="text-muted-foreground block text-xs xl:hidden">{i.sku}</span>
                              </TableCell>
                              <TableCell className="hidden xl:table-cell">{i.sku}</TableCell>
                              <TableCell className="hidden lg:table-cell">{i.storeName}</TableCell>
                              <TableCell className={cn("text-right tabular-nums", Number(i.quantity) <= 0 && "text-destructive")}>
                                {formatQty(i.quantity)}
                              </TableCell>
                              <TableCell className="hidden text-right tabular-nums sm:table-cell">{formatQty(i.threshold)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </Paged>
                )}
              </CardContent>
            </Card>
          </>
        )
      )}
    </div>
  );
}

function Stat({ label, value, href, tone }: { label: string; value: string; href?: string; tone?: string }) {
  const card = (
    <Card className={cn("h-full", href && "hover:bg-muted/50 transition-colors")}>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className={cn("text-2xl tabular-nums", tone)}>{value}</CardTitle>
      </CardHeader>
    </Card>
  );
  return href ? (
    <Link href={href} className="focus-visible:ring-ring rounded-xl focus-visible:ring-2 focus-visible:outline-none">
      {card}
    </Link>
  ) : (
    card
  );
}

/** One bar per day, scaled to the best day. Hovering a day shows its date and figures. */
function SalesChart({ series }: { series: DashboardDto["series"] }) {
  if (series.length === 0) return null;
  const values = series.map((p) => Number(p.netSales));
  const max = Math.max(...values);
  const best = series[values.indexOf(max)];
  const thin = series.length > 60;
  // About seven date labels whatever the range, so they never collide at 768px.
  const step = Math.ceil(series.length / 7);
  const summary = `Daily net sales, ${dayLabel(series[0].date)} to ${dayLabel(series[series.length - 1].date)}. ${
    max > 0 ? `Best day ${dayLabel(best.date)} with ${ks(max)} Ks.` : "No sales."
  }`;
  return (
    <div role="img" aria-label={summary}>
      <p className="text-muted-foreground mb-1 text-xs tabular-nums">{max > 0 ? `${ks(max)} Ks` : "No sales in this period"}</p>
      <div className="flex h-48 items-end border-b">
        {series.map((p, i) => (
          <div
            key={p.date}
            title={`${dayLabel(p.date)}: ${ks(p.netSales)} Ks · ${p.transactions} ${p.transactions === 1 ? "sale" : "sales"}`}
            className={cn("hover:bg-muted flex h-full min-w-0 flex-1 items-end justify-center", !thin && "px-px")}
          >
            <div className={cn("bg-primary w-full max-w-12", !thin && "rounded-t-sm")} style={{ height: max > 0 ? `${(values[i] / max) * 100}%` : 0 }} />
          </div>
        ))}
      </div>
      <div className="text-muted-foreground mt-1 flex overflow-hidden text-xs">
        {series.map((p, i) => (
          <div key={p.date} className={cn("flex min-w-0 flex-1 whitespace-nowrap", step === 1 && "justify-center")}>
            {i % step === 0 && <span>{dayLabel(p.date)}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
