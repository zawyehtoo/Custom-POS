"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { password } from "@zawyehtoo/shared";
import { z } from "zod";
import { Field, SubmitButton } from "@/components/common";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { showApiError } from "@/lib/forms";

const schema = z
  .object({ newPassword: password, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { message: "Passwords don’t match", path: ["confirm"] });

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState(false);
  const form = useForm<z.input<typeof schema>>({ resolver: zodResolver(schema) });
  const { errors, isSubmitting } = form.formState;

  if (done) {
    return (
      <p className="text-sm">
        Your password has been changed.{" "}
        <Link href="/login" className="underline underline-offset-4">
          Sign in
        </Link>
      </p>
    );
  }
  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit(async ({ newPassword }) => {
        try {
          await api("/auth/password-reset/confirm", { method: "POST", body: { token, newPassword } });
          setDone(true);
        } catch (e) {
          showApiError(e, form.setError);
        }
      })}
    >
      <Field label="New password" htmlFor="newPassword" error={errors.newPassword?.message} hint="At least 8 characters">
        <Input id="newPassword" type="password" autoComplete="new-password" autoFocus {...form.register("newPassword")} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm" error={errors.confirm?.message}>
        <Input id="confirm" type="password" autoComplete="new-password" {...form.register("confirm")} />
      </Field>
      <SubmitButton pending={isSubmitting}>Set new password</SubmitButton>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Choose a new password</CardTitle>
      </CardHeader>
      <CardContent>
        <Suspense>
          <ResetForm />
        </Suspense>
      </CardContent>
    </Card>
  );
}
