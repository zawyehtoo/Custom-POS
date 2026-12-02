"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PAYMENT_METHOD_LABELS,
  updateOrganizationSchema,
  type OrganizationDto,
  type PaymentMethodSettingDto,
  type SettingsDto,
} from "@zawyehtoo/shared";
import { toast } from "sonner";
import type { z } from "zod";
import { ErrorState, Field, LoadingRows, PageHeader, SubmitButton } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { showApiError } from "@/lib/forms";

export default function SettingsPage() {
  const { can } = useAuth();
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid max-w-3xl gap-6">
        {can("organization.view") && <OrganizationCard editable={can("organization.update")} />}
        <PosSettingsCard editable={can("settings.update")} />
        <PaymentMethodsCard editable={can("settings.update")} />
      </div>
    </>
  );
}

function OrganizationCard({ editable }: { editable: boolean }) {
  const { reload } = useAuth();
  const org = useQuery({ queryKey: ["organization"], queryFn: () => api<OrganizationDto>("/organizations/me") });
  const form = useForm<z.input<typeof updateOrganizationSchema>>({ resolver: zodResolver(updateOrganizationSchema) });
  useEffect(() => {
    if (org.data) form.reset({ name: org.data.name });
  }, [org.data, form]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Business</CardTitle>
        {org.data && <CardDescription>Business code: {org.data.slug} · Currency: {org.data.currency}</CardDescription>}
      </CardHeader>
      <CardContent>
        {org.isPending ? (
          <LoadingRows rows={1} />
        ) : org.isError ? (
          <ErrorState error={org.error} onRetry={() => org.refetch()} />
        ) : (
          <form
            className="flex items-end gap-2"
            onSubmit={form.handleSubmit(async (values) => {
              try {
                await api("/organizations/me", { method: "PATCH", body: values });
                await Promise.all([org.refetch(), reload()]);
                toast.success("Business name saved");
              } catch (e) {
                showApiError(e, form.setError);
              }
            })}
          >
            <div className="flex-1">
              <Field label="Business name" htmlFor="orgName" error={form.formState.errors.name?.message}>
                <Input id="orgName" disabled={!editable} {...form.register("name")} />
              </Field>
            </div>
            {editable && (
              <SubmitButton pending={form.formState.isSubmitting} disabled={!form.formState.isDirty}>
                Save
              </SubmitButton>
            )}
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function PosSettingsCard({ editable }: { editable: boolean }) {
  const queryClient = useQueryClient();
  const { reload } = useAuth();
  const settings = useQuery({ queryKey: ["settings"], queryFn: () => api<SettingsDto>("/settings") });

  const save = async (patch: Partial<SettingsDto>) => {
    try {
      queryClient.setQueryData(["settings"], await api<SettingsDto>("/settings", { method: "PATCH", body: patch }));
      await reload();
      toast.success("Settings saved");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Point of sale</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6">
        {settings.isPending ? (
          <LoadingRows rows={2} />
        ) : settings.isError ? (
          <ErrorState error={settings.error} onRetry={() => settings.refetch()} />
        ) : (
          <>
            <Field label="Cash rounding" hint="Rounds cash-only sales to an amount you can give change for. Recorded separately on each sale.">
              <Select
                disabled={!editable}
                value={String(settings.data.cashRoundingIncrement)}
                onValueChange={(v) => save({ cashRoundingIncrement: Number(v) })}
              >
                <SelectTrigger className="w-56" aria-label="Cash rounding">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Off</SelectItem>
                  <SelectItem value="50">Nearest 50 MMK</SelectItem>
                  <SelectItem value="100">Nearest 100 MMK</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <div className="flex items-start justify-between gap-6">
              <div className="grid gap-1">
                <Label htmlFor="negativeStock">Allow selling with no stock recorded</Label>
                <p className="text-muted-foreground text-xs">
                  Off by default. Turn on only if your stock counts aren’t reliable yet: stock can go below zero and
                  will need correcting with adjustments.
                </p>
              </div>
              <Switch
                id="negativeStock"
                disabled={!editable}
                checked={settings.data.allowNegativeStock}
                onCheckedChange={(checked) => save({ allowNegativeStock: checked })}
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function PaymentMethodsCard({ editable }: { editable: boolean }) {
  const queryClient = useQueryClient();
  const methods = useQuery({ queryKey: ["payment-methods"], queryFn: () => api<PaymentMethodSettingDto[]>("/payment-methods") });

  const save = async (method: string, patch: { enabled?: boolean; label?: string | null }) => {
    try {
      await api(`/payment-methods/${method}`, { method: "PATCH", body: patch });
      await queryClient.invalidateQueries({ queryKey: ["payment-methods"] });
      toast.success("Payment method saved");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment methods</CardTitle>
        <CardDescription>Only switched-on methods appear at the till. Cash is always on.</CardDescription>
      </CardHeader>
      <CardContent>
        {methods.isPending ? (
          <LoadingRows rows={5} />
        ) : methods.isError ? (
          <ErrorState error={methods.error} onRetry={() => methods.refetch()} />
        ) : (
          <ul className="divide-y">
            {methods.data.map((m) => (
              <li key={m.method} className="flex items-center justify-between gap-4 py-3">
                <div className="flex flex-1 items-center gap-3">
                  <Label htmlFor={`pm-${m.method}`} className="min-w-28">
                    {m.method === "OTHER" && m.label ? m.label : PAYMENT_METHOD_LABELS[m.method]}
                  </Label>
                  {m.method === "OTHER" && editable && <OtherLabel value={m.label} onSave={(label) => save("OTHER", { label })} />}
                </div>
                <Switch
                  id={`pm-${m.method}`}
                  disabled={!editable || m.method === "CASH"}
                  checked={m.enabled}
                  onCheckedChange={(enabled) => save(m.method, { enabled })}
                />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function OtherLabel({ value, onSave }: { value: string | null; onSave: (label: string | null) => Promise<void> }) {
  const [label, setLabel] = useState(value ?? "");
  return (
    <Input
      aria-label="Name shown for Other"
      placeholder="Rename, e.g. CB Pay"
      className="max-w-48"
      maxLength={40}
      value={label}
      onChange={(e) => setLabel(e.target.value)}
      onBlur={() => label !== (value ?? "") && onSave(label.trim() || null)}
    />
  );
}
