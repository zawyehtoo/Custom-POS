"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { createCustomerSchema, updateCustomerSchema, type CustomerDto } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { Field, SubmitButton } from "@/components/common";
import { ZawgyiHint } from "@/components/zawgyi";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { showApiError } from "@/lib/forms";

type Values = { name: string; phone: string; email: string; address: string; note: string };
const FIELDS = ["name", "phone", "email", "address", "note"] as const;

/** Adds a customer (then opens it), or edits `customer`. Clearing a field on edit removes it. */
export function CustomerDialog({ open, customer, onClose }: { open: boolean; customer?: CustomerDto; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {/* The form only mounts while open, so each opening starts from the saved values. */}
      <DialogContent>
        <CustomerForm customer={customer} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function CustomerForm({ customer, onClose }: { customer?: CustomerDto; onClose: () => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<Values>({ defaultValues: Object.fromEntries(FIELDS.map((f) => [f, customer?.[f] ?? ""])) as Values });
  const { errors, isSubmitting, isDirty } = form.formState;
  const zawgyi = (field: "name" | "address" | "note") => (
    <ZawgyiHint value={form.watch(field)} onConvert={(v) => form.setValue(field, v, { shouldDirty: true })} />
  );

  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        // Same rules as the API, so most mistakes show without a round trip.
        const parsed = (customer ? updateCustomerSchema : createCustomerSchema).safeParse(values);
        if (!parsed.success) {
          parsed.error.issues.forEach((i) => form.setError(i.path[0] as keyof Values, { message: i.message }));
          return;
        }
        try {
          const saved = await api<CustomerDto>(customer ? `/customers/${customer.id}` : "/customers", {
            method: customer ? "PATCH" : "POST",
            body: parsed.data,
          });
          await queryClient.invalidateQueries({ queryKey: ["customers"] });
          toast.success(customer ? "Customer saved" : `${saved.name} added`);
          onClose();
          if (!customer) router.push(`/customers/${saved.id}`);
        } catch (e) {
          showApiError(e, form.setError);
        }
      })}
    >
      <DialogHeader>
        <DialogTitle>{customer ? "Edit customer" : "New customer"}</DialogTitle>
      </DialogHeader>
      <Field label="Name" htmlFor="customer-name" error={errors.name?.message}>
        <Input id="customer-name" autoFocus {...form.register("name")} />
        {zawgyi("name")}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" htmlFor="customer-phone" error={errors.phone?.message} hint="Optional">
          <Input id="customer-phone" inputMode="tel" placeholder="09…" {...form.register("phone")} />
        </Field>
        <Field label="Email" htmlFor="customer-email" error={errors.email?.message} hint="Optional">
          <Input id="customer-email" inputMode="email" {...form.register("email")} />
        </Field>
      </div>
      <Field label="Address" htmlFor="customer-address" error={errors.address?.message}>
        <Input id="customer-address" {...form.register("address")} />
        {zawgyi("address")}
      </Field>
      <Field label="Note" htmlFor="customer-note" error={errors.note?.message}>
        <Textarea id="customer-note" rows={2} {...form.register("note")} />
        {zawgyi("note")}
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <SubmitButton pending={isSubmitting} disabled={!!customer && !isDirty}>
          {customer ? "Save" : "Add customer"}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
