"use client";

import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { createProductSchema, type ProductDto } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { Field, PageHeader, SubmitButton } from "@/components/common";
import { ZawgyiHint } from "@/components/zawgyi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { apiFieldErrors } from "@/lib/forms";
import { ProductDetails, type ProductFields } from "../product-details";

interface VariantRow {
  name: string;
  sku: string;
  price: string;
  cost: string;
  barcode: string;
  /** Generate an internal barcode after saving (P3: generated codes always belong to a variant). */
  generate: boolean;
}
type NewProductForm = ProductFields & { hasVariants: boolean; variants: VariantRow[] };

const emptyRow: VariantRow = { name: "", sku: "", price: "", cost: "", barcode: "", generate: false };

export default function NewProductPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const showCost = can("product.view_cost");
  const form = useForm<NewProductForm>({
    defaultValues: { name: "", unit: "pcs", trackInventory: true, hasVariants: false, variants: [{ ...emptyRow }] },
  });
  const rows = useFieldArray({ control: form.control, name: "variants" });
  const hasVariants = useWatch({ control: form.control, name: "hasVariants" });
  const { errors, isSubmitting } = form.formState;

  // Validate with the shared schema; API errors use the same paths. A row's barcode is "barcodes" there.
  const fieldOf = (path: string) => path.replace(/\.barcodes(\.\d+)?$/, ".barcode") as never;

  const submit = form.handleSubmit(async ({ hasVariants, variants, ...product }) => {
    const used = hasVariants ? variants : variants.slice(0, 1).map((v) => ({ ...v, name: "" }));
    const body = {
      ...product,
      variants: used.map((v) => ({
        name: v.name,
        sku: v.sku,
        price: v.price,
        cost: showCost ? v.cost : undefined,
        barcodes: v.barcode.trim() ? [v.barcode] : [],
      })),
    };
    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      parsed.error.issues.forEach((i) => form.setError(fieldOf(i.path.join(".")), { message: i.message }));
      return;
    }
    try {
      const created = await api<ProductDto>("/products", { method: "POST", body });
      const generate = created.variants.filter((v, i) => used[i].generate && v.barcodes.length === 0);
      await Promise.all(generate.map((v) => api(`/variants/${v.id}/barcodes`, { method: "POST", body: {} })));
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success(`${created.name} added`);
      router.push(`/products/${created.id}`);
    } catch (e) {
      const fields = apiFieldErrors(e);
      if (fields.length) fields.forEach((f) => form.setError(fieldOf(f.path), { message: f.message }));
      else toast.error(errorMessage(e));
    }
  });

  return (
    <>
      <PageHeader title="New product" />
      <form className="grid max-w-4xl grid-cols-[minmax(0,1fr)] gap-6" onSubmit={submit} noValidate>
        <Card>
          <CardContent>
            <ProductDetails form={form as unknown as UseFormReturn<ProductFields>} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div className="grid gap-1.5">
              <CardTitle>{hasVariants ? "Variants" : "Price and codes"}</CardTitle>
              <CardDescription>
                {hasVariants
                  ? "For example sizes or colours. Each variant has its own price, SKU and barcodes."
                  : "Leave the SKU blank to have one made for you."}
              </CardDescription>
            </div>
            <label className="flex items-center gap-2 text-sm whitespace-nowrap">
              <Switch aria-label="Has variants" checked={hasVariants} onCheckedChange={(on) => form.setValue("hasVariants", on)} />
              Has variants
            </label>
          </CardHeader>
          <CardContent>
            {hasVariants ? (
              <div className="grid gap-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Variant</TableHead>
                      <TableHead>Price</TableHead>
                      {showCost && <TableHead>Cost</TableHead>}
                      <TableHead>SKU</TableHead>
                      <TableHead>Barcode</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.fields.map((row, i) => (
                      <TableRow key={row.id} className="align-top">
                        <TableCell className="min-w-36">
                          <Cell form={form} i={i} field="name" placeholder="e.g. Red / M" zawgyi />
                        </TableCell>
                        <TableCell className="min-w-28">
                          <Cell form={form} i={i} field="price" inputMode="decimal" />
                        </TableCell>
                        {showCost && (
                          <TableCell className="min-w-28">
                            <Cell form={form} i={i} field="cost" inputMode="decimal" />
                          </TableCell>
                        )}
                        <TableCell className="min-w-28">
                          <Cell form={form} i={i} field="sku" placeholder="Automatic" />
                        </TableCell>
                        <TableCell className="min-w-44">
                          <BarcodeCell form={form} i={i} />
                        </TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove variant ${i + 1}`}
                            disabled={rows.fields.length === 1}
                            onClick={() => rows.remove(i)}
                          >
                            <Trash2 />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div>
                  <Button type="button" variant="outline" size="sm" onClick={() => rows.append({ ...emptyRow })}>
                    <Plus /> Add variant
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Selling price (Ks)" htmlFor="price" error={errors.variants?.[0]?.price?.message}>
                  <Input id="price" inputMode="decimal" {...form.register("variants.0.price")} />
                </Field>
                {showCost && (
                  <Field label="Cost price (Ks)" htmlFor="cost" error={errors.variants?.[0]?.cost?.message} hint="Optional. Used for margins and stock value">
                    <Input id="cost" inputMode="decimal" {...form.register("variants.0.cost")} />
                  </Field>
                )}
                <Field label="SKU" htmlFor="sku" error={errors.variants?.[0]?.sku?.message} hint="Leave blank to generate">
                  <Input id="sku" {...form.register("variants.0.sku")} />
                </Field>
                <Field label="Barcode" htmlFor="barcode" error={errors.variants?.[0]?.barcode?.message}>
                  <BarcodeCell form={form} i={0} id="barcode" />
                </Field>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex gap-2">
          <SubmitButton pending={isSubmitting}>Save product</SubmitButton>
          <Button type="button" variant="outline" onClick={() => router.push("/products")}>
            Cancel
          </Button>
        </div>
      </form>
    </>
  );
}

function Cell({
  form,
  i,
  field,
  zawgyi,
  ...props
}: { form: UseFormReturn<NewProductForm>; i: number; field: "name" | "price" | "cost" | "sku"; zawgyi?: boolean } & Omit<
  React.ComponentProps<typeof Input>,
  "form"
>) {
  const error = form.formState.errors.variants?.[i]?.[field]?.message;
  const value = useWatch({ control: form.control, name: `variants.${i}.${field}` });
  return (
    <div className="grid gap-1">
      <Input aria-label={`Variant ${i + 1} ${field}`} aria-invalid={!!error} {...props} {...form.register(`variants.${i}.${field}`)} />
      {zawgyi && <ZawgyiHint value={value} onConvert={(v) => form.setValue(`variants.${i}.${field}`, v)} />}
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

/** A scanned or typed barcode, or "generate one after saving". */
function BarcodeCell({ form, i, id }: { form: UseFormReturn<NewProductForm>; i: number; id?: string }) {
  const generate = useWatch({ control: form.control, name: `variants.${i}.generate` });
  const error = id ? undefined : form.formState.errors.variants?.[i]?.barcode?.message;
  return (
    <div className="grid gap-1">
      {generate ? (
        <div className="flex h-9 items-center gap-2 text-sm">
          <span className="text-muted-foreground">Generated on save</span>
          <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => form.setValue(`variants.${i}.generate`, false)}>
            Undo
          </Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Input id={id} aria-label={`Variant ${i + 1} barcode`} placeholder="Scan or type" {...form.register(`variants.${i}.barcode`)} />
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              form.setValue(`variants.${i}.barcode`, "");
              form.setValue(`variants.${i}.generate`, true);
            }}
          >
            Generate
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
