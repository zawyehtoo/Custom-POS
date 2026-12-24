"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import type { CustomerDto, Paginated } from "@zawyehtoo/shared";
import { DEFAULT_PAGE_SIZE, EmptyState, ErrorState, LoadingRows, PageHeader, Pagination } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/forms";
import { CustomerDialog } from "./customer-dialog";

export default function CustomersPage() {
  const router = useRouter();
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [creating, setCreating] = useState(false);
  const deferredSearch = useDeferredValue(search);

  const query = { page, pageSize, search: deferredSearch.trim() };
  const customers = useQuery({
    queryKey: ["customers", "list", query],
    queryFn: () => api<Paginated<CustomerDto>>("/customers", { query }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Customers"
        description="People you sell to, with what they’ve bought."
        actions={
          can("customer.create") && (
            <Button onClick={() => setCreating(true)}>
              <Plus /> New customer
            </Button>
          )
        }
      />
      <Card>
        <CardContent className="grid gap-4">
          <div className="relative">
            <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
            <Input
              aria-label="Search customers"
              placeholder="Search name or phone"
              className="pl-8"
              value={search}
              onChange={(e) => (setSearch(e.target.value), setPage(1))}
            />
          </div>

          {customers.isPending ? (
            <LoadingRows />
          ) : customers.isError ? (
            <ErrorState error={customers.error} onRetry={() => customers.refetch()} />
          ) : customers.data.data.length === 0 ? (
            <EmptyState title={search ? "No customers match this search" : "No customers yet"} />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="hidden md:table-cell">Email</TableHead>
                    <TableHead className="hidden sm:table-cell">Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.data.data.map((c) => (
                    <TableRow key={c.id} className="cursor-pointer" onClick={() => router.push(`/customers/${c.id}`)}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell className="tabular-nums">{c.phone ?? "—"}</TableCell>
                      <TableCell className="text-muted-foreground hidden md:table-cell">{c.email ?? "—"}</TableCell>
                      <TableCell className="hidden text-xs tabular-nums sm:table-cell">{formatDate(c.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination page={page} pageSize={customers.data.pageSize} total={customers.data.total} onPage={setPage} onPageSize={(n) => (setPageSize(n), setPage(1))} />
            </>
          )}
        </CardContent>
      </Card>
      <CustomerDialog open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
