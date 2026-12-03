"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { createUserSchema, type CreateUserInput, type UserDto } from "@zawyehtoo/shared";
import { Field, PageHeader, SubmitButton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { generatePassword, showApiError } from "@/lib/forms";
import { useRoles } from "@/lib/queries";
import { cleanRoles, defaultRoleId, RolesEditor, type FormWithRoles } from "../roles-editor";

export default function NewEmployeePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { me, can } = useAuth();
  const roles = useRoles();
  const [created, setCreated] = useState<{ user: UserDto; password: string } | null>(null);

  const form = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      password: generatePassword(),
      roles: [{ roleId: "", storeId: me!.stores[0]?.id ?? null }],
    },
  });
  const { errors, isSubmitting } = form.formState;
  // Role ids come from the API, so the first row's default is filled in once roles load.
  const fullManager = can("user.assign_role");
  useEffect(() => {
    if (roles.data && !form.getValues("roles.0.roleId")) form.setValue("roles.0.roleId", defaultRoleId(roles.data, fullManager));
  }, [roles.data, fullManager, form]);

  return (
    <>
      <PageHeader title="New employee" description="They’ll choose their own password when they first sign in." />
      <form
        className="grid max-w-3xl gap-6"
        onSubmit={form.handleSubmit(async (values) => {
          try {
            const user = await api<UserDto>("/users", {
              method: "POST",
              body: { ...values, roles: cleanRoles(values.roles, roles.data) },
            });
            await queryClient.invalidateQueries({ queryKey: ["users"] });
            setCreated({ user, password: values.password });
          } catch (e) {
            showApiError(e, form.setError);
          }
        })}
      >
        <Card>
          <CardHeader>
            <CardTitle>Sign-in details</CardTitle>
            <CardDescription>Give at least one of username, phone or email. Email is optional for staff.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
              <Field label="Full name" htmlFor="name" error={errors.name?.message}>
                <Input id="name" autoFocus {...form.register("name")} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Username" htmlFor="usernameSuffix" error={errors.usernameSuffix?.message}>
                <div className="flex max-w-md items-center">
                  <span className="bg-muted text-muted-foreground flex h-9 items-center rounded-l-md border border-r-0 px-2 text-sm whitespace-nowrap">
                    {me!.organization.slug}.
                  </span>
                  <Input id="usernameSuffix" className="rounded-l-none" placeholder="aye" {...form.register("usernameSuffix")} />
                </div>
              </Field>
            </div>
            <Field label="Phone" htmlFor="phone" error={errors.phone?.message} hint="Can be used to sign in">
              <Input id="phone" type="tel" placeholder="09xxxxxxxxx" {...form.register("phone")} />
            </Field>
            <Field label="Email (optional)" htmlFor="email" error={errors.email?.message}>
              <Input id="email" type="email" {...form.register("email")} />
            </Field>
            <Field label="Temporary password" htmlFor="password" error={errors.password?.message}>
              <div className="flex gap-2">
                <Input id="password" className="font-mono" {...form.register("password")} />
                <Button type="button" variant="outline" onClick={() => form.setValue("password", generatePassword())}>
                  Generate
                </Button>
              </div>
            </Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Roles</CardTitle>
            <CardDescription>Roles for assigned stores apply only to the chosen store. The others apply to all stores.</CardDescription>
          </CardHeader>
          <CardContent>
            {/* The editor only touches `roles`, so narrowing the form type is safe. */}
            <RolesEditor control={form.control as unknown as Control<FormWithRoles>} errors={errors.roles} />
          </CardContent>
        </Card>
        <div className="flex gap-2">
          <SubmitButton pending={isSubmitting}>Create employee</SubmitButton>
          <Button type="button" variant="ghost" onClick={() => router.back()}>
            Cancel
          </Button>
        </div>
      </form>

      <Dialog open={!!created} onOpenChange={(open) => !open && created && router.push(`/employees/${created.user.id}`)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{created?.user.name} can now sign in</DialogTitle>
            <DialogDescription>Give them these details. They’ll be asked to choose a new password.</DialogDescription>
          </DialogHeader>
          <dl className="bg-muted grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-md p-4 text-sm">
            <dt className="text-muted-foreground">Sign in with</dt>
            <dd className="font-mono">{created?.user.username ?? created?.user.phone ?? created?.user.email}</dd>
            <dt className="text-muted-foreground">Temporary password</dt>
            <dd className="font-mono">{created?.password}</dd>
          </dl>
          <DialogFooter>
            <Button onClick={() => router.push(`/employees/${created!.user.id}`)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
