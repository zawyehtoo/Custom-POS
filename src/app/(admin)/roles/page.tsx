"use client";

import { Check } from "lucide-react";
import { PERMISSIONS } from "@zawyehtoo/shared";
import { ErrorState, LoadingRows, PageHeader } from "@/components/common";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRoles } from "@/lib/queries";

export default function RolesPage() {
  const roles = useRoles();
  return (
    <>
      <PageHeader
        title="Roles"
        description="The six built-in roles. Store roles apply only to the stores they’re assigned to."
      />
      <Card>
        <CardContent>
          {roles.isPending ? (
            <LoadingRows rows={8} />
          ) : roles.isError ? (
            <ErrorState error={roles.error} onRetry={() => roles.refetch()} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Permission</TableHead>
                  {roles.data.map((r) => (
                    <TableHead key={r.key} className="text-center">
                      {r.name}
                      <span className="text-muted-foreground block text-xs font-normal">
                        {r.storeScoped ? "per store" : "all stores"}
                      </span>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {PERMISSIONS.map((p) => (
                  <TableRow key={p}>
                    <TableCell className="font-mono text-xs">{p}</TableCell>
                    {roles.data.map((r) => (
                      <TableCell key={r.key} className="text-center">
                        {r.permissions.includes(p) ? (
                          <Check className="mx-auto size-4" aria-label="Yes" />
                        ) : (
                          <span className="sr-only">No</span>
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
