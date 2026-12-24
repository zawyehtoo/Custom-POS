"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { Paginated, SessionRowDto } from "@zawyehtoo/shared";
import { DEFAULT_PAGE_SIZE, EmptyState, ErrorState, LoadingRows, PageHeader, Pagination } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatDateTime, formatKs } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { StoreSelect, useStoresWith } from "../inventory/stock";

/** PRD §9.3 Sessions: register history, with force close on sessions left open. */
export default function SessionsPage() {
  const stores = useStoresWith("register.view_history");
  const [storeId, setStoreId] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const query = { storeId: storeId || undefined, status: status === "all" ? undefined : status, page, pageSize };
  const sessions = useQuery({
    queryKey: ["sessions", "list", query],
    queryFn: () => api<Paginated<SessionRowDto>>("/sessions", { query }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader title="Register sessions" description="Who opened which register, and how the cash counted up at close." />
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <StoreSelect stores={stores} value={storeId} onChange={(id) => (setStoreId(id), setPage(1))} allLabel="All my stores" />
            <Select value={status} onValueChange={(v) => (setStatus(v), setPage(1))}>
              <SelectTrigger aria-label="Status" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Open and closed</SelectItem>
                <SelectItem value="OPEN">Open</SelectItem>
                <SelectItem value="CLOSED">Closed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {sessions.isPending ? (
            <LoadingRows rows={6} />
          ) : sessions.isError ? (
            <ErrorState error={sessions.error} onRetry={() => sessions.refetch()} />
          ) : sessions.data.data.length === 0 ? (
            <EmptyState title="No sessions yet" />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Register</TableHead>
                    <TableHead>Cashier</TableHead>
                    <TableHead>Opened</TableHead>
                    <TableHead>Closed</TableHead>
                    <TableHead className="hidden text-right md:table-cell">Expected</TableHead>
                    <TableHead className="hidden text-right md:table-cell">Counted</TableHead>
                    <TableHead className="text-right">Difference</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.data.data.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>
                        <Link className="font-medium hover:underline" href={`/sessions/${s.id}`}>
                          {s.store.code} · {s.register.name}
                        </Link>
                      </TableCell>
                      <TableCell>{s.openedBy.name}</TableCell>
                      <TableCell className="text-xs tabular-nums">{formatDateTime(s.openedAt)}</TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {s.closedAt ? (
                          <>
                            {formatDateTime(s.closedAt)}
                            {s.forceClosed && <span className="text-muted-foreground block">force closed</span>}
                          </>
                        ) : (
                          <Badge variant="outline" className="border-green-300 text-green-700 dark:text-green-400">
                            Open
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums md:table-cell">{s.expectedCash ? formatKs(s.expectedCash) : "—"}</TableCell>
                      <TableCell className="hidden text-right tabular-nums md:table-cell">{s.countedCash ? formatKs(s.countedCash) : "—"}</TableCell>
                      <TableCell className={cn("text-right tabular-nums", s.difference && Number(s.difference) !== 0 && "text-destructive")}>
                        {s.difference ? `${Number(s.difference) > 0 ? "+" : ""}${formatKs(s.difference)}` : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination page={page} pageSize={sessions.data.pageSize} total={sessions.data.total} onPage={setPage} onPageSize={(n) => (setPageSize(n), setPage(1))} />
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
