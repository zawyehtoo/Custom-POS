"use client";

import { useDeferredValue, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Loader2, X } from "lucide-react";
import {
  fromCents,
  PAYMENT_METHOD_LABELS,
  REFERENCE_REQUIRED_METHODS,
  toCents,
  type PaymentMethod,
  type PaymentMethodSettingDto,
  type ReferenceCheckDto,
} from "@zawyehtoo/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { priceOf, type Cart, type CartPayment } from "./cart";
import { ks, useOnline } from "./shared";

const MONEY = /^\d{1,16}(\.\d{1,2})?$/;
const cents = (v: string) => (MONEY.test(v.trim()) ? toCents(v.trim()) : null);

/**
 * PRD §9.2 payment dialog. Payments live in the saved cart, so a reload keeps them. The total is
 * re-priced as payments change, because cash rounding applies only when every payment is cash.
 */
export function PaymentDialog({
  cart,
  cashRounding,
  methods,
  onPayments,
  onComplete,
  completing,
  failed,
  onClose,
}: {
  cart: Cart;
  cashRounding: number;
  methods: PaymentMethodSettingDto[];
  onPayments: (p: CartPayment[]) => void;
  onComplete: () => void;
  completing: boolean;
  /** The last attempt got no answer, so the sale may exist: payments are locked and Retry resends it (same idempotency key). */
  failed: boolean;
  onClose: () => void;
}) {
  const online = useOnline();
  const payments = cart.payments;
  const hasCash = payments.some((p) => p.method === "CASH");
  const enabled = methods.filter((m) => m.enabled);
  const [method, setMethod] = useState<PaymentMethod>(hasCash ? (enabled.find((m) => m.method !== "CASH")?.method ?? "CASH") : "CASH");
  const [amount, setAmount] = useState("");
  const [tendered, setTendered] = useState("");
  const [reference, setReference] = useState("");

  const paid = payments.reduce((s, p) => s + toCents(p.amount), 0n);
  const allCashTotal = toCents(priceOf(cart, cashRounding, true)!.total);
  const mixedTotal = toCents(priceOf(cart, cashRounding, false)!.total);
  const onlyCash = payments.every((p) => p.method === "CASH");
  const allCash = onlyCash && (method === "CASH" || (payments.length > 0 && paid >= allCashTotal));
  const total = allCash ? allCashTotal : mixedTotal;
  const rounding = total - mixedTotal;
  const remaining = total - paid;
  const label = (m: PaymentMethod) => (m === "OTHER" ? (methods.find((x) => x.method === "OTHER")?.label ?? "Other") : PAYMENT_METHOD_LABELS[m]);

  // Cash: tendered covers the remaining amount (or part of it); the rest is change.
  const tenderedCents = cents(tendered);
  const cashApplied = tenderedCents === null ? null : tenderedCents < remaining ? tenderedCents : remaining;
  const change = tenderedCents !== null && cashApplied !== null ? tenderedCents - cashApplied : 0n;
  const quick = [...new Set([remaining, ...[1000n, 5000n, 10000n].map((step) => ((remaining + step * 100n - 1n) / (step * 100n)) * step * 100n)])].filter((v) => v >= remaining && v > 0n);

  // Digital: amount defaults to what's left.
  const amountCents = amount.trim() ? cents(amount) : remaining;
  const needsRef = REFERENCE_REQUIRED_METHODS.includes(method);
  const term = useDeferredValue(reference.trim());
  const refCheck = useQuery({
    queryKey: ["reference-check", term],
    queryFn: () => api<ReferenceCheckDto>("/payments/reference-check", { query: { reference: term } }),
    enabled: method !== "CASH" && term.length >= 3,
  });

  const add = () => {
    if (method === "CASH") {
      if (tenderedCents === null || cashApplied === null || cashApplied <= 0n) return;
      onPayments([...payments, { method, amount: fromCents(cashApplied), tendered: fromCents(tenderedCents) }]);
    } else {
      if (amountCents === null || amountCents <= 0n || amountCents > remaining || (needsRef && !reference.trim())) return;
      onPayments([...payments, { method, amount: fromCents(amountCents), reference: reference.trim() || undefined }]);
    }
    setAmount("");
    setTendered("");
    setReference("");
    if (method === "CASH") setMethod(enabled.find((m) => m.method !== "CASH")?.method ?? "CASH");
  };
  const canAdd =
    remaining > 0n &&
    (method === "CASH"
      ? cashApplied !== null && cashApplied > 0n
      : amountCents !== null && amountCents > 0n && amountCents <= remaining && (!needsRef || !!reference.trim()));

  return (
    <Dialog open onOpenChange={(o) => !o && !completing && onClose()}>
      <DialogContent className="max-h-[95svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Payment</DialogTitle>
          <DialogDescription>Confirm digital payments in the merchant app or terminal before completing. A customer’s screenshot isn’t proof.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="bg-muted rounded-md p-3">
            <p className="text-muted-foreground text-xs">Total due</p>
            <p className="text-2xl font-semibold tabular-nums">{ks(fromCents(total))} Ks</p>
            {rounding !== 0n && <p className="text-muted-foreground text-xs">incl. rounding {rounding > 0n ? "+" : ""}{ks(fromCents(rounding))}</p>}
          </div>
          <div className={cn("rounded-md p-3", remaining === 0n ? "bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200" : "bg-muted")}>
            <p className="text-muted-foreground text-xs">Remaining</p>
            <p className="text-2xl font-semibold tabular-nums">{ks(fromCents(remaining))} Ks</p>
          </div>
        </div>

        {payments.length > 0 && (
          <ul className="grid gap-1">
            {payments.map((p, i) => (
              <li key={i} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                <span>
                  {label(p.method)}
                  {p.reference && <span className="text-muted-foreground"> · {p.reference}</span>}
                  {p.tendered && p.tendered !== p.amount && <span className="text-muted-foreground"> · tendered {ks(p.tendered)}, change {ks(fromCents(toCents(p.tendered) - toCents(p.amount)))}</span>}
                </span>
                <span className="flex items-center gap-1 tabular-nums">
                  {ks(p.amount)}
                  <Button variant="ghost" size="icon" className="size-7" disabled={completing || failed} aria-label={`Remove ${label(p.method)} payment`} onClick={() => onPayments(payments.filter((_, j) => j !== i))}>
                    <X />
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}

        {remaining > 0n && (
          <div className="grid gap-4 rounded-md border p-3">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Payment method">
              {enabled.map((m) => (
                <Button
                  key={m.method}
                  type="button"
                  role="radio"
                  aria-checked={method === m.method}
                  variant={method === m.method ? "default" : "outline"}
                  disabled={m.method === "CASH" && hasCash}
                  className="h-11 min-w-24"
                  onClick={() => setMethod(m.method)}
                >
                  {label(m.method)}
                </Button>
              ))}
            </div>
            {method === "CASH" ? (
              <div className="grid gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="tendered">Cash tendered</Label>
                  <Input id="tendered" inputMode="decimal" autoFocus value={tendered} onChange={(e) => setTendered(e.target.value)} className="h-12 text-lg" />
                </div>
                <div className="flex flex-wrap gap-2">
                  {quick.map((v, i) => (
                    <Button key={String(v)} type="button" variant="secondary" className="h-10" onClick={() => setTendered(fromCents(v))}>
                      {i === 0 ? "Exact" : ks(fromCents(v))}
                    </Button>
                  ))}
                </div>
                {tenderedCents !== null && (
                  <p className="text-center">
                    <span className="text-muted-foreground block text-xs">Change</span>
                    <span className="text-4xl font-bold tabular-nums">{ks(fromCents(change))} Ks</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="pay-amount">Amount</Label>
                  <Input id="pay-amount" inputMode="decimal" placeholder={ks(fromCents(remaining))} value={amount} onChange={(e) => setAmount(e.target.value)} className="h-11" />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="reference">Reference{needsRef ? "" : " (optional)"}</Label>
                  <Input id="reference" autoFocus value={reference} onChange={(e) => setReference(e.target.value)} className="h-11" />
                </div>
                {refCheck.data?.used && (
                  <p className="flex items-start gap-2 rounded-md bg-amber-50 p-2 text-sm text-amber-900 sm:col-span-2 dark:bg-amber-950 dark:text-amber-100">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    Reference already used on sale {refCheck.data.sales[0].number} at {formatDateTime(refCheck.data.sales[0].createdAt)}. Check it before completing.
                  </p>
                )}
              </div>
            )}
            <Button type="button" variant="outline" className="h-11" disabled={!canAdd} onClick={add}>
              Add {label(method)} {method === "CASH" ? (cashApplied ? ks(fromCents(cashApplied)) : "") : amountCents ? ks(fromCents(amountCents)) : ""}
            </Button>
          </div>
        )}

        {failed && (
          <p className="bg-destructive/10 text-destructive rounded-md p-3 text-sm font-medium">
            The sale may not have gone through. Press Retry to check: it can’t record the sale twice. The cart is locked until then.
          </p>
        )}
        <Button className="h-14 text-lg" disabled={remaining !== 0n || payments.length === 0 || completing || !online} onClick={onComplete}>
          {completing && <Loader2 className="animate-spin" />}
          {!online ? "Offline — can’t complete" : failed ? "Retry" : "Complete sale"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
