"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Barcode, Loader2, Pencil, Plus, Printer, X } from "lucide-react";
import {
  createVariantSchema,
  updateProductSchema,
  updateVariantSchema,
  type BarcodeDto,
  type ProductDto,
  type UpdateProductInput,
  type VariantDto,
} from "@zawyehtoo/shared";
import { toast } from "sonner";
import { ConfirmButton, ErrorState, Field, LoadingRows, PageHeader, Paged, StatusBadge, SubmitButton } from "@/components/common";
import { ZawgyiHint } from "@/components/zawgyi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { apiFieldErrors, formatKs, showApiError } from "@/lib/forms";
import { ProductDetails, type ProductFields } from "../product-details";

export default function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const product = useQuery({ queryKey: ["products", id], queryFn: () => api<ProductDto>(`/products/${id}`) });

  if (product.isPending) return <LoadingRows rows={8} />;
  if (product.isError) return <ErrorState error={product.error} onRetry={() => product.refetch()} />;
  const p = product.data;
  const editable = can("product.update");

  const saved = async (updated: ProductDto) => {
    queryClient.setQueryData(["products", id], updated);
    await queryClient.invalidateQueries({ queryKey: ["products"], exact: false, refetchType: "none" });
  };
  const setStatus = async (status: "ACTIVE" | "ARCHIVED") => {
    try {
      await saved(await api<ProductDto>(`/products/${id}`, { method: "PATCH", body: { status } }));
      toast.success(status === "ARCHIVED" ? "Product archived" : "Product restored");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <>
      <PageHeader
        title={p.name}
        description={p.status === "ARCHIVED" ? "Archived: can’t be sold until restored." : undefined}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`/products/labels?ids=${p.id}`}>
                <Printer /> Labels
              </Link>
            </Button>
            {can("product.archive") &&
              (p.status === "ACTIVE" ? (
                <ConfirmButton
                  variant="outline"
                  title={`Archive ${p.name}?`}
                  description="It disappears from the POS and can’t be added to new sales. Past sales keep it. You can restore it later."
                  confirmLabel="Archive"
                  onConfirm={() => setStatus("ARCHIVED")}
                >
                  <Archive /> Archive
                </ConfirmButton>
              ) : (
                <Button variant="outline" onClick={() => setStatus("ACTIVE")}>
                  <ArchiveRestore /> Restore
                </Button>
              ))}
          </>
        }
      />
      <div className="grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-6">
        <DetailsCard product={p} readOnly={!editable} onSaved={saved} />
        <VariantsCard product={p} readOnly={!editable} onSaved={saved} />
      </div>
    </>
  );
}

function DetailsCard({ product: p, readOnly, onSaved }: { product: ProductDto; readOnly: boolean; onSaved: (p: ProductDto) => Promise<void> }) {
  const form = useForm<UpdateProductInput>({
    resolver: zodResolver(updateProductSchema),
    defaultValues: {
      name: p.name,
      description: p.description ?? "",
      categoryId: p.categoryId,
      brandId: p.brandId,
      unit: p.unit,
      trackInventory: p.trackInventory,
      imageKey: p.imageKey,
    },
  });
  const { isSubmitting, isDirty } = form.formState;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Details</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={form.handleSubmit(async (values) => {
            try {
              const updated = await api<ProductDto>(`/products/${p.id}`, { method: "PATCH", body: values });
              await onSaved(updated);
              form.reset(values);
              toast.success("Saved");
            } catch (e) {
              showApiError(e, form.setError);
            }
          })}
        >
          <fieldset disabled={readOnly} className="grid min-w-0 gap-4">
            <ProductDetails form={form as unknown as UseFormReturn<ProductFields>} imageUrl={p.imageUrl} />
            {!readOnly && (
              <div>
                <SubmitButton pending={isSubmitting} disabled={!isDirty}>
                  Save details
                </SubmitButton>
              </div>
            )}
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}

