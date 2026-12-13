"use client";

import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import {
  ADJUSTMENT_REASON_LABELS,
  ADJUSTMENT_REASONS,
  adjustStockSchema,
  type AdjustmentReason,
  type VariantSearchItem,
} from "@zawyehtoo/shared";
import { toast } from "sonner";
import { ConfirmButton, EmptyState, Field, PageHeader } from "@/components/common";
import { ZawgyiHint } from "@/components/zawgyi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { formatQty, itemName, lineErrors, StoreSelect, useStoresWith, VariantPicker } from "../stock";

interface Line {
  item: VariantSearchItem;
  change: string;
}

const isWhole = (v: string) => /^[-+]?\d{1,9}$/.test(v.trim());

export default function AdjustPage({ searchParams }: { searchParams: Promise<{ storeId?: string }> }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { me } = useAuth();
  const stores = useStoresWith("inventory.adjust");
  const initial = use(searchParams).storeId;
  // One key per form, so a retried submit after a lost response is applied once (BR-019).
  const [requestKey] = useState(() => crypto.randomUUID());
  const [storeId, setStoreId] = useState(stores.some((s) => s.id === initial) ? initial! : (stores[0]?.id ?? ""));
  const [reason, setReason] = useState<AdjustmentReason>("COUNT_CORRECTION");
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string>();
  const [lines, setLines] = useState<Line[]>([]);
  const [errors, setErrors] = useState<Record<string, Record<string, string>>>({});
  const allowNegative = me?.organization.allowNegativeStock ?? false;
  const storeName = stores.find((s) => s.id === storeId)?.name;

  const add = (item: VariantSearchItem) =>
    setLines((ls) => (ls.some((l) => l.item.variantId === item.variantId) ? ls : [...ls, { item, change: "" }]));
  const newQty = (l: Line) => Number(l.item.quantity ?? 0) + (isWhole(l.change) ? Number(l.change) : 0);
  const belowZero = lines.some((l) => !allowNegative && newQty(l) < 0);

  const submit = async () => {
    setErrors({});
    setNoteError(undefined);
    const ids = lines.map((l) => l.item.variantId);
    const parsed = adjustStockSchema.safeParse({
      storeId,
      reason,
      note,
      lines: lines.map((l) => ({ variantId: l.item.variantId, quantityChange: l.change })),
    });
    if (!parsed.success) {
      const byVariant: Record<string, Record<string, string>> = {};
      for (const issue of parsed.error.issues) {
        const [key, index, field] = issue.path;
        if (key === "lines" && typeof index === "number") (byVariant[ids[index]] ??= {})[String(field)] = issue.message;
        else if (key === "note") setNoteError(issue.message);
        else toast.error(issue.message);
      }
      setErrors(byVariant);
      return;
    }
    try {
      await api("/inventory/adjustments", { method: "POST", body: parsed.data, headers: { "Idempotency-Key": requestKey } });
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
      toast.success(`Stock adjusted in ${storeName}`);
      router.push(`/inventory?storeId=${storeId}`);
    } catch (e) {
      const { byVariant, message } = lineErrors(e, ids);
      setErrors(byVariant);
      if (message) toast.error(message);
    }
  };

  if (stores.length === 0) return <EmptyState title="No stores to adjust">You can’t adjust stock in any active store.</EmptyState>;

  return (
    <>
      <PageHeader title="Adjust stock" description="Corrects stock for damage, expiry, loss or a recount. Use + to add and − to remove." />
      <div className="grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-6">
        <Card>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Store">
              <StoreSelect
                stores={stores}
                value={storeId}
                onChange={(id) => {
                  setStoreId(id);
                  setLines([]); // current quantities are per store
                }}
              />
            </Field>
            <Field label="Reason">
              <Select value={reason} onValueChange={(v) => setReason(v as AdjustmentReason)}>
                <SelectTrigger aria-label="Reason" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADJUSTMENT_REASONS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ADJUSTMENT_REASON_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Note" htmlFor="note" hint={reason === "OTHER" ? "Required for Other" : "Optional"} error={noteError}>
                <Textarea id="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                <ZawgyiHint value={note} onConvert={setNote} />
              </Field>
            </div>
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
                    <TableHead className="text-right">Now</TableHead>
                    <TableHead className="w-28">Change</TableHead>
                    <TableHead className="text-right">After</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((l) => {
                    const err = errors[l.item.variantId] ?? {};
                    const after = newQty(l);
                    const negative = !allowNegative && after < 0;
                    return (
                      <TableRow key={l.item.variantId} className="align-top">
                        <TableCell className="whitespace-normal">
                          {itemName(l.item)}
                          <span className="text-muted-foreground block font-mono text-xs">{l.item.sku}</span>
                          {err.variantId && <span className="text-destructive mt-1 block text-xs whitespace-normal">{err.variantId}</span>}
                        </TableCell>
                        <TableCell className="pt-4 text-right tabular-nums">{formatQty(l.item.quantity ?? 0)}</TableCell>
                        <TableCell>
                          <Input
                            inputMode="numeric"
                            placeholder="e.g. -2"
                            aria-label={`Change for ${itemName(l.item)}`}
                            aria-invalid={!!err.quantityChange}
                            value={l.change}
                            onChange={(e) => setLines((ls) => ls.map((x) => (x === l ? { ...x, change: e.target.value } : x)))}
                          />
                          {err.quantityChange && <span className="text-destructive mt-1 block text-xs whitespace-normal">{err.quantityChange}</span>}
                        </TableCell>
                        <TableCell className={cn("pt-4 text-right tabular-nums", negative && "text-destructive font-medium")}>
                          {formatQty(after)}
                          {negative && <span className="block text-xs font-normal">Below zero</span>}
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
            {belowZero && (
              <p className="text-destructive text-sm">
                Stock can’t go below zero. Your business doesn’t allow negative stock (Settings).
              </p>
            )}
            <div>
              <ConfirmButton
                disabled={lines.length === 0 || belowZero}
                title={`Adjust ${lines.length} item${lines.length === 1 ? "" : "s"} in ${storeName}?`}
                description={`Reason: ${ADJUSTMENT_REASON_LABELS[reason]}. Stock changes now and the change is recorded with your name.`}
                confirmLabel="Adjust"
                onConfirm={submit}
              >
                Save adjustment
              </ConfirmButton>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
