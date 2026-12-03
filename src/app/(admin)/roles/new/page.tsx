"use client";

import { use } from "react";
import { ErrorState, LoadingRows, PageHeader } from "@/components/common";
import { useRoles } from "@/lib/queries";
import { RoleForm } from "../role-form";

/** New role, optionally duplicated from another (`?from=<roleId>`). */
export default function NewRolePage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = use(searchParams);
  const roles = useRoles();

  if (from && roles.isPending) return <LoadingRows rows={8} />;
  if (from && roles.isError) return <ErrorState error={roles.error} onRetry={() => roles.refetch()} />;
  const source = from ? roles.data?.find((r) => r.id === from) : undefined;

  return (
    <>
      <PageHeader
        title="New role"
        description={source ? `Starting from ${source.name}.` : "Choose what people with this role can do."}
      />
      <RoleForm initial={source} />
    </>
  );
}
