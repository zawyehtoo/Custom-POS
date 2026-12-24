"use client";

import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { PAYMENT_METHOD_LABELS, type SaleDto } from "@zawyehtoo/shared";
import { ErrorState, LoadingRows, PageHeader, Paged } from "@/components/common";
import { PrintArea, printNow } from "@/components/print-area";
import { Receipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, formatKs } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { formatQty, itemName } from "../../inventory/stock";

/** One sale as it was rung up: names and prices are the sale's own snapshot. */
export default function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { can } = useAuth();
  const sale = useQuery({ queryKey: ["sales", id], queryFn: () => api<SaleDto>(`/sales/${id}`) });

  const back = (
    <Button variant="ghost" size="sm" className="mb-2 -ml-2" asChild>
      <Link href="/sales">
        <ArrowLeft /> Sales
      </Link>
    </Button>
  );
  if (sale.isPending) return <LoadingRows rows={6} />;
  if (sale.isError)
    return (
      <>
        {back}
        <ErrorState error={sale.error} onRetry={() => sale.refetch()} />
      </>
    );
  const s = sale.data;
  const details: [string, React.ReactNode][] = [
    ["Store", `${s.store.code} · ${s.store.name}`],
    ["Register", s.registerName],
    ["Cashier", s.cashier.name],
    [
      "Customer",
      !s.customer ? (
        "Walk-in"
      ) : can("customer.view") ? (
        <Link className="underline" href={`/customers/${s.customer.id}`}>
          {s.customer.name}
        </Link>
      ) : (
        s.customer.name
      ),
    ],
    ["Note", s.note || "—"],
  ];
  return (
    <>
      {back}
      <PageHeader
        title={`Sale ${s.number}`}
        description={formatDateTime(s.createdAt, s.store.timezone)}
        actions={
          <Button variant="outline" onClick={printNow}>
            <Printer /> Reprint receipt
          </Button>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <Card>
          <CardContent>
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="grid gap-4">
            <Paged rows={s.items}>
              {(rows) => (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Unit price</TableHead>
                      <TableHead className="hidden text-right md:table-cell">Discount</TableHead>
                      <TableHead className="text-right">Line total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((i) => (
                      <TableRow key={i.id}>
                        <TableCell>
                          {itemName(i)}
                          <span className="text-muted-foreground block font-mono text-xs">{i.sku}</span>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatQty(i.quantity)}</TableCell>
                        <TableCell className="hidden text-right tabular-nums sm:table-cell">{formatKs(i.unitPrice)}</TableCell>
                        <TableCell className="hidden text-right tabular-nums md:table-cell">
                          {Number(i.lineDiscount) > 0 ? `−${formatKs(i.lineDiscount)}` : "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatKs(i.lineTotal)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Paged>
            <dl className="ml-auto grid w-full max-w-xs gap-1 text-sm">
              <TotalLine label="Subtotal" value={formatKs(s.subtotal)} />
              {Number(s.discountTotal) > 0 && (
                <TotalLine
                  label={s.cartDiscount ? `Discount (incl. cart ${s.cartDiscount.type === "PERCENT" ? `${s.cartDiscount.value}%` : formatKs(s.cartDiscount.value)})` : "Discount"}
                  value={`−${formatKs(s.discountTotal)}`}
                />
              )}
              {Number(s.roundingAdjustment) !== 0 && <TotalLine label="Rounding" value={formatKs(s.roundingAdjustment)} />}
              <TotalLine label="Total" value={formatKs(s.total)} total />
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Payments</CardTitle>
          </CardHeader>
          <CardContent>
            <Paged rows={s.payments}>
              {(rows) => (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Method</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Tendered</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Change</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((p, i) => (
                      <TableRow key={i}>
                        <TableCell>{PAYMENT_METHOD_LABELS[p.method]}</TableCell>
                        <TableCell className="font-mono text-xs">{p.reference ?? "—"}</TableCell>
                        <TableCell className="hidden text-right tabular-nums sm:table-cell">{p.tendered ? formatKs(p.tendered) : "—"}</TableCell>
                        <TableCell className="hidden text-right tabular-nums sm:table-cell">{p.change ? formatKs(p.change) : "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatKs(p.amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Paged>
          </CardContent>
        </Card>
      </div>
      <PrintArea>
        <Receipt sale={s} reprint />
      </PrintArea>
    </>
  );
}

function TotalLine({ label, value, total }: { label: string; value: string; total?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4", total && "mt-1 border-t pt-1 text-base font-semibold")}>
      <dt className={cn(!total && "text-muted-foreground")}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
