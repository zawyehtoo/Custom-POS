"use client";

import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { receiveStockSchema, type ReceiptDto, type VariantSearchItem } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { ConfirmButton, EmptyState, Field, PageHeader } from "@/components/common";
import { ZawgyiHint } from "@/components/zawgyi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { formatKs } from "@/lib/forms";
import { itemName, lineErrors, StoreSelect, useStoresWith, VariantPicker } from "../stock";

interface Line {
  item: VariantSearchItem;
  quantity: string;
  unitCost: string;
}

export default function ReceivePage({ searchParams }: { searchParams: Promise<{ storeId?: string }> }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const stores = useStoresWith("inventory.receive");
  const initial = use(searchParams).storeId;
  // One key per form, so a retried submit after a lost response is applied once (BR-019).
  const [requestKey] = useState(() => crypto.randomUUID());
  const [storeId, setStoreId] = useState(stores.some((s) => s.id === initial) ? initial! : (stores[0]?.id ?? ""));
  const [supplierName, setSupplierName] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [errors, setErrors] = useState<Record<string, Record<string, string>>>({});

  const add = (item: VariantSearchItem) =>
    setLines((ls) =>
      ls.some((l) => l.item.variantId === item.variantId)
        ? ls.map((l) => (l.item.variantId === item.variantId ? { ...l, quantity: String((Number(l.quantity) || 0) + 1) } : l))
        : [...ls, { item, quantity: "1", unitCost: item.cost ?? "" }],
    );
  const update = (variantId: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.item.variantId === variantId ? { ...l, ...patch } : l)));
  const lineTotal = (l: Line) => (Number(l.quantity) || 0) * (Number(l.unitCost) || 0);
  const total = lines.reduce((sum, l) => sum + lineTotal(l), 0);
  const storeName = stores.find((s) => s.id === storeId)?.name;

  const body = {
    storeId,
    supplierName,
    reference,
    note,
    items: lines.map((l) => ({ variantId: l.item.variantId, quantity: l.quantity, unitCost: l.unitCost })),
  };
  const submit = async () => {
    setErrors({});
    const parsed = receiveStockSchema.safeParse(body);
    const ids = lines.map((l) => l.item.variantId);
    if (!parsed.success) {
      const byVariant: Record<string, Record<string, string>> = {};
      for (const issue of parsed.error.issues) {
        const [key, index, field] = issue.path;
        if (key === "items" && typeof index === "number") (byVariant[ids[index]] ??= {})[String(field)] = issue.message;
        else toast.error(issue.message);
      }
      setErrors(byVariant);
      return;
    }
    try {
      const receipt = await api<ReceiptDto>("/inventory/receipts", { method: "POST", body: parsed.data, headers: { "Idempotency-Key": requestKey } });
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success(`Received ${lines.length} item${lines.length === 1 ? "" : "s"} into ${storeName}`);
      router.push(`/inventory/receipts/${receipt.id}`);
    } catch (e) {
      const { byVariant, message } = lineErrors(e, ids);
      setErrors(byVariant);
      if (message) toast.error(message);
    }
  };

  if (stores.length === 0) return <EmptyState title="No stores to receive into">You can’t receive stock in any active store.</EmptyState>;

  return (
    <>
      <PageHeader title="Receive stock" description="Adds stock from a supplier delivery. Each item’s cost becomes the unit cost entered here." />
      <div className="grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-6">
        <Card>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Store">
              <StoreSelect stores={stores} value={storeId} onChange={setStoreId} />
            </Field>
            <Field label="Supplier" htmlFor="supplier" hint="Optional">
              <Input id="supplier" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} />
              <ZawgyiHint value={supplierName} onConvert={setSupplierName} />
            </Field>
            <Field label="Invoice or delivery number" htmlFor="reference" hint="Optional">
              <Input id="reference" value={reference} onChange={(e) => setReference(e.target.value)} />
            </Field>
            <Field label="Note" htmlFor="note" hint="Optional">
              <Textarea id="note" rows={1} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Items</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <VariantPicker storeId={storeId} onPick={add} />
            {lines.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="w-28">Quantity</TableHead>
                    <TableHead className="w-36">Unit cost (Ks)</TableHead>
                    <TableHead className="hidden text-right sm:table-cell">Line total</TableHead>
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
                            aria-label={`Quantity of ${itemName(l.item)}`}
                            aria-invalid={!!err.quantity}
                            value={l.quantity}
                            onChange={(e) => update(l.item.variantId, { quantity: e.target.value })}
                          />
                          {err.quantity && <span className="text-destructive mt-1 block text-xs whitespace-normal">{err.quantity}</span>}
                        </TableCell>
                        <TableCell>
                          <Input
                            inputMode="decimal"
                            aria-label={`Unit cost of ${itemName(l.item)}`}
                            aria-invalid={!!err.unitCost}
                            value={l.unitCost}
                            onChange={(e) => update(l.item.variantId, { unitCost: e.target.value })}
                          />
                          {err.unitCost && <span className="text-destructive mt-1 block text-xs whitespace-normal">{err.unitCost}</span>}
                        </TableCell>
                        <TableCell className="hidden pt-4 text-right tabular-nums sm:table-cell">{formatKs(String(lineTotal(l)))}</TableCell>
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
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={4} className="text-right">
                      Total <span className="ml-2 font-semibold tabular-nums">{formatKs(String(total))}</span>
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              </Table>
            )}
            <div>
              <ConfirmButton
                disabled={lines.length === 0}
                title={`Receive ${lines.length} item${lines.length === 1 ? "" : "s"} into ${storeName}?`}
                description={`Total ${formatKs(String(total))}. Stock goes up now and each item’s cost is updated. This can’t be undone, but you can correct it with an adjustment.`}
                confirmLabel="Receive"
                onConfirm={submit}
              >
                Receive stock
              </ConfirmButton>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
