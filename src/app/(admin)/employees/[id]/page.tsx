"use client";

import { use, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, UserCheck, UserX } from "lucide-react";
import { setRolesSchema, updateUserSchema, type UpdateUserInput, type UserDto } from "@zawyehtoo/shared";
import { toast } from "sonner";
import type { z } from "zod";
import { ConfirmButton, ErrorState, Field, LoadingRows, PageHeader, StatusBadge, SubmitButton } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, generatePassword, showApiError } from "@/lib/forms";
import { useRoles } from "@/lib/queries";
import { cleanRoles, RolesEditor } from "../roles-editor";

export default function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { me, can } = useAuth();
  const queryClient = useQueryClient();
  const user = useQuery({ queryKey: ["users", id], queryFn: () => api<UserDto>(`/users/${id}`) });

  if (user.isPending) return <LoadingRows rows={6} />;
  if (user.isError) return <ErrorState error={user.error} onRetry={() => user.refetch()} />;
  const u = user.data;
  const isSelf = u.id === me!.user.id;

  const updated = async (next: UserDto, message: string) => {
    queryClient.setQueryData(["users", id], next);
    await queryClient.invalidateQueries({ queryKey: ["users"], exact: false });
    toast.success(message);
  };

  const setActive = async (active: boolean) => {
    try {
      const next = await api<UserDto>(`/users/${id}/${active ? "activate" : "deactivate"}`, { method: "POST" });
      await updated(next, active ? `${u.name} can sign in again` : `${u.name} has been deactivated`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <>
      <PageHeader
        title={u.name}
        description={`Added ${formatDate(u.createdAt)}`}
        actions={
          !isSelf && (
            <>
              {can("user.update") && <ResetPasswordButton user={u} />}
              {can("user.deactivate") &&
                (u.status === "ACTIVE" ? (
                  <ConfirmButton
                    variant="outline"
                    title={`Deactivate ${u.name}?`}
                    description="They’ll be signed out everywhere and can’t sign in until reactivated. Their past work stays in reports."
                    confirmLabel="Deactivate"
                    destructive
                    onConfirm={() => setActive(false)}
                  >
                    <UserX /> Deactivate
                  </ConfirmButton>
                ) : (
                  <Button variant="outline" onClick={() => setActive(true)}>
                    <UserCheck /> Reactivate
                  </Button>
                ))}
            </>
          )
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge status={u.status} />
        {u.mustChangePassword && <Badge variant="outline">Temporary password</Badge>}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <DetailsCard user={u} editable={can("user.update") && !isSelf} onSaved={(next) => updated(next, "Employee saved")} />
        <RolesCard user={u} editable={can("user.assign_role")} onSaved={(next) => updated(next, "Roles saved")} />
      </div>
    </>
  );
}

function DetailsCard({ user, editable, onSaved }: { user: UserDto; editable: boolean; onSaved: (u: UserDto) => Promise<void> }) {
  const form = useForm<UpdateUserInput>({ resolver: zodResolver(updateUserSchema) });
  const { errors, isSubmitting, isDirty } = form.formState;
  useEffect(() => {
    form.reset({ name: user.name, phone: user.phone ?? "", email: user.email ?? "" });
  }, [user, form]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Details</CardTitle>
        {user.username && <CardDescription>Username: {user.username}</CardDescription>}
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={form.handleSubmit(async (values) => {
            try {
              const next = await api<UserDto>(`/users/${user.id}`, { method: "PATCH", body: values });
              await onSaved(next);
            } catch (e) {
              showApiError(e, form.setError);
            }
          })}
        >
          <fieldset disabled={!editable} className="grid gap-4">
            <Field label="Full name" htmlFor="name" error={errors.name?.message}>
              <Input id="name" {...form.register("name")} />
            </Field>
            <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
              <Input id="phone" type="tel" {...form.register("phone")} />
            </Field>
            <Field label="Email" htmlFor="email" error={errors.email?.message}>
              <Input id="email" type="email" {...form.register("email")} />
            </Field>
          </fieldset>
          {editable && (
            <div>
              <SubmitButton pending={isSubmitting} disabled={!isDirty}>
                Save changes
              </SubmitButton>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

function RolesCard({ user, editable, onSaved }: { user: UserDto; editable: boolean; onSaved: (u: UserDto) => Promise<void> }) {
  const roles = useRoles();
  const form = useForm<z.input<typeof setRolesSchema>>({ resolver: zodResolver(setRolesSchema) });
  const { errors, isSubmitting, isDirty } = form.formState;
  useEffect(() => {
    form.reset({ roles: user.roles.map((r) => ({ roleKey: r.roleKey, storeId: r.storeId })) });
  }, [user, form]);
  const storeScoped = (key: string) => roles.data?.find((r) => r.key === key)?.storeScoped ?? true;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Roles</CardTitle>
        <CardDescription>Changes take effect immediately.</CardDescription>
      </CardHeader>
      <CardContent>
        {editable ? (
          <form
            className="grid gap-4"
            onSubmit={form.handleSubmit(async (values) => {
              try {
                const next = await api<UserDto>(`/users/${user.id}/roles`, {
                  method: "PUT",
                  body: { roles: cleanRoles(values.roles, storeScoped) },
                });
                await onSaved(next);
              } catch (e) {
                showApiError(e, form.setError);
              }
            })}
          >
            <RolesEditor control={form.control} errors={errors.roles} />
            <div>
              <SubmitButton pending={isSubmitting} disabled={!isDirty}>
                Save roles
              </SubmitButton>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            {user.roles.map((r) => (
              <Badge key={`${r.roleKey}-${r.storeId}`} variant="outline">
                {r.roleName}
                {r.storeName && ` · ${r.storeName}`}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ResetPasswordButton({ user }: { user: UserDto }) {
  const queryClient = useQueryClient();
  const [password, setPassword] = useState(generatePassword);
  return (
    <ConfirmButton
      variant="outline"
      title={`Reset ${user.name}’s password?`}
      description={
        <>
          They’ll be signed out and must sign in with this temporary password, then choose a new one:
          <span className="bg-muted mt-3 block rounded-md p-3 text-center font-mono text-base">{password}</span>
        </>
      }
      confirmLabel="Reset password"
      onConfirm={async () => {
        try {
          await api(`/users/${user.id}/reset-password`, { method: "POST", body: { newPassword: password } });
          await queryClient.invalidateQueries({ queryKey: ["users", user.id] });
          toast.success(`Temporary password set: ${password}`, { duration: 15_000 });
          setPassword(generatePassword());
        } catch (e) {
          toast.error(errorMessage(e));
        }
      }}
    >
      <KeyRound /> Reset password
    </ConfirmButton>
  );
}
