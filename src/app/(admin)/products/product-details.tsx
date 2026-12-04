"use client";

import { useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, X } from "lucide-react";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, type NamedDto, type UploadDto } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { Field } from "@/components/common";
import { ZawgyiHint } from "@/components/zawgyi";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { apiFieldErrors } from "@/lib/forms";
import { useNames } from "@/lib/queries";

/** Product-level fields shared by the new and edit forms. */
export interface ProductFields {
  name: string;
  description?: string | null;
  categoryId?: string | null;
  brandId?: string | null;
  unit?: string;
  trackInventory?: boolean;
  imageKey?: string | null;
}

export function ProductDetails({ form, imageUrl }: { form: UseFormReturn<ProductFields>; imageUrl?: string | null }) {
  const { errors } = form.formState;
  const [name, description] = useWatch({ control: form.control, name: ["name", "description"] });
  const set = (field: keyof ProductFields) => (value: unknown) =>
    form.setValue(field, value as never, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label="Product name" htmlFor="name" error={errors.name?.message}>
          <Input id="name" autoFocus {...form.register("name")} />
          <ZawgyiHint value={name} onConvert={set("name")} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Description" htmlFor="description" error={errors.description?.message}>
          <Textarea id="description" rows={2} {...form.register("description")} />
          <ZawgyiHint value={description} onConvert={set("description")} />
        </Field>
      </div>
      <NamePicker kind="categories" label="Category" form={form} field="categoryId" />
      <NamePicker kind="brands" label="Brand" form={form} field="brandId" />
      <Field label="Unit" htmlFor="unit" error={errors.unit?.message} hint="Shown after quantities, e.g. pcs, box, kg">
        <Input id="unit" {...form.register("unit")} />
      </Field>
      <label className="flex items-start gap-3 self-end pb-1 text-sm">
        <Switch
          aria-label="Track stock"
          checked={useWatch({ control: form.control, name: "trackInventory" }) ?? true}
          onCheckedChange={set("trackInventory")}
        />
        <span>
          Track stock
          <span className="text-muted-foreground block text-xs">Turn off for services such as gift wrapping.</span>
        </span>
      </label>
      <ImageField form={form} initialUrl={imageUrl ?? null} />
    </div>
  );
}

const NONE = "none";
const NEW = "new";

/** Category or brand select with an inline "New …" option. Archived entries stay selectable only if already chosen. */
function NamePicker({
  kind,
  label,
  form,
  field,
}: {
  kind: "categories" | "brands";
  label: string;
  form: UseFormReturn<ProductFields>;
  field: "categoryId" | "brandId";
}) {
  const { can } = useAuth();
  const names = useNames(kind);
  const value = useWatch({ control: form.control, name: field }) ?? null;
  const [creating, setCreating] = useState(false);
  const options = (names.data ?? []).filter((n) => n.status === "ACTIVE" || n.id === value);

  return (
    <Field label={label} error={form.formState.errors[field]?.message}>
      <Select
        value={value ?? NONE}
        onValueChange={(v) => (v === NEW ? setCreating(true) : form.setValue(field, v === NONE ? null : v, { shouldDirty: true }))}
      >
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue placeholder={names.isPending ? "Loading…" : undefined} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>No {label.toLowerCase()}</SelectItem>
          {options.map((n) => (
            <SelectItem key={n.id} value={n.id}>
              {n.name}
            </SelectItem>
          ))}
          {can("product.create") && (
            <>
              <SelectSeparator />
              <SelectItem value={NEW}>New {label.toLowerCase()}…</SelectItem>
            </>
          )}
        </SelectContent>
      </Select>
      <NameDialog
        kind={kind}
        label={label}
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(n) => form.setValue(field, n.id, { shouldDirty: true })}
      />
    </Field>
  );
}