function VariantsCard({ product: p, readOnly, onSaved }: { product: ProductDto; readOnly: boolean; onSaved: (p: ProductDto) => Promise<void> }) {
  const { can } = useAuth();
  const showCost = can("product.view_cost");
  const [editing, setEditing] = useState<VariantDto | "new" | null>(null);
  const [addingCode, setAddingCode] = useState<VariantDto | null>(null);
  const refresh = async () => onSaved(await api<ProductDto>(`/products/${p.id}`));

  const generate = async (v: VariantDto) => {
    try {
      const b = await api<BarcodeDto>(`/variants/${v.id}/barcodes`, { method: "POST", body: {} });
      await refresh();
      toast.success(`Barcode ${b.code} added`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const removeCode = async (v: VariantDto, b: BarcodeDto) => {
    try {
      await api(`/variants/${v.id}/barcodes/${b.id}`, { method: "DELETE" });
      await refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const setStatus = async (v: VariantDto, status: "ACTIVE" | "ARCHIVED") => {
    try {
      await onSaved(await api<ProductDto>(`/variants/${v.id}`, { method: "PATCH", body: { status } }));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="grid gap-1.5">
          <CardTitle>{p.variants.length > 1 ? "Variants" : "Price and codes"}</CardTitle>
          <CardDescription>The same price applies in every store.</CardDescription>
        </div>
        {!readOnly && (
          <Button variant="outline" size="sm" onClick={() => setEditing("new")}>
            <Plus /> Add variant
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <Paged rows={p.variants}>
          {(rows) => (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Variant</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  {showCost && <TableHead className="hidden text-right sm:table-cell">Cost</TableHead>}
                  <TableHead>Barcodes</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((v) => (
                  <TableRow key={v.id} className={v.status === "ARCHIVED" ? "text-muted-foreground" : undefined}>
                    <TableCell className="font-medium">
                      {v.name ?? <span className="text-muted-foreground font-normal">Default</span>}
                      {v.status === "ARCHIVED" && (
                        <span className="ml-2">
                          <StatusBadge status="ARCHIVED" />
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{v.sku}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatKs(v.price)}</TableCell>
                    {showCost && <TableCell className="hidden text-right tabular-nums sm:table-cell">{v.cost && formatKs(v.cost)}</TableCell>}
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        {v.barcodes.map((b) => (
                          <Badge key={b.id} variant="outline" className="gap-1 font-mono" title={b.isInternal ? "Generated" : undefined}>
                            {b.code}
                            {!readOnly && (
                              <button type="button" aria-label={`Remove barcode ${b.code}`} onClick={() => removeCode(v, b)}>
                                <X className="size-3" />
                              </button>
                            )}
                          </Badge>
                        ))}
                        {!readOnly && v.barcodes.length < 5 && (
                          <>
                            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => setAddingCode(v)}>
                              <Plus className="size-3" /> Add
                            </Button>
                            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => generate(v)}>
                              <Barcode className="size-3" /> Generate
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {!readOnly && (
                        <div className="flex justify-end gap-1">
                          <Button variant="outline" size="icon" aria-label={`Edit ${v.name ?? "variant"}`} onClick={() => setEditing(v)}>
                            <Pencil />
                          </Button>
                          {can("product.archive") && p.variants.length > 1 && (
                            <Button
                              variant="outline"
                              size="icon"
                              aria-label={`${v.status === "ACTIVE" ? "Archive" : "Restore"} ${v.name}`}
                              title={v.status === "ACTIVE" ? "Archive" : "Restore"}
                              onClick={() => setStatus(v, v.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE")}
                            >
                              {v.status === "ACTIVE" ? <Archive /> : <ArchiveRestore />}
                            </Button>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Paged>
      </CardContent>
      {editing && (
        <VariantDialog product={p} variant={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={onSaved} />
      )}
      {addingCode && <BarcodeDialog variant={addingCode} onClose={() => setAddingCode(null)} onSaved={refresh} />}
    </Card>
  );
}

interface VariantForm {
  name: string;
  sku: string;
  price: string;
  cost: string;
  /** Adding a second variant to a product whose only variant has no name yet. */
  existingName: string;
}

/** Edit a variant, or add one (naming the default variant first when needed). */
function VariantDialog({
  product: p,
  variant,
  onClose,
  onSaved,
}: {
  product: ProductDto;
  variant: VariantDto | null;
  onClose: () => void;
  onSaved: (p: ProductDto) => Promise<void>;
}) {
  const { can } = useAuth();
  const showCost = can("product.view_cost");
  const unnamed = !variant ? p.variants.find((v) => !v.name) : undefined;
  const nameOptional = !!variant && !variant.name && p.variants.length === 1;
  const form = useForm<VariantForm>({
    defaultValues: {
      name: variant?.name ?? "",
      sku: variant?.sku ?? "",
      price: variant?.price ?? "",
      cost: variant?.cost ?? "",
      existingName: "",
    },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    const body = { name: values.name, sku: values.sku, price: values.price, ...(showCost && { cost: values.cost }) };
    const parsed = (variant ? updateVariantSchema : createVariantSchema).safeParse(body);
    if (!parsed.success) {
      parsed.error.issues.forEach((i) => form.setError(i.path.join(".") as keyof VariantForm, { message: i.message }));
      return;
    }
    if (unnamed && !values.existingName.trim()) return form.setError("existingName", { message: "Required" });
    try {
      if (unnamed) await api(`/variants/${unnamed.id}`, { method: "PATCH", body: { name: values.existingName } });
      const updated = variant
        ? await api<ProductDto>(`/variants/${variant.id}`, { method: "PATCH", body })
        : await api<ProductDto>(`/products/${p.id}/variants`, { method: "POST", body });
      await onSaved(updated);
      onClose();
    } catch (e) {
      const fields = apiFieldErrors(e);
      if (fields.length) fields.forEach((f) => form.setError(f.path as keyof VariantForm, { message: f.message }));
      else toast.error(errorMessage(e));
    }
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form className="grid gap-4" onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{variant ? "Edit variant" : "Add variant"}</DialogTitle>
            {unnamed && (
              <DialogDescription>
                This product has one unnamed variant. Name it first, for example “Small”, then add the new one.
              </DialogDescription>
            )}
          </DialogHeader>
          {unnamed && (
            <Field label="Name of the existing variant" htmlFor="existingName" error={errors.existingName?.message}>
              <Input id="existingName" autoFocus {...form.register("existingName")} />
            </Field>
          )}
          <Field
            label={nameOptional ? "Variant name (optional)" : "Variant name"}
            htmlFor="vname"
            error={errors.name?.message}
            hint={nameOptional ? "Only needed when the product has several variants" : undefined}
          >
            <Input id="vname" autoFocus={!unnamed} {...form.register("name")} />
            <ZawgyiHint value={form.watch("name")} onConvert={(v) => form.setValue("name", v)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Selling price (Ks)" htmlFor="vprice" error={errors.price?.message}>
              <Input id="vprice" inputMode="decimal" {...form.register("price")} />
            </Field>
            {showCost && (
              <Field label="Cost price (Ks)" htmlFor="vcost" error={errors.cost?.message}>
                <Input id="vcost" inputMode="decimal" {...form.register("cost")} />
              </Field>
            )}
            <Field label="SKU" htmlFor="vsku" error={errors.sku?.message} hint={variant ? undefined : "Leave blank to generate"}>
              <Input id="vsku" {...form.register("sku")} />
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton pending={isSubmitting}>{variant ? "Save" : "Add variant"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function BarcodeDialog({ variant, onClose, onSaved }: { variant: VariantDto; onClose: () => void; onSaved: () => Promise<void> }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            try {
              await api(`/variants/${variant.id}/barcodes`, { method: "POST", body: { code } });
              await onSaved();
              onClose();
            } catch (err) {
              setError(apiFieldErrors(err)[0]?.message ?? errorMessage(err));
            } finally {
              setPending(false);
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>Add barcode</DialogTitle>
            <DialogDescription>Scan the product’s barcode, or type it.</DialogDescription>
          </DialogHeader>
          <Field label="Barcode" htmlFor="code" error={error}>
            <Input id="code" autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !code.trim()}>
              {pending && <Loader2 className="animate-spin" />}
              Add
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
