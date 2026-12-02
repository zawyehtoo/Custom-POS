"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, type RegisterInput } from "@zawyehtoo/shared";
import { Field, SubmitButton } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/lib/auth";
import { showApiError } from "@/lib/forms";

const toSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);

export default function RegisterPage() {
  const router = useRouter();
  const { register: signUp } = useAuth();
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstStore: { name: "Main store", code: "MAIN" } },
  });
  const { errors, isSubmitting, dirtyFields } = form.formState;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create your business account</CardTitle>
        <CardDescription>You’ll be the owner. You can add stores and staff afterwards.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={form.handleSubmit(async (values) => {
            try {
              await signUp(values);
              router.replace("/");
            } catch (e) {
              showApiError(e, form.setError);
            }
          })}
        >
          <Field label="Business name" htmlFor="organizationName" error={errors.organizationName?.message}>
            <Input
              id="organizationName"
              autoFocus
              {...form.register("organizationName", {
                onChange: (e) => {
                  if (!dirtyFields.organizationSlug) form.setValue("organizationSlug", toSlug(e.target.value));
                },
              })}
            />
          </Field>
          <Field
            label="Business code"
            htmlFor="organizationSlug"
            error={errors.organizationSlug?.message}
            hint="Lowercase letters, numbers and hyphens. Used in staff usernames, e.g. shwe-mart.aye"
          >
            <Input id="organizationSlug" {...form.register("organizationSlug")} />
          </Field>
          <Separator />
          <Field label="Your name" htmlFor="ownerName" error={errors.ownerName?.message}>
            <Input id="ownerName" autoComplete="name" {...form.register("ownerName")} />
          </Field>
          <Field label="Email" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
          </Field>
          <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters">
            <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
          </Field>
          <Separator />
          <div className="grid grid-cols-[1fr_8rem] gap-3">
            <Field label="First store name" htmlFor="storeName" error={errors.firstStore?.name?.message}>
              <Input id="storeName" {...form.register("firstStore.name")} />
            </Field>
            <Field label="Store code" htmlFor="storeCode" error={errors.firstStore?.code?.message}>
              <Input id="storeCode" className="uppercase" {...form.register("firstStore.code")} />
            </Field>
          </div>
          <SubmitButton pending={isSubmitting}>Create account</SubmitButton>
          <p className="text-muted-foreground text-center text-sm">
            Already have an account?{" "}
            <Link href="/login" className="text-foreground underline-offset-4 hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
