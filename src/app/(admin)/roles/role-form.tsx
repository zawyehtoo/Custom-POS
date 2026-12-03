"use client";

import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  createRoleSchema,
  GRID_COLUMNS,
  PERMISSION_GRID,
  type CreateRoleInput,
  type GridColumn,
  type PermissionKey,
  type RoleDto,
} from "@zawyehtoo/shared";
import { Check as CheckIcon } from "lucide-react";
import { toast } from "sonner";
import { Field, SubmitButton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { showApiError } from "@/lib/forms";

const COLUMN_LABELS: Record<GridColumn, string> = { view: "View", create: "Create", edit: "Edit", delete: "Archive" };

/**
 * Create, edit or view a role on a permission grid (D16).
 * - `role`: the role being edited or viewed. Omit to create.
 * - `initial`: values to start a new role from (Duplicate).
 */
export function RoleForm({ role, initial, readOnly }: { role?: RoleDto; initial?: RoleDto; readOnly?: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { me } = useAuth();
  const source = role ?? initial;

  const form = useForm<CreateRoleInput>({
    resolver: zodResolver(createRoleSchema),
    defaultValues: {
      name: role ? role.name : initial ? `${initial.name} (copy)` : "",
      description: source?.description ?? "",
      storeScoped: source?.storeScoped ?? true,
      permissions: source?.permissions ?? [],
    },
  });
  const { errors, isSubmitting, isSubmitted } = form.formState;
  const selected = new Set(useWatch({ control: form.control, name: "permissions" }));
  const storeScoped = useWatch({ control: form.control, name: "storeScoped" });

  // Editors can only grant permissions they hold everywhere (the API enforces the same rule).
  const holds = (p: PermissionKey) => me?.permissions[p] === "ALL";
  const locked = (p: PermissionKey) => readOnly || (!holds(p) && !selected.has(p));
  const hasLocked = !readOnly && PERMISSION_GRID.some((row) => rowKeys(row).some((p) => !holds(p)));

  const set = (keys: PermissionKey[], on: boolean) => {
    const next = new Set(selected);
    for (const k of keys) {
      if (locked(k)) continue;
      if (on) next.add(k);
      else next.delete(k);
    }
    form.setValue("permissions", [...next], { shouldDirty: true, shouldValidate: isSubmitted });
  };
  const all = PERMISSION_GRID.flatMap(rowKeys);

  return (
    <form
      className="grid gap-6"
      onSubmit={form.handleSubmit(async (values) => {
        try {
          const saved = role
            ? await api<RoleDto>(`/roles/${role.id}`, {
                method: "PATCH",
                body: { name: values.name, description: values.description, permissions: values.permissions },
              })
            : await api<RoleDto>("/roles", { method: "POST", body: values });
          await queryClient.invalidateQueries({ queryKey: ["roles"] });
          toast.success(role ? `${saved.name} saved` : `Role ${saved.code} created`);
          router.push("/roles");
        } catch (e) {
          showApiError(e, form.setError);
        }
      })}
    >
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Role name" htmlFor="name" error={errors.name?.message}>
            <Input id="name" disabled={readOnly} {...form.register("name")} />
          </Field>
          <Field label="Description" htmlFor="description" error={errors.description?.message}>
            <Input id="description" disabled={readOnly} {...form.register("description")} />
          </Field>
          <fieldset className="grid gap-2 sm:col-span-2" disabled={readOnly || !!role}>
            <legend className="mb-2 text-sm font-medium">Applies to</legend>
            {[
              { value: false, title: "All stores", hint: "For office roles, e.g. accountants." },
              { value: true, title: "Assigned stores", hint: "You choose the store when giving the role to someone." },
            ].map((o) => (
              <label key={o.title} className="flex items-start gap-2 text-sm has-disabled:opacity-70">
                <input
                  type="radio"
                  name="storeScoped"
                  className="accent-primary mt-0.5 size-4"
                  checked={storeScoped === o.value}
                  onChange={() => form.setValue("storeScoped", o.value)}
                />
                <span>
                  {o.title}
                  <span className="text-muted-foreground block text-xs">{o.hint}</span>
                </span>
              </label>
            ))}
            {role && !readOnly && <p className="text-muted-foreground text-xs">Can’t be changed after the role is created.</p>}
          </fieldset>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Permissions</CardTitle>
          {!readOnly && (
            <CardDescription>
              Changes apply to everyone with this role on their next action.
              {hasLocked && " Permissions you don’t have yourself are greyed out."}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent className="grid gap-2">
          <Table>
            <TableHeader>
              <TableRow>
                {/* Select-all column: only while editing */}
                {!readOnly && (
                  <TableHead className="w-10">
                    <Box label="Select all permissions" keys={all} selected={selected} onChange={(on) => set(all, on)} />
                  </TableHead>
                )}
                <TableHead>Area</TableHead>
                {GRID_COLUMNS.map((c) => (
                  <TableHead key={c} className="text-center">
                    {COLUMN_LABELS[c]}
                  </TableHead>
                ))}
                <TableHead>Other</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {PERMISSION_GRID.map((row) => (
                <TableRow key={row.label}>
                  {!readOnly && (
                    <TableCell>
                      <Box
                        label={`All ${row.label} permissions`}
                        keys={rowKeys(row)}
                        selected={selected}
                        disabled={rowKeys(row).every(locked)}
                        onChange={(on) => set(rowKeys(row), on)}
                      />
                    </TableCell>
                  )}
                  <TableCell className="font-medium">{row.label}</TableCell>
                  {GRID_COLUMNS.map((c) => {
                    const key = row.cells[c];
                    return (
                      <TableCell key={c} className="text-center">
                        {key && (
                          <Box
                            view={readOnly}
                            label={`${row.label}: ${COLUMN_LABELS[c]}`}
                            keys={[key]}
                            selected={selected}
                            disabled={locked(key)}
                            onChange={(on) => set([key], on)}
                          />
                        )}
                      </TableCell>
                    );
                  })}
                  <TableCell>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {row.other.filter((o) => !readOnly || selected.has(o.key)).map((o) => (
                        <label key={o.key} className="flex items-center gap-1.5 text-sm whitespace-nowrap">
                          <Box
                            view={readOnly}
                            label={`${row.label}: ${o.label}`}
                            keys={[o.key]}
                            selected={selected}
                            disabled={locked(o.key)}
                            onChange={(on) => set([o.key], on)}
                          />
                          {o.label}
                        </label>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {errors.permissions?.message && (
            <p role="alert" className="text-destructive text-xs">
              {errors.permissions.message}
            </p>
          )}
        </CardContent>
      </Card>

      {!readOnly && (
        <div className="flex gap-2">
          <SubmitButton pending={isSubmitting}>{role ? "Save changes" : "Create role"}</SubmitButton>
          <Button type="button" variant="outline" onClick={() => router.push("/roles")}>
            Cancel
          </Button>
        </div>
      )}
    </form>
  );
}

function rowKeys(row: (typeof PERMISSION_GRID)[number]): PermissionKey[] {
  return [...Object.values(row.cells), ...row.other.map((o) => o.key)];
}

/**
 * Checkbox for one or more permissions: checked when all are on, mixed when some are.
 * `view`: read-only display, a tick for a granted permission (disabled checkboxes are hard to read).
 */
function Box({
  keys,
  selected,
  disabled,
  view,
  label,
  onChange,
}: {
  keys: PermissionKey[];
  selected: Set<PermissionKey>;
  disabled?: boolean;
  view?: boolean;
  label?: string;
  onChange?: (on: boolean) => void;
}) {
  const count = keys.filter((k) => selected.has(k)).length;
  if (view) {
    return count ? (
      <CheckIcon className="text-primary inline size-4 align-middle" aria-label={`${label}: allowed`} />
    ) : (
      <span className="sr-only">{label}: not allowed</span>
    );
  }
  return (
    <input
      type="checkbox"
      aria-label={label}
      className="accent-primary size-4 cursor-pointer align-middle disabled:cursor-not-allowed disabled:opacity-40"
      checked={count > 0 && count === keys.length}
      ref={(el) => {
        if (el) el.indeterminate = count > 0 && count < keys.length;
      }}
      disabled={disabled}
      onChange={(e) => onChange?.(e.target.checked)}
    />
  );
}
