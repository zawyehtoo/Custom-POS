"use client";

import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Search } from "lucide-react";
import type { RoleDto } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingRows, PageHeader, Paged } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRoles } from "@/lib/queries";

export default function RolesPage() {
  const { can } = useAuth();
  const roles = useRoles();
  const [search, setSearch] = useState("");
  const manage = can("role.manage");

  const term = search.trim().toLowerCase();
  const shown = (roles.data ?? []).filter((r) =>
    [r.code, r.name, r.description].some((v) => v?.toLowerCase().includes(term)),
  );

  return (
    <>
      <PageHeader
        title="Roles"
        description="What each role can do. Default roles are fixed; create your own roles for anything else."
        actions={
          manage && (
            <Button asChild>
              <Link href="/roles/new">
                <Plus /> New role
              </Link>
            </Button>
          )
        }
      />
      <Card>
        <CardContent className="grid gap-4">
          <div className="relative">
            <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              className="pl-9"
              placeholder="Search role ID, name or description"
              aria-label="Search roles"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {roles.isPending ? (
            <LoadingRows rows={7} />
          ) : roles.isError ? (
            <ErrorState error={roles.error} onRetry={() => roles.refetch()} />
          ) : shown.length === 0 ? (
            <EmptyState title="No roles match your search" />
          ) : (
            <Paged key={term} rows={shown}>
              {(rows) => (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="hidden sm:table-cell">Role ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead className="hidden md:table-cell">Applies to</TableHead>
                      <TableHead className="text-right">Users</TableHead>
                      <TableHead className="hidden xl:table-cell">Description</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => (
                      <RoleRow key={r.id} role={r} manage={manage} />
                    ))}
                  </TableBody>
                </Table>
              )}
            </Paged>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function RoleRow({ role, manage }: { role: RoleDto; manage: boolean }) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const editable = manage && !role.isDefault;

  const setActive = async (active: boolean) => {
    setPending(true);
    try {
      await api<RoleDto>(`/roles/${role.id}/${active ? "activate" : "deactivate"}`, { method: "POST" });
      await queryClient.invalidateQueries({ queryKey: ["roles"] });
      toast.success(`${role.name} ${active ? "activated" : "deactivated"}`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <TableRow className={role.isActive ? undefined : "text-muted-foreground"}>
      <TableCell className="hidden font-mono text-xs sm:table-cell">
        {role.code ?? <Badge variant="secondary">Default</Badge>}
      </TableCell>
      <TableCell className="font-medium">
        {role.name}
        {!role.isActive && (
          <Badge variant="outline" className="ml-2">
            Inactive
          </Badge>
        )}
      </TableCell>
      <TableCell className="hidden md:table-cell">{role.storeScoped ? "Assigned stores" : "All stores"}</TableCell>
      <TableCell className="text-right tabular-nums">{role.activeUsers}</TableCell>
      <TableCell className="text-muted-foreground hidden xl:table-cell">
        <div className="max-w-64 truncate" title={role.description ?? undefined}>
          {role.description ?? "—"}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="icon" asChild>
            <Link href={`/roles/${role.id}`} aria-label={`${editable ? "Edit" : "View"} ${role.name}`}>
              {editable ? <Pencil /> : <Eye />}
            </Link>
          </Button>
          {editable && (
            <Switch
              checked={role.isActive}
              disabled={pending}
              onCheckedChange={setActive}
              aria-label={`${role.name} active`}
              title={role.isActive && role.activeUsers > 0 ? "Change these employees’ roles before deactivating" : undefined}
            />
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
