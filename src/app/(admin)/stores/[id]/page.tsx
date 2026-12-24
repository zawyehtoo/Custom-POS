"use client";

import { use, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Pencil } from "lucide-react";
import {
  createRegisterSchema,
  updateStoreSchema,
  type RegisterDto,
  type StoreDto,
  type UpdateStoreInput,
} from "@zawyehtoo/shared";
import { toast } from "sonner";
import { z } from "zod";
import { ConfirmButton, EmptyState, ErrorState, Field, LoadingRows, PageHeader, Paged, StatusBadge, SubmitButton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { showApiError } from "@/lib/forms";

export default function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { canIn } = useAuth();
  const queryClient = useQueryClient();
  const store = useQuery({ queryKey: ["stores", id], queryFn: () => api<StoreDto>(`/stores/${id}`) });

  if (store.isPending) return <LoadingRows rows={6} />;
  if (store.isError) return <ErrorState error={store.error} onRetry={() => store.refetch()} />;
  const s = store.data;

  const setStatus = async (status: "ACTIVE" | "ARCHIVED") => {
    try {
      const updated = await api<StoreDto>(`/stores/${id}`, { method: "PATCH", body: { status } });
      queryClient.setQueryData(["stores", id], updated);
      await queryClient.invalidateQueries({ queryKey: ["stores", "all"] });
      toast.success(status === "ARCHIVED" ? "Store archived" : "Store restored");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <>
      <PageHeader
        title={`${s.name}`}
        description={`Store code ${s.code}${s.status === "ARCHIVED" ? " · Archived" : ""}`}
        actions={
          canIn("store.archive", id) &&
          (s.status === "ACTIVE" ? (
            <ConfirmButton
              variant="outline"
              title={`Archive ${s.name}?`}
              description="Archived stores can’t sell and are hidden from staff. Their history stays in reports. You can restore the store later."
              confirmLabel="Archive store"
              destructive
              onConfirm={() => setStatus("ARCHIVED")}
            >
              <Archive /> Archive
            </ConfirmButton>
          ) : (
            <Button variant="outline" onClick={() => setStatus("ACTIVE")}>
              <ArchiveRestore /> Restore
            </Button>
          ))
        }
      />
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <StoreForm store={s} editable={canIn("store.update", id)} />
        <Registers storeId={id} editable={canIn("register.manage", id) && s.status === "ACTIVE"} />
      </div>
    </>
  );
}

function StoreForm({ store, editable }: { store: StoreDto; editable: boolean }) {
  const queryClient = useQueryClient();
  const form = useForm<UpdateStoreInput>({ resolver: zodResolver(updateStoreSchema) });
  const { errors, isSubmitting, isDirty } = form.formState;

  useEffect(() => {
    form.reset({
      name: store.name,
      address: store.address ?? "",
      phone: store.phone ?? "",
      receiptHeader: store.receiptHeader ?? "",
      receiptFooter: store.receiptFooter ?? "",
    });
  }, [store, form]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Details</CardTitle>
        <CardDescription>Shown on receipts.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={form.handleSubmit(async (values) => {
            try {
              const updated = await api<StoreDto>(`/stores/${store.id}`, { method: "PATCH", body: values });
              queryClient.setQueryData(["stores", store.id], updated);
              await queryClient.invalidateQueries({ queryKey: ["stores", "all"] });
              toast.success("Store saved");
            } catch (e) {
              showApiError(e, form.setError);
            }
          })}
        >
          <fieldset disabled={!editable} className="grid gap-4">
            <Field label="Name" htmlFor="name" error={errors.name?.message}>
              <Input id="name" {...form.register("name")} />
            </Field>
            <Field label="Address" htmlFor="address" error={errors.address?.message}>
              <Input id="address" {...form.register("address")} />
            </Field>
            <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
              <Input id="phone" {...form.register("phone")} />
            </Field>
            <Field label="Receipt header" htmlFor="receiptHeader" error={errors.receiptHeader?.message}>
              <Textarea id="receiptHeader" rows={2} {...form.register("receiptHeader")} />
            </Field>
            <Field label="Receipt footer" htmlFor="receiptFooter" error={errors.receiptFooter?.message} hint="For example: Thank you! Exchanges within 7 days.">
              <Textarea id="receiptFooter" rows={2} {...form.register("receiptFooter")} />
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

const nameSchema = createRegisterSchema.pick({ name: true });

function Registers({ storeId, editable }: { storeId: string; editable: boolean }) {
  const queryClient = useQueryClient();
  const key = ["registers", storeId];
  const registers = useQuery({
    queryKey: key,
    queryFn: () => api<{ data: RegisterDto[] }>("/registers", { query: { storeId } }).then((r) => r.data),
  });
  const [renaming, setRenaming] = useState<RegisterDto | null>(null);
  const form = useForm<z.input<typeof nameSchema>>({ resolver: zodResolver(nameSchema) });

  const save = async (path: string, method: string, body: object, message: string) => {
    await api<RegisterDto>(path, { method, body });
    await queryClient.invalidateQueries({ queryKey: key });
    toast.success(message);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registers</CardTitle>
        <CardDescription>One per checkout counter or device.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {registers.isPending ? (
          <LoadingRows rows={2} />
        ) : registers.isError ? (
          <ErrorState error={registers.error} onRetry={() => registers.refetch()} />
        ) : registers.data.length === 0 ? (
          <EmptyState title="No registers yet">{editable && "Add one below to start selling."}</EmptyState>
        ) : (
          <Paged rows={registers.data}>
            {(rows) => (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Status</TableHead>
                    {editable && <TableHead className="sr-only">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell>
                        <StatusBadge status={r.status} />
                      </TableCell>
                      {editable && (
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" aria-label={`Rename ${r.name}`} onClick={() => setRenaming(r)}>
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={r.status === "ACTIVE" ? `Archive ${r.name}` : `Restore ${r.name}`}
                            onClick={() =>
                              save(
                                `/registers/${r.id}`,
                                "PATCH",
                                { status: r.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE" },
                                r.status === "ACTIVE" ? "Register archived" : "Register restored",
                              ).catch((e) => toast.error(errorMessage(e)))
                            }
                          >
                            {r.status === "ACTIVE" ? <Archive /> : <ArchiveRestore />}
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Paged>
        )}

        {editable && (
          <form
            className="flex items-start gap-2"
            onSubmit={form.handleSubmit(async ({ name }) => {
              try {
                await save("/registers", "POST", { storeId, name }, `Register “${name}” added`);
                form.reset({ name: "" });
              } catch (e) {
                showApiError(e, form.setError);
              }
            })}
          >
            <div className="grid flex-1 gap-1">
              <Input aria-label="New register name" placeholder="e.g. Counter 1" {...form.register("name")} />
              {form.formState.errors.name && <p className="text-destructive text-xs">{form.formState.errors.name.message}</p>}
            </div>
            <SubmitButton variant="outline" pending={form.formState.isSubmitting}>
              Add
            </SubmitButton>
          </form>
        )}
      </CardContent>

      <RenameDialog
        register={renaming}
        onClose={() => setRenaming(null)}
        onSave={(name) => save(`/registers/${renaming!.id}`, "PATCH", { name }, "Register renamed")}
      />
    </Card>
  );
}

function RenameDialog({
  register,
  onClose,
  onSave,
}: {
  register: RegisterDto | null;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
}) {
  const form = useForm<z.input<typeof nameSchema>>({ resolver: zodResolver(nameSchema) });
  useEffect(() => {
    if (register) form.reset({ name: register.name });
  }, [register, form]);

  return (
    <Dialog open={!!register} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename register</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={form.handleSubmit(async ({ name }) => {
            try {
              await onSave(name);
              onClose();
            } catch (e) {
              showApiError(e, form.setError);
            }
          })}
        >
          <Field label="Name" htmlFor="registerName" error={form.formState.errors.name?.message}>
            <Input id="registerName" autoFocus {...form.register("name")} />
          </Field>
          <DialogFooter>
            <SubmitButton pending={form.formState.isSubmitting}>Save</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
