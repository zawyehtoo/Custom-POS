"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@zawyehtoo/shared";
import { Field, SubmitButton } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { showApiError } from "@/lib/forms";

export default function LoginPage() {
  const router = useRouter();
  const { me, login } = useAuth();
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });
  const { errors, isSubmitting } = form.formState;

  useEffect(() => {
    if (me) router.replace(me.user.mustChangePassword ? "/change-password" : "/");
  }, [me, router]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>Use your email, phone number or username.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={form.handleSubmit(async (values) => {
            try {
              await login(values);
            } catch (e) {
              showApiError(e, form.setError);
            }
          })}
        >
          <Field label="Email, phone or username" htmlFor="identifier" error={errors.identifier?.message}>
            <Input id="identifier" autoComplete="username" autoFocus {...form.register("identifier")} />
          </Field>
          <Field label="Password" htmlFor="password" error={errors.password?.message}>
            <Input id="password" type="password" autoComplete="current-password" {...form.register("password")} />
          </Field>
          <SubmitButton pending={isSubmitting}>Sign in</SubmitButton>
          <div className="text-muted-foreground flex justify-between text-sm">
            <Link href="/forgot-password" className="hover:text-foreground underline-offset-4 hover:underline">
              Forgot password?
            </Link>
            <Link href="/register" className="hover:text-foreground underline-offset-4 hover:underline">
              Create a business account
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