/** Adds a category or brand, or renames one when `item` is given. */
export function NameDialog({
  kind,
  label,
  open,
  item,
  onClose,
  onSaved,
}: {
  kind: "categories" | "brands";
  label: string;
  open: boolean;
  item?: NamedDto | null;
  onClose: () => void;
  onSaved?: (n: NamedDto) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {/* The form only mounts while open, so each opening starts from a fresh name. */}
      <DialogContent>
        <NameForm kind={kind} label={label} item={item} onClose={onClose} onSaved={onSaved} />
      </DialogContent>
    </Dialog>
  );
}

function NameForm({
  kind,
  label,
  item,
  onClose,
  onSaved,
}: {
  kind: "categories" | "brands";
  label: string;
  item?: NamedDto | null;
  onClose: () => void;
  onSaved?: (n: NamedDto) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(item?.name ?? "");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        e.stopPropagation(); // don't submit the product form around it
        setPending(true);
        try {
          const saved = await api<NamedDto>(item ? `/${kind}/${item.id}` : `/${kind}`, { method: item ? "PATCH" : "POST", body: { name } });
          await queryClient.invalidateQueries({ queryKey: [kind] });
          toast.success(item ? `Renamed to ${saved.name}` : `${saved.name} added`);
          onSaved?.(saved);
          onClose();
        } catch (err) {
          setError(apiFieldErrors(err)[0]?.message ?? errorMessage(err));
        } finally {
          setPending(false);
        }
      }}
    >
      <DialogHeader>
        <DialogTitle>{item ? `Rename ${label.toLowerCase()}` : `New ${label.toLowerCase()}`}</DialogTitle>
      </DialogHeader>
      <Field label="Name" htmlFor={`name-${kind}`} error={error}>
        <Input id={`name-${kind}`} autoFocus onFocus={(e) => e.target.select()} value={name} onChange={(e) => setName(e.target.value)} />
        <ZawgyiHint value={name} onConvert={setName} />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || !name.trim() || name.trim() === item?.name}>
          {pending && <Loader2 className="animate-spin" />}
          {item ? "Save" : "Add"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Uploads straight to S3 with a presigned URL, then stores the key on the form. */
function ImageField({ form, initialUrl }: { form: UseFormReturn<ProductFields>; initialUrl: string | null }) {
  const imageKey = useWatch({ control: form.control, name: "imageKey" });
  const [preview, setPreview] = useState(initialUrl);
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File) => {
    if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return toast.error("Use a JPEG, PNG or WebP image");
    if (file.size > MAX_IMAGE_BYTES) return toast.error("Images can be up to 2 MB");
    setUploading(true);
    try {
      const up = await api<UploadDto>("/uploads/product-image", { method: "POST", body: { contentType: file.type, size: file.size } });
      const res = await fetch(up.uploadUrl, { method: "PUT", headers: { "content-type": file.type }, body: file });
      if (!res.ok) throw new Error("The image upload failed. Try again.");
      form.setValue("imageKey", up.imageKey, { shouldDirty: true });
      setPreview(URL.createObjectURL(file));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Field label="Image" hint="JPEG, PNG or WebP, up to 2 MB">
      <div className="flex items-center gap-3">
        {imageKey && preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- S3 URLs, no image optimizer
          <img src={preview} alt="" className="size-16 rounded-md border object-cover" />
        ) : (
          <div className="text-muted-foreground flex size-16 items-center justify-center rounded-md border border-dashed">
            <ImagePlus className="size-5" />
          </div>
        )}
        <Button type="button" variant="outline" size="sm" disabled={uploading} asChild>
          <label className="cursor-pointer">
            {uploading && <Loader2 className="animate-spin" />}
            {imageKey ? "Replace" : "Upload"}
            <input
              type="file"
              accept={IMAGE_TYPES.join(",")}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void upload(file);
              }}
            />
          </label>
        </Button>
        {imageKey && (
          <Button type="button" variant="ghost" size="sm" onClick={() => form.setValue("imageKey", null, { shouldDirty: true })}>
            <X /> Remove
          </Button>
        )}
      </div>
    </Field>
  );
}
