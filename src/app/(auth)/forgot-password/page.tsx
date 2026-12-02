"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { passwordResetRequestSchema } from "@zawyehtoo/shared";
import type { z } from "zod";
import { Field, SubmitButton } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { showApiError } from "@/lib/forms";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const form = useForm<z.input<typeof passwordResetRequestSchema>>({
    resolver: zodResolver(passwordResetRequestSchema),
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reset your password</CardTitle>
        <CardDescription>
          For accounts with an email address. Staff without email: ask your manager to reset your password.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {sent ? (
          <p className="text-sm">
            If an account uses that email, we’ve sent a link to reset the password. It works for 30 minutes.
          </p>
        ) : (
          <form
            className="grid gap-4"
            onSubmit={form.handleSubmit(async (values) => {
              try {
                await api("/auth/password-reset/request", { method: "POST", body: values });
                setSent(true);
              } catch (e) {
                showApiError(e, form.setError);
              }
            })}
          >
            <Field label="Email" htmlFor="email" error={errors.email?.message}>
              <Input id="email" type="email" autoComplete="email" autoFocus {...form.register("email")} />
            </Field>
            <SubmitButton pending={isSubmitting}>Send reset link</SubmitButton>
          </form>
        )}
        <Link href="/login" className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </CardContent>
    </Card>
  );
}
