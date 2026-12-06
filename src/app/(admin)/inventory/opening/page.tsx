"use client";

import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { openingStockSchema, type VariantSearchItem } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { ConfirmButton, EmptyState, Field, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { itemName, lineErrors, StoreSelect, useStoresWith, VariantPicker } from "../stock";

interface Line {
  item: VariantSearchItem;
  quantity: string;
}

export default function OpeningStockPage({ searchParams }: { searchParams: Promise<{ storeId?: string }> }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const stores = useStoresWith("inventory.adjust");
  const initial = use(searchParams).storeId;
  const [storeId, setStoreId] = useState(stores.some((s) => s.id === initial) ? initial! : (stores[0]?.id ?? ""));
  const [lines, setLines] = useState<Line[]>([]);
  const [errors, setErrors] = useState<Record<string, Record<string, string>>>({});
  const storeName = stores.find((s) => s.id === storeId)?.name;

  const add = (item: VariantSearchItem) =>
    setLines((ls) => (ls.some((l) => l.item.variantId === item.variantId) ? ls : [...ls, { item, quantity: "" }]));

  const submit = async () => {
    setErrors({});
    const ids = lines.map((l) => l.item.variantId);
    const parsed = openingStockSchema.safeParse({ storeId, lines: lines.map((l) => ({ variantId: l.item.variantId, quantity: l.quantity })) });
    if (!parsed.success) {
      const byVariant: Record<string, Record<string, string>> = {};
      for (const issue of parsed.error.issues) {
        const [key, index, field] = issue.path;
        if (key === "lines" && typeof index === "number") (byVariant[ids[index]] ??= {})[String(field)] = issue.message;
        else toast.error(issue.message);
      }
      setErrors(byVariant);
      return;
    }
    try {
      await api("/inventory/opening", { method: "POST", body: parsed.data });
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
      toast.success(`Opening stock recorded in ${storeName}`);
      router.push(`/inventory?storeId=${storeId}`);
    } catch (e) {
      const { byVariant, message } = lineErrors(e, ids);
      setErrors(byVariant);
      if (message) toast.error(message);
    }
  };

  if (stores.length === 0) return <EmptyState title="No stores available">You can’t set stock in any active store.</EmptyState>;

  return (
    <>
      <PageHeader title="Opening stock" description="What you have on the shelf when you start using RetailPOS in a store." />
      <div className="grid max-w-4xl grid-cols-[minmax(0,1fr)] gap-6">
        <Card>
          <CardContent>
            <Field label="Store">
              <StoreSelect
                stores={stores}
                value={storeId}
                onChange={(id) => {
                  setStoreId(id);
                  setErrors({});
                }}
              />
            </Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Items</CardTitle>
            <CardDescription>
              Each item can get opening stock once per store, before any other stock change. After that, use Adjust to correct it.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <VariantPicker storeId={storeId} onPick={add} />
            {lines.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="w-32">Quantity</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((l) => {
                    const err = errors[l.item.variantId] ?? {};
                    return (
                      <TableRow key={l.item.variantId} className="align-top">
                        <TableCell className="whitespace-normal">
                          {itemName(l.item)}
                          <span className="text-muted-foreground block font-mono text-xs">{l.item.sku}</span>
                          {err.variantId && <span className="text-destructive mt-1 block text-xs whitespace-normal">{err.variantId}</span>}
                        </TableCell>
                        <TableCell>
                          <Input
                            inputMode="numeric"
                            aria-label={`Opening quantity of ${itemName(l.item)}`}
                            aria-invalid={!!err.quantity}
                            value={l.quantity}
                            onChange={(e) => setLines((ls) => ls.map((x) => (x === l ? { ...x, quantity: e.target.value } : x)))}
                          />
                          {err.quantity && <span className="text-destructive mt-1 block text-xs whitespace-normal">{err.quantity}</span>}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${itemName(l.item)}`}
                            onClick={() => setLines((ls) => ls.filter((x) => x !== l))}
                          >
                            <X />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
            <div>
              <ConfirmButton
                disabled={lines.length === 0}
                title={`Record opening stock for ${lines.length} item${lines.length === 1 ? "" : "s"} in ${storeName}?`}
                description="This can only be done once per item and store. Later corrections are adjustments."
                confirmLabel="Record"
                onConfirm={submit}
              >
                Record opening stock
              </ConfirmButton>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
