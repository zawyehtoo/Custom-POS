"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Pencil, Plus } from "lucide-react";
import type { NamedDto } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingRows, PageHeader, Pagination, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useNames } from "@/lib/queries";
import { NameDialog } from "../products/product-details";

// ponytail: pages in the browser over the full list (one business has at most a few hundred); move to API paging if lists grow past ~2,000.
const PAGE_SIZE = 25;

/** Categories or brands: a flat list with add and rename dialogs, archive and restore. */
export function NameList({ kind, title, singular }: { kind: "categories" | "brands"; title: string; singular: string }) {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const names = useNames(kind);
  const [page, setPage] = useState(1);
  // undefined: closed; null: adding; an item: renaming it.
  const [dialog, setDialog] = useState<NamedDto | null | undefined>(undefined);

  const setStatus = async (n: NamedDto, status: "ACTIVE" | "ARCHIVED") => {
    try {
      await api(`/${kind}/${n.id}`, { method: "PATCH", body: { status } });
      await queryClient.invalidateQueries({ queryKey: [kind] });
      toast.success(`${n.name} ${status === "ARCHIVED" ? "archived" : "restored"}`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const rows = names.data ?? [];
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / PAGE_SIZE)));
  const shown = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <>
      <PageHeader
        title={title}
        description={`Archived ${title.toLowerCase()} stay on existing products but can’t be picked for new ones.`}
        actions={
          can("product.create") && (
            <Button onClick={() => setDialog(null)}>
              <Plus /> New {singular}
            </Button>
          )
        }
      />
      <Card>
        <CardContent>
          {names.isPending ? (
            <LoadingRows />
          ) : names.isError ? (
            <ErrorState error={names.error} onRetry={() => names.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState title={`No ${title.toLowerCase()} yet`} />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead className="text-right">Products</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((n) => (
                    <TableRow key={n.id}>
                      <TableCell className="font-medium">{n.name}</TableCell>
                      <TableCell className="text-right tabular-nums">{n.productCount}</TableCell>
                      <TableCell>
                        <StatusBadge status={n.status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {can("product.update") && (
                            <Button variant="outline" size="icon" aria-label={`Rename ${n.name}`} title="Rename" onClick={() => setDialog(n)}>
                              <Pencil />
                            </Button>
                          )}
                          {can("product.archive") && (
                            <Button
                              variant="outline"
                              size="icon"
                              aria-label={`${n.status === "ACTIVE" ? "Archive" : "Restore"} ${n.name}`}
                              title={n.status === "ACTIVE" ? "Archive" : "Restore"}
                              onClick={() => setStatus(n, n.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE")}
                            >
                              {n.status === "ACTIVE" ? <Archive /> : <ArchiveRestore />}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination page={current} pageSize={PAGE_SIZE} total={rows.length} onPage={setPage} />
            </>
          )}
        </CardContent>
      </Card>
      <NameDialog
        kind={kind}
        label={singular.charAt(0).toUpperCase() + singular.slice(1)}
        open={dialog !== undefined}
        item={dialog}
        onClose={() => setDialog(undefined)}
      />
    </>
  );
}
