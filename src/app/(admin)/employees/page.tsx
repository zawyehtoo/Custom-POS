"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import type { Paginated, UserDto } from "@zawyehtoo/shared";
import { DEFAULT_PAGE_SIZE, EmptyState, ErrorState, LoadingRows, PageHeader, Pagination, StatusBadge } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useStores } from "@/lib/queries";

const ALL = "all";

export default function EmployeesPage() {
  const router = useRouter();
  const { can } = useAuth();
  const stores = useStores();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(ALL);
  const [storeId, setStoreId] = useState(ALL);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const deferredSearch = useDeferredValue(search);

  const query = {
    page,
    pageSize,
    search: deferredSearch.trim(),
    status: status === ALL ? undefined : status,
    storeId: storeId === ALL ? undefined : storeId,
  };
  const users = useQuery({
    queryKey: ["users", query],
    queryFn: () => api<Paginated<UserDto>>("/users", { query }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Employees"
        description="Staff accounts and what they can do in each store."
        actions={
          can("user.create") && (
            <Button asChild>
              <Link href="/employees/new">
                <Plus /> New employee
              </Link>
            </Button>
          )
        }
      />
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-56 flex-1">
              <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
              <Input
                aria-label="Search employees"
                placeholder="Search name, username, phone or email"
                className="pl-8"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <Select value={status} onValueChange={(v) => (setStatus(v), setPage(1))}>
              <SelectTrigger className="w-36" aria-label="Status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All statuses</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <Select value={storeId} onValueChange={(v) => (setStoreId(v), setPage(1))}>
              <SelectTrigger className="w-48" aria-label="Store">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All stores</SelectItem>
                {stores.data?.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.code} · {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {users.isPending ? (
            <LoadingRows />
          ) : users.isError ? (
            <ErrorState error={users.error} onRetry={() => users.refetch()} />
          ) : users.data.data.length === 0 ? (
            <EmptyState title={search || status !== ALL || storeId !== ALL ? "No employees match these filters" : "No employees yet"} />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden md:table-cell">Login</TableHead>
                    <TableHead>Roles</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.data.data.map((u) => (
                    <TableRow key={u.id} className="cursor-pointer" onClick={() => router.push(`/employees/${u.id}`)}>
                      <TableCell className="font-medium">{u.name}</TableCell>
                      <TableCell className="text-muted-foreground hidden md:table-cell">
                        {u.username ?? u.phone ?? u.email}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <Badge key={`${r.roleId}-${r.storeId}`} variant="outline">
                              {r.roleName}
                              {r.storeName && ` · ${r.storeName}`}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={u.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination page={page} pageSize={users.data.pageSize} total={users.data.total} onPage={setPage} onPageSize={(n) => (setPageSize(n), setPage(1))} />
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
