"use client";

import Link from "next/link";
import { use, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Pencil } from "lucide-react";
import type { CustomerDetailDto, Paginated, SaleDto } from "@zawyehtoo/shared";
import { DEFAULT_PAGE_SIZE, EmptyState, ErrorState, LoadingRows, PageHeader, Pagination } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, formatKs } from "@/lib/forms";
import { SalesTable } from "../../sales/sales-table";
import { CustomerDialog } from "../customer-dialog";

export default function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { can } = useAuth();
  const [editing, setEditing] = useState(false);
  const customer = useQuery({ queryKey: ["customers", id], queryFn: () => api<CustomerDetailDto>(`/customers/${id}`) });

  const back = (
    <Button variant="ghost" size="sm" className="mb-2 -ml-2" asChild>
      <Link href="/customers">
        <ArrowLeft /> Customers
      </Link>
    </Button>
  );
  if (customer.isPending) return <LoadingRows rows={6} />;
  if (customer.isError)
    return (
      <>
        {back}
        <ErrorState error={customer.error} onRetry={() => customer.refetch()} />
      </>
    );
  const c = customer.data;
  const details: [string, string | null][] = [
    ["Phone", c.phone],
    ["Email", c.email],
    ["Address", c.address],
    ["Note", c.note],
  ];
  const stats: [string, string][] = [
    ["Lifetime spend", formatKs(c.lifetimeSpend)],
    ["Sales", c.salesCount.toLocaleString("en-US")],
    ["Last purchase", c.lastPurchaseAt ? formatDateTime(c.lastPurchaseAt) : "—"],
  ];

  return (
    <>
      {back}
      <PageHeader
        title={c.name}
        description={`Customer since ${formatDate(c.createdAt)}`}
        actions={
          can("customer.update") && (
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> Edit
            </Button>
          )
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {stats.map(([label, value]) => (
            <Card key={label}>
              <CardHeader>
                <CardDescription>{label}</CardDescription>
                <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>
        <Card>
          <CardContent>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="whitespace-pre-line">{value || "—"}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        {can("sale.view") ? (
          <PurchaseHistory customerId={c.id} />
        ) : (
          <p className="text-muted-foreground text-sm">Purchase history needs permission to view sales.</p>
        )}
      </div>
      <CustomerDialog open={editing} customer={c} onClose={() => setEditing(false)} />
    </>
  );
}

function PurchaseHistory({ customerId }: { customerId: string }) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const sales = useQuery({
    queryKey: ["customers", customerId, "sales", page, pageSize],
    queryFn: () => api<Paginated<SaleDto>>(`/customers/${customerId}/sales`, { query: { page, pageSize } }),
    placeholderData: keepPreviousData,
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Purchase history</CardTitle>
        <CardAction>
          <Button variant="link" size="sm" asChild>
            <Link href={`/sales?customerId=${customerId}`}>View all in Sales</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {sales.isPending ? (
          <LoadingRows />
        ) : sales.isError ? (
          <ErrorState error={sales.error} onRetry={() => sales.refetch()} />
        ) : sales.data.data.length === 0 ? (
          <EmptyState title="No purchases yet" />
        ) : (
          <>
            <SalesTable sales={sales.data.data} showCustomer={false} />
            <Pagination page={page} pageSize={sales.data.pageSize} total={sales.data.total} onPage={setPage} onPageSize={(n) => (setPageSize(n), setPage(1))} />
          </>
        )}
      </CardContent>
    </Card>
  );
}
