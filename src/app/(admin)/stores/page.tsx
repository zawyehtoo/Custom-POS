"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { createStoreSchema, type CreateStoreInput, type StoreDto } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { EmptyState, ErrorState, Field, LoadingRows, PageHeader, Paged, StatusBadge, SubmitButton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { showApiError } from "@/lib/forms";
import { useStores } from "@/lib/queries";

export default function StoresPage() {
  const router = useRouter();
  const { can } = useAuth();
  const stores = useStores();
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader
        title="Stores"
        description="Each store has its own registers, stock and sales."
        actions={
          can("store.create") && (
            <Button onClick={() => setCreating(true)}>
              <Plus /> New store
            </Button>
          )
        }
      />
      <Card>
        <CardContent>
          {stores.isPending ? (
            <LoadingRows />
          ) : stores.isError ? (
            <ErrorState error={stores.error} onRetry={() => stores.refetch()} />
          ) : stores.data.length === 0 ? (
            <EmptyState title="No stores yet" />
          ) : (
            <Paged rows={stores.data}>
              {(rows) => (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead className="hidden sm:table-cell">Phone</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((s) => (
                      <TableRow key={s.id} className="cursor-pointer" onClick={() => router.push(`/stores/${s.id}`)}>
                        <TableCell className="font-mono">{s.code}</TableCell>
                        <TableCell className="font-medium">{s.name}</TableCell>
                        <TableCell className="hidden sm:table-cell">{s.phone ?? "—"}</TableCell>
                        <TableCell>
                          <StatusBadge status={s.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Paged>
          )}
        </CardContent>
      </Card>
      <CreateStoreDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}

function CreateStoreDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<CreateStoreInput>({ resolver: zodResolver(createStoreSchema) });
  const { errors, isSubmitting } = form.formState;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New store</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={form.handleSubmit(async (values) => {
            try {
              const store = await api<StoreDto>("/stores", { method: "POST", body: values });
              await queryClient.invalidateQueries({ queryKey: ["stores"] });
              toast.success(`Store ${store.code} created`);
              form.reset();
              onOpenChange(false);
              router.push(`/stores/${store.id}`);
            } catch (e) {
              showApiError(e, form.setError);
            }
          })}
        >
          <div className="grid grid-cols-[8rem_1fr] gap-3">
            <Field label="Code" htmlFor="code" error={errors.code?.message} hint="Can’t be changed later">
              <Input id="code" className="uppercase" placeholder="YGN01" {...form.register("code")} />
            </Field>
            <Field label="Name" htmlFor="name" error={errors.name?.message}>
              <Input id="name" {...form.register("name")} />
            </Field>
          </div>
          <Field label="Address" htmlFor="address" error={errors.address?.message}>
            <Input id="address" {...form.register("address")} />
          </Field>
          <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
            <Input id="phone" {...form.register("phone")} />
          </Field>
          <DialogFooter>
            <SubmitButton pending={isSubmitting}>Create store</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
