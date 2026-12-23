"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import type { AuditLogDto, Paginated, UserDto } from "@zawyehtoo/shared";
import { DEFAULT_PAGE_SIZE, EmptyState, ErrorState, LoadingRows, PageHeader, Pagination } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/forms";
import { useNames, useRoles, useStores } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { ACTION_GROUPS, actionLabel, changes, recordedNames, recordLink, resourceLabel, RESOURCES, subject, type Names } from "./entries";

const ALL = "all";

/** PRD §5.11: the append-only audit trail, for organization-wide holders of audit.view. */
export default function AuditLogsPage() {
  const { can } = useAuth();
  const [action, setAction] = useState(ALL);
  const [resourceType, setResourceType] = useState(ALL);
  const [actorId, setActorId] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [open, setOpen] = useState<string | null>(null);
  const reset = <T,>(set: (v: T) => void) => (v: T) => (set(v), setPage(1), setOpen(null));

  const query = {
    action: action === ALL ? undefined : action,
    resourceType: resourceType === ALL ? undefined : resourceType,
    actorId: actorId === ALL ? undefined : actorId,
    from,
    to,
    page,
    pageSize,
  };
  const filtered = action !== ALL || resourceType !== ALL || actorId !== ALL || !!from || !!to;
  const logs = useQuery({
    queryKey: ["audit-logs", query],
    queryFn: () => api<Paginated<AuditLogDto>>("/audit-logs", { query }),
    placeholderData: keepPreviousData,
  });

  // Entries store ids. Names come from the lists this user may load; else from the entries on this page.
  const stores = useStores(can("store.view"));
  const roles = useRoles(can("user.view") || can("role.manage"));
  const categories = useNames("categories", can("product.view"));
  const brands = useNames("brands", can("product.view"));
  // ponytail: first 200 employees (the API's page limit); make this a search box if a business outgrows it.
  const users = useQuery({
    queryKey: ["users", "all"],
    queryFn: () => api<Paginated<UserDto>>("/users", { query: { pageSize: 200 } }).then((r) => r.data),
    enabled: can("user.view"),
  });
  const names: Names = useMemo(
    () =>
      new Map([
        ...recordedNames(logs.data?.data ?? []),
        ...[stores.data, roles.data, categories.data, brands.data, users.data].flatMap((list) => (list ?? []).map((x) => [x.id, x.name] as const)),
      ]),
    [logs.data, stores.data, roles.data, categories.data, brands.data, users.data],
  );

  return (
    <>
      <PageHeader title="Audit log" description="Who did what, and when, newest first. Entries are never edited or deleted." />
      <Card>
        <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={action} onValueChange={reset(setAction)}>
              <SelectTrigger aria-label="Action" className="w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All actions</SelectItem>
                {ACTION_GROUPS.map((g) => (
                  <SelectGroup key={g.label}>
                    <SelectLabel>{g.label}</SelectLabel>
                    {Object.entries(g.actions).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
            <Select value={resourceType} onValueChange={reset(setResourceType)}>
              <SelectTrigger aria-label="Record type" className="w-full sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All records</SelectItem>
                {Object.entries(RESOURCES).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {users.data && (
              <Select value={actorId} onValueChange={reset(setActorId)}>
                <SelectTrigger aria-label="Employee" className="w-full sm:w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All employees</SelectItem>
                  {users.data.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <label className="flex items-center gap-2 text-sm">
              From
              <Input type="date" aria-label="From date" className="w-40" max={to || undefined} value={from} onChange={(e) => reset(setFrom)(e.target.value)} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              To
              <Input type="date" aria-label="To date" className="w-40" min={from || undefined} value={to} onChange={(e) => reset(setTo)(e.target.value)} />
            </label>
          </div>

          {logs.isPending ? (
            <LoadingRows rows={6} />
          ) : logs.isError ? (
            <ErrorState error={logs.error} onRetry={() => logs.refetch()} />
          ) : logs.data.data.length === 0 ? (
            <EmptyState title={filtered ? "No entries match these filters" : "No entries yet"} />
          ) : (
            <div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Record</TableHead>
                    <TableHead className="hidden lg:table-cell">Store</TableHead>
                    <TableHead className="hidden sm:table-cell">By</TableHead>
                    <TableHead className="hidden sm:table-cell">When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.data.data.map((e) => {
                    const expanded = open === e.id;
                    const by = e.actor?.name ?? "Unknown";
                    return (
                      <Fragment key={e.id}>
                        <TableRow className={cn(expanded && "border-b-0")}>
                          <TableCell className="whitespace-normal">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="-ml-2 h-auto min-h-8 justify-start px-2 text-left whitespace-normal"
                              aria-expanded={expanded}
                              aria-controls={expanded ? `entry-${e.id}` : undefined}
                              onClick={() => setOpen(expanded ? null : e.id)}
                            >
                              <ChevronRight className={cn("transition-transform motion-reduce:transition-none", expanded && "rotate-90")} />
                              {actionLabel(e.action)}
                            </Button>
                            {/* Phones: the By and When columns fold in here. */}
                            <span className="text-muted-foreground block pl-6 text-xs tabular-nums sm:hidden">
                              {by} · {formatDateTime(e.createdAt)}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <span className="break-words">{subject(e, names) ?? "—"}</span>
                            <span className="text-muted-foreground block text-xs">{resourceLabel(e.resourceType)}</span>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">{(e.storeId && names.get(e.storeId)) || "—"}</TableCell>
                          <TableCell className="hidden sm:table-cell">{by}</TableCell>
                          <TableCell className="hidden text-xs tabular-nums sm:table-cell">{formatDateTime(e.createdAt)}</TableCell>
                        </TableRow>
                        {expanded && (
                          <TableRow id={`entry-${e.id}`} className="bg-muted/50">
                            <TableCell colSpan={5} className="px-4 pb-4 whitespace-normal sm:pl-8">
                              <EntryDetails entry={e} names={names} />
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    );
                  })}
                </TableBody>
              </Table>
              <Pagination page={page} pageSize={logs.data.pageSize} total={logs.data.total} onPage={(p) => (setPage(p), setOpen(null))} onPageSize={(n) => (setPageSize(n), setPage(1), setOpen(null))} />
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function EntryDetails({ entry, names }: { entry: AuditLogDto; names: Names }) {
  const { can } = useAuth();
  const rows = changes(entry, names);
  const isUpdate = entry.before !== null && entry.after !== null;
  const link = recordLink(entry);
  return (
    <div className="grid gap-3">
      {rows.length > 0 ? (
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
          {rows.map((c) => (
            <div key={c.label} className="contents">
              <dt className="text-muted-foreground">{c.label}</dt>
              <dd className="mb-1 break-words whitespace-pre-line tabular-nums sm:mb-0">
                {c.before !== undefined && (
                  <>
                    <span className="sr-only">Before: </span>
                    <span className="text-muted-foreground">{c.before}</span>
                    <span aria-hidden> → </span>
                    <span className="sr-only">, after: </span>
                  </>
                )}
                <span className={cn(c.before !== undefined && "font-medium")}>{c.value}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-muted-foreground">{isUpdate ? "Saved without changing any field." : "No other details were recorded."}</p>
      )}
      <p className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {entry.ipAddress && <span>IP address {entry.ipAddress}</span>}
        {link && can(link.permission) && (
          <Link className="text-foreground underline" href={link.href}>
            Open {link.href.startsWith("/inventory/movements") ? "stock movements" : link.href.startsWith("/sessions/") ? "register session" : resourceLabel(entry.resourceType).toLowerCase()}
          </Link>
        )}
      </p>
    </div>
  );
}
