"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { changePasswordSchema } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { z } from "zod";
import { Field, SubmitButton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { showApiError } from "@/lib/forms";

const schema = changePasswordSchema
  .extend({ confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { message: "Passwords don’t match", path: ["confirm"] });

export default function ChangePasswordPage() {
  const router = useRouter();
  const { me, loading, reload, logout } = useAuth();
  const form = useForm<z.input<typeof schema>>({ resolver: zodResolver(schema) });
  const { errors, isSubmitting } = form.formState;
  const forced = me?.user.mustChangePassword;

  useEffect(() => {
    if (!loading && !me) router.replace("/login");
  }, [loading, me, router]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{forced ? "Choose your own password" : "Change password"}</CardTitle>
        <CardDescription>
          {forced
            ? "You signed in with a temporary password. Choose a new one to continue."
            : "Other devices signed in to your account will be signed out."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={form.handleSubmit(async ({ currentPassword, newPassword }) => {
            try {
              await api("/auth/change-password", { method: "POST", body: { currentPassword, newPassword } });
              await reload();
              toast.success("Password changed");
              router.replace("/");
            } catch (e) {
              showApiError(e, form.setError);
            }
          })}
        >
          <Field
            label={forced ? "Temporary password" : "Current password"}
            htmlFor="currentPassword"
            error={errors.currentPassword?.message}
          >
            <Input id="currentPassword" type="password" autoComplete="current-password" autoFocus {...form.register("currentPassword")} />
          </Field>
          <Field label="New password" htmlFor="newPassword" error={errors.newPassword?.message} hint="At least 8 characters">
            <Input id="newPassword" type="password" autoComplete="new-password" {...form.register("newPassword")} />
          </Field>
          <Field label="Confirm new password" htmlFor="confirm" error={errors.confirm?.message}>
            <Input id="confirm" type="password" autoComplete="new-password" {...form.register("confirm")} />
          </Field>
          <SubmitButton pending={isSubmitting}>Save password</SubmitButton>
          {forced ? (
            <Button type="button" variant="ghost" onClick={() => logout().then(() => router.replace("/login"))}>
              Sign out
            </Button>
          ) : (
            <Button type="button" variant="ghost" onClick={() => router.back()}>
              Cancel
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
