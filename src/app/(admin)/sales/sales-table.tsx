"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PAYMENT_METHOD_LABELS, type SaleDto } from "@zawyehtoo/shared";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, formatKs } from "@/lib/forms";

/** "Cash + KBZPay": each method once, in the order paid. */
export const paymentLabel = (sale: SaleDto) => [...new Set(sale.payments.map((p) => PAYMENT_METHOD_LABELS[p.method]))].join(" + ");

/** Sales, newest first; a row opens the sale. The customer column is left out on a customer's own page. */
export function SalesTable({ sales, showCustomer = true }: { sales: SaleDto[]; showCustomer?: boolean }) {
  const router = useRouter();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Sale no.</TableHead>
          <TableHead>Date &amp; time</TableHead>
          <TableHead className="hidden lg:table-cell">Store</TableHead>
          <TableHead className="hidden xl:table-cell">Cashier</TableHead>
          {showCustomer && <TableHead className="hidden sm:table-cell">Customer</TableHead>}
          <TableHead className="hidden text-right xl:table-cell">Items</TableHead>
          <TableHead className="hidden lg:table-cell">Payment</TableHead>
          <TableHead className="text-right">Total</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sales.map((s) => (
          <TableRow key={s.id} className="cursor-pointer" onClick={() => router.push(`/sales/${s.id}`)}>
            <TableCell>
              <Link className="font-medium hover:underline" href={`/sales/${s.id}`} onClick={(e) => e.stopPropagation()}>
                {s.number}
              </Link>
            </TableCell>
            <TableCell className="text-xs whitespace-nowrap tabular-nums">{formatDateTime(s.createdAt, s.store.timezone)}</TableCell>
            <TableCell className="hidden lg:table-cell">{s.store.code}</TableCell>
            <TableCell className="hidden xl:table-cell">{s.cashier.name}</TableCell>
            {showCustomer && (
              <TableCell className="hidden sm:table-cell">{s.customer?.name ?? <span className="text-muted-foreground">Walk-in</span>}</TableCell>
            )}
            <TableCell className="hidden text-right tabular-nums xl:table-cell">{s.items.length}</TableCell>
            <TableCell className="hidden lg:table-cell">{paymentLabel(s)}</TableCell>
            <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">{formatKs(s.total)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
