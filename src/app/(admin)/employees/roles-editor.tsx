"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { Controller, useFieldArray, useWatch, type Control, type FieldErrors } from "react-hook-form";
import { ROLES_GRANTABLE_BY_STORE_MANAGERS, type RoleAssignmentInput, type RoleKey, type UserDto } from "@zawyehtoo/shared";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRoles, useStores } from "@/lib/queries";

export type FormWithRoles = { roles: RoleAssignmentInput[] };

/**
 * Role + store rows. Options the signed-in user may not grant are disabled;
 * the API enforces the same rules (ROLE_ESCALATION).
 */
export function RolesEditor({
  control,
  errors,
}: {
  control: Control<FormWithRoles>;
  errors?: FieldErrors<FormWithRoles>["roles"];
}) {
  const { me, can, canIn } = useAuth();
  const roles = useRoles();
  const stores = useStores();
  const self = useQuery({
    queryKey: ["users", me!.user.id],
    queryFn: () => api<UserDto>(`/users/${me!.user.id}`),
    enabled: can("user.assign_role"),
  });
  const { fields, append, remove } = useFieldArray({ control, name: "roles" });
  const values = useWatch({ control, name: "roles" });

  const isOwner = self.data?.roles.some((r) => r.roleKey === "OWNER") ?? false;
  const fullManager = can("user.assign_role");
  const grantable = (key: RoleKey) =>
    key === "OWNER" ? isOwner : fullManager || ROLES_GRANTABLE_BY_STORE_MANAGERS.includes(key);
  const activeStores = (stores.data ?? []).filter(
    (s) => s.status === "ACTIVE" && (fullManager || canIn("user.create", s.id)),
  );
  const roleOf = (key?: string) => roles.data?.find((r) => r.key === key);

  return (
    <div className="grid gap-3">
      {fields.map((field, index) => (
        <div key={field.id} className="grid gap-1">
          <div className="flex items-start gap-2">
            <Controller
              control={control}
              name={`roles.${index}.roleKey`}
              render={({ field: roleField }) => (
                <Select value={roleField.value} onValueChange={roleField.onChange}>
                  <SelectTrigger className="w-40 shrink-0" aria-label="Role">
                    <SelectValue placeholder="Role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.data?.map((r) => (
                      <SelectItem key={r.key} value={r.key} disabled={!grantable(r.key)}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <Controller
              control={control}
              name={`roles.${index}.storeId`}
              render={({ field: storeField }) => {
                const role = roleOf(values?.[index]?.roleKey);
                if (role && !role.storeScoped) {
                  return <p className="text-muted-foreground flex h-9 min-w-0 flex-1 items-center text-sm">All stores</p>;
                }
                return (
                  <Select value={storeField.value ?? undefined} onValueChange={storeField.onChange}>
                    <SelectTrigger className="w-auto min-w-0 flex-1" aria-label="Store">
                      <SelectValue placeholder="Choose a store" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeStores.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.code} · {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                );
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove role"
              disabled={fields.length === 1}
              onClick={() => remove(index)}
            >
              <X />
            </Button>
          </div>
          {(errors?.[index]?.storeId?.message || errors?.[index]?.roleKey?.message) && (
            <p className="text-destructive text-xs">{errors?.[index]?.storeId?.message ?? errors?.[index]?.roleKey?.message}</p>
          )}
        </div>
      ))}
      {errors?.message && <p className="text-destructive text-xs">{errors.message}</p>}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => append({ roleKey: fullManager ? "STORE_MANAGER" : "CASHIER", storeId: activeStores[0]?.id ?? null })}
        >
          <Plus /> Add role
        </Button>
      </div>
    </div>
  );
}

/** Store-scoped roles keep their store; organization-wide roles send no store. */
export function cleanRoles(
  input: RoleAssignmentInput[],
  storeScoped: (key: RoleKey) => boolean,
): RoleAssignmentInput[] {
  return input.map((r) => ({ roleKey: r.roleKey, storeId: storeScoped(r.roleKey) ? r.storeId : null }));
}
