"use client";

import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import type { RoleDto } from "@zawyehtoo/shared";
import { ErrorState, LoadingRows, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { RoleForm } from "../role-form";

export default function RolePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { can } = useAuth();
  const role = useQuery({ queryKey: ["roles", id], queryFn: () => api<RoleDto>(`/roles/${id}`) });

  if (role.isPending) return <LoadingRows rows={8} />;
  if (role.isError) return <ErrorState error={role.error} onRetry={() => role.refetch()} />;
  const r = role.data;
  const manage = can("role.manage");

  return (
    <>
      <PageHeader
        title={r.name}
        description={[
          r.code ?? "Default role, can’t be changed",
          `${r.activeUsers} active ${r.activeUsers === 1 ? "user" : "users"}`,
          !r.isActive && "Inactive",
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          manage && (
            <Button variant="outline" asChild>
              <Link href={`/roles/new?from=${r.id}`}>
                <Copy /> Duplicate
              </Link>
            </Button>
          )
        }
      />
      <RoleForm key={r.id} role={r} readOnly={r.isDefault || !manage} />
    </>
  );
}
