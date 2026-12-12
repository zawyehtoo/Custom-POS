"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ChevronRight, Minus, PauseCircle, Percent, Plus, Printer, ShoppingBasket, Trash2, User, X } from "lucide-react";
import type { PaymentMethodSettingDto, SaleDto, SessionDto, TotalMismatchDetails } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/common";
import { PrintArea, printNow } from "@/components/print-area";
import { Receipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { priceOf, useCart, useHeldCarts, type Cart, type CartLine } from "./cart";
import { itemName, ProductBrowser } from "./catalog";
import { CashDialog, CustomerDialog, DiscountDialog } from "./dialogs";
import { PaymentDialog } from "./payment-dialog";
import { ks, TopBar, useOnline } from "./shared";

export function Checkout({ session }: { session: SessionDto }) {
  const { me, canIn } = useAuth();
  const queryClient = useQueryClient();
  const online = useOnline();
  const cartApi = useCart(me!.user.id);
  const heldApi = useHeldCarts(me!.user.id);
  const { cart } = cartApi;
  const cashRounding = me!.organization.cashRoundingIncrement;
  const allowNegative = me!.organization.allowNegativeStock;
  const canDiscount = canIn("discount.apply", session.store.id);
  const methods = useQuery({ queryKey: ["payment-methods"], queryFn: () => api<PaymentMethodSettingDto[]>("/payment-methods") });

  const [dialog, setDialog] = useState<null | "pay" | "customer" | "cash" | "cart-discount" | "held" | { line: CartLine }>(null);
  const [completing, setCompleting] = useState(false);
  const [mismatch, setMismatch] = useState<{ shown: string; details: TotalMismatchDetails } | null>(null);
  const [sale, setSale] = useState<SaleDto | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const priced = priceOf(cart, cashRounding, false);
  const lineTotals = new Map(cart.lines.map((l, i) => [l.item.variantId, priced?.lines[i]]));
  const inCart = new Map(cart.lines.map((l) => [l.item.variantId, l.quantity]));
  const units = cart.lines.reduce((n, l) => n + l.quantity, 0);
  const canPay = cart.lines.length > 0 && !!priced;
  // A checkout with no server answer yet (network error, 5xx, reload): the sale may exist, so nothing changes until Retry.
  const locked = !!cart.unresolved;
  const failed = locked && !completing;
  const unlocked = () => {
    if (locked) toast.error("The last sale may already be recorded. Open Pay and press Retry before changing this cart.");
    return !locked;
  };

  // F2 search, F8 customer, F9 pay (PRD §9.2).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = { F2: () => searchRef.current?.focus(), F8: () => unlocked() && setDialog("customer"), F9: () => canPay && setDialog("pay") }[e.key];
      if (action) {
        e.preventDefault();
        action();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const hold = () => {
    if (!unlocked()) return;
    heldApi.hold(cart);
    cartApi.clear();
    toast.success("Sale put on hold");
    searchRef.current?.focus();
  };
  const resume = (id: string) => {
    if (!unlocked()) return;
    if (cart.lines.length) heldApi.hold(cart); // swap: the current sale goes on hold
    const next = heldApi.take(id);
    if (next) cartApi.replace(next);
    setDialog(null);
  };

  const complete = async () => {
    const key = cartApi.startCheckout(cart.idempotencyKey);
    const allCash = cart.payments.every((p) => p.method === "CASH");
    const expected = priceOf(cart, cashRounding, allCash)!;
    setCompleting(true);
    try {
      const done = await api<SaleDto>("/sales", {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: {
          sessionId: session.id,
          customerId: cart.customer?.id,
          items: cart.lines.map((l) => ({ variantId: l.item.variantId, quantity: String(l.quantity), discount: l.discount })),
          cartDiscount: cart.cartDiscount,
          payments: cart.payments,
          expectedTotal: expected.total,
        },
      });
      cartApi.completed();
      setDialog(null);
      setSale(done);
      void queryClient.invalidateQueries({ queryKey: ["sales"] });
      void queryClient.invalidateQueries({ queryKey: ["variant-search"] });
    } catch (e) {
      // No answer: the cart stays locked with its key, so Retry sends the same request (PRD §5.4).
      if (!(e instanceof ApiError) || e.status === 0 || e.status >= 500) return;
      if (e.code === "IDEMPOTENCY_KEY_REUSED") {
        // Shouldn't happen while the cart is locked. Stay locked rather than risk a second sale.
        toast.error("This sale may already be recorded. Check Recent sales before doing anything else.", { duration: Infinity });
        return;
      }
      cartApi.rejected(); // a definite rejection: nothing was recorded, so the cart can change again
      if (e.code === "TOTAL_MISMATCH") {
        setDialog(null);
        setMismatch({ shown: expected.total, details: e.details as TotalMismatchDetails });
      } else if (e.code === "INSUFFICIENT_STOCK") {
        const lines = e.details as { variantId: string; available: string }[];
        cartApi.markProblems(Object.fromEntries(lines.map((l) => [l.variantId, `Only ${ks(l.available)} available`])));
        setDialog(null);
        toast.error(e.message);
      } else if (e.code === "ARCHIVED_ITEM") {
        const ids = (e.details as { variantIds: string[] }).variantIds;
        cartApi.markProblems(Object.fromEntries(ids.map((id) => [id, "No longer for sale"])));
        setDialog(null);
        toast.error(e.message);
      } else if (e.code === "SESSION_NOT_OPEN" || e.code === "SESSION_NOT_OWNED") {
        toast.error("This register was closed. Your cart is kept.");
        await queryClient.invalidateQueries({ queryKey: ["sessions", "current"] });
      } else {
        toast.error(errorMessage(e));
      }
    } finally {
      setCompleting(false);
    }
  };

  return (
    <div className="flex h-svh flex-col">
      <TopBar session={session} onCash={() => setDialog("cash")} cartInUse={cart.lines.length > 0 || locked} />
      {/* Side by side from 1024 px (desktop, landscape tablet). Below that the cart sits under the
          catalogue, sized to its content with the lines capped. The catalogue never drops below 12rem; on short
          screens (phone in landscape) the cart scrolls instead. */}
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(12rem,1fr)_minmax(0,auto)] lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_27rem]">
        <ProductBrowser inputRef={searchRef} storeId={session.store.id} allowNegative={allowNegative} inCart={inCart} onAdd={(item) => unlocked() && (cartApi.add(item), true)} />

        <aside className="bg-background flex min-h-0 flex-col border-t max-lg:overflow-y-auto shadow-[0_-4px_12px_-8px_rgb(0_0_0/0.15)] lg:border-t-0 lg:border-l lg:shadow-none">
          {/* Header: sale, customer, hold */}
          <div className="flex items-center gap-2 border-b px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Current sale</p>
              <p className="text-muted-foreground text-xs">{units ? `${units} item${units === 1 ? "" : "s"}` : "Empty"}</p>
            </div>
            {heldApi.held.length > 0 && (
              <Button variant="outline" size="sm" disabled={locked} onClick={() => setDialog("held")}>
                Held <span className="bg-primary text-primary-foreground rounded-full px-1.5 text-[11px]">{heldApi.held.length}</span>
              </Button>
            )}
            <Button variant="outline" size="sm" disabled={!cart.lines.length || locked} onClick={hold} title="Put this sale on hold and serve the next customer">
              <PauseCircle /> Hold
            </Button>
            <ConfirmButton
              variant="ghost"
              size="icon"
              aria-label="Clear cart"
              title="Clear this sale?"
              disabled={!cart.lines.length || locked}
              description="All items, discounts and payments in this sale are removed."
              confirmLabel="Clear sale"
              destructive
              onConfirm={async () => cartApi.clear()}
            >
              <Trash2 />
            </ConfirmButton>
          </div>
          <button type="button" onClick={() => unlocked() && setDialog("customer")} className="hover:bg-muted flex items-center gap-3 border-b px-4 py-2.5 text-left text-sm">
            <span className="bg-muted flex size-8 items-center justify-center rounded-full">
              <User className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{cart.customer ? cart.customer.name : "Walk-in customer"}</span>
              <span className="text-muted-foreground block text-xs">{cart.customer?.phone ?? "Tap to add a customer"}</span>
            </span>
            <kbd className="text-muted-foreground bg-muted rounded px-1.5 py-0.5 text-[10px]">F8</kbd>
            <ChevronRight className="text-muted-foreground size-4" />
          </button>

          {/* Lines */}
          <ul className="max-h-28 min-h-0 flex-1 overflow-y-auto sm:max-h-44 lg:max-h-none">
            {cart.lines.length === 0 && (
              <li className="text-muted-foreground flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-sm lg:p-8">
                <ShoppingBasket className="hidden size-10 opacity-40 lg:block" />
                Scan a barcode or tap a product to start a sale.
              </li>
            )}
            {cart.lines.map((l) => {
              const t = lineTotals.get(l.item.variantId);
              return (
                <li key={l.item.variantId} className={cn("border-b px-4 py-3", l.problem && "bg-destructive/5")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm leading-snug font-medium">{itemName(l.item)}</p>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {ks(l.item.price)} × {l.quantity}
                        {l.discount && t && Number(t.lineDiscount) > 0 && (
                          <span className="ml-1 font-medium text-green-700 dark:text-green-400">
                            · {l.discount.type === "PERCENT" ? `${l.discount.value}% off` : "discount"} −{ks(t.lineDiscount)}
                          </span>
                        )}
                      </p>
                      {l.problem && <p className="text-destructive text-xs font-medium">{l.problem}</p>}
                    </div>
                    <p className="font-semibold tabular-nums">{t ? ks(t.afterLine) : "—"}</p>
                  </div>
                  <div className="mt-2 flex items-center gap-1">
                    <div className="flex items-center rounded-lg border">
                      <Button variant="ghost" size="icon" className="size-9 rounded-r-none" aria-label="One less" onClick={() => cartApi.setQuantity(l.item.variantId, l.quantity - 1)} disabled={l.quantity <= 1 || locked}>
                        <Minus />
                      </Button>
                      <Input
                        inputMode="numeric"
                        aria-label={`Quantity of ${itemName(l.item)}`}
                        className="h-9 w-12 rounded-none border-0 border-x text-center tabular-nums shadow-none focus-visible:ring-0"
                        value={l.quantity}
                        disabled={locked}
                        onChange={(e) => /^\d{0,6}$/.test(e.target.value) && cartApi.setQuantity(l.item.variantId, Number(e.target.value) || 1)}
                      />
                      <Button variant="ghost" size="icon" className="size-9 rounded-l-none" aria-label="One more" disabled={locked} onClick={() => cartApi.setQuantity(l.item.variantId, l.quantity + 1)}>
                        <Plus />
                      </Button>
                    </div>
                    <span className="ml-auto flex gap-1">
                      {canDiscount && (
                        <Button
                          variant={l.discount ? "secondary" : "ghost"}
                          size="icon"
                          className="size-9"
                          aria-label={`Discount on ${itemName(l.item)}`}
                          disabled={locked}
                          onClick={() => setDialog({ line: l })}
                        >
                          <Percent />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="size-9" aria-label={`Remove ${itemName(l.item)}`} disabled={locked} onClick={() => cartApi.remove(l.item.variantId)}>
                        <X />
                      </Button>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Totals and pay */}
          <div className="bg-muted/40 grid gap-1.5 border-t p-4 text-sm">
            {failed && (
              <p role="status" className="mb-1 flex items-start gap-2 rounded-md bg-amber-50 p-2 text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                Cart locked. The last sale may have gone through. Open Pay and press Retry.
              </p>
            )}
            <Row label="Subtotal" value={priced ? `${ks(priced.subtotal)} Ks` : "—"} />
            {priced && Number(priced.lineDiscountTotal) > 0 && <Row label="Item discounts" value={`−${ks(priced.lineDiscountTotal)} Ks`} tone />}
            {priced && cart.cartDiscount && (
              <button type="button" disabled={locked} onClick={() => setDialog("cart-discount")} className="flex justify-between tabular-nums hover:underline">
                <span>Cart discount {cart.cartDiscount.type === "PERCENT" ? `(${cart.cartDiscount.value}%)` : ""}</span>
                <span className="text-green-700 dark:text-green-400">−{ks(priced.cartDiscount)} Ks</span>
              </button>
            )}
            <div className="mt-1 flex items-baseline justify-between border-t pt-2">
              <span className="text-base font-semibold">Total</span>
              <span className="text-2xl font-bold tabular-nums">{priced ? ks(priced.total) : "—"} <span className="text-base font-semibold">Ks</span></span>
            </div>
            <div className="mt-2 flex gap-2">
              {canDiscount && (
                <Button variant="outline" className="h-14 px-4" disabled={!cart.lines.length || locked} onClick={() => setDialog("cart-discount")}>
                  <Percent /> {cart.cartDiscount ? "Edit" : "Discount"}
                </Button>
              )}
              <Button className="h-14 flex-1 text-lg font-semibold" disabled={!canPay} onClick={() => setDialog("pay")}>
                Pay <kbd className="ml-1 rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-normal">F9</kbd>
              </Button>
            </div>
          </div>
        </aside>
      </div>

      {dialog === "pay" && methods.data && (
        <PaymentDialog
          cart={cart}
          cashRounding={cashRounding}
          methods={methods.data}
          onPayments={cartApi.setPayments}
          onComplete={complete}
          completing={completing}
          failed={failed && online}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "customer" && <CustomerDialog onPick={cartApi.setCustomer} onClose={() => setDialog(null)} />}
      {dialog === "cash" && <CashDialog sessionId={session.id} onClose={() => setDialog(null)} />}
      {dialog === "held" && (
        <HeldDialog held={heldApi.held} cashRounding={cashRounding} currentHasItems={cart.lines.length > 0} onResume={resume} onDiscard={(id) => heldApi.take(id)} onClose={() => setDialog(null)} />
      )}
      {dialog === "cart-discount" && priced && (
        <DiscountDialog
          title="Cart discount"
          base={String(priced.lines.reduce((s, l) => s + Number(l.afterLine), 0))}
          current={cart.cartDiscount}
          onSave={cartApi.setCartDiscount}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog && typeof dialog === "object" && (
        <DiscountDialog
          title={`Discount on ${itemName(dialog.line.item)}`}
          base={String(Number(dialog.line.item.price) * dialog.line.quantity)}
          current={dialog.line.discount}
          onSave={(d) => cartApi.setLineDiscount(dialog.line.item.variantId, d)}
          onClose={() => setDialog(null)}
        />
      )}

      {mismatch && (
        <Dialog open onOpenChange={(o) => !o && setMismatch(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Prices changed since this cart was built</DialogTitle>
              <DialogDescription>
                The total was {ks(mismatch.shown)} Ks and is now {ks(mismatch.details.total)} Ks. Nothing was charged. Payments were cleared so you can take them again.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                onClick={() => {
                  cartApi.updatePrices(Object.fromEntries(mismatch.details.lines.map((l) => [l.variantId, l.unitPrice])));
                  setMismatch(null);
                }}
              >
                Use new prices
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {sale && (
        <Dialog open onOpenChange={(o) => !o && setSale(null)}>
          <DialogContent className="max-h-[95svh] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Sale {sale.number} completed</DialogTitle>
              {sale.payments.some((p) => p.change && Number(p.change) > 0) && (
                <p className="rounded-lg bg-green-50 p-3 text-center text-green-900 dark:bg-green-950 dark:text-green-100">
                  <span className="block text-xs">Give change</span>
                  <span className="text-3xl font-bold tabular-nums">{ks(sale.payments.find((p) => p.change)!.change!)} Ks</span>
                </p>
              )}
            </DialogHeader>
            <div className="flex justify-center rounded-md border bg-white py-2">
              <Receipt sale={sale} />
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" className="h-12" onClick={printNow}>
                <Printer /> Print
              </Button>
              <Button className="h-12" autoFocus onClick={() => (setSale(null), searchRef.current?.focus())}>
                New sale
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {sale && (
        <PrintArea>
          <Receipt sale={sale} />
        </PrintArea>
      )}
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: boolean }) {
  return (
    <div className="flex justify-between tabular-nums">
      <span>{label}</span>
      <span className={cn(tone && "text-green-700 dark:text-green-400")}>{value}</span>
    </div>
  );
}

function HeldDialog({
  held,
  cashRounding,
  currentHasItems,
  onResume,
  onDiscard,
  onClose,
}: {
  held: { id: string; heldAt: string; cart: Cart }[];
  cashRounding: number;
  currentHasItems: boolean;
  onResume: (id: string) => void;
  onDiscard: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sales on hold</DialogTitle>
          <DialogDescription>{currentHasItems ? "Resuming one puts the current sale on hold." : "Pick one to carry on."}</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {held.map((h) => {
            const total = priceOf(h.cart, cashRounding, false)?.total;
            const units = h.cart.lines.reduce((n, l) => n + l.quantity, 0);
            return (
              <li key={h.id} className="flex items-center gap-2 rounded-lg border p-3">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onResume(h.id)}>
                  <span className="block font-medium">
                    {h.cart.customer?.name ?? "Walk-in"} · {units} item{units === 1 ? "" : "s"}
                  </span>
                  <span className="text-muted-foreground block truncate text-xs">
                    Held {formatDateTime(h.heldAt)} · {h.cart.lines.map((l) => l.item.productName).join(", ")}
                  </span>
                </button>
                <span className="font-semibold tabular-nums">{total ? ks(total) : "—"}</span>
                <ConfirmButton
                  variant="ghost"
                  size="icon"
                  aria-label="Discard held sale"
                  title="Discard this held sale?"
                  description="This held sale is removed. Nothing was charged."
                  confirmLabel="Discard"
                  destructive
                  onConfirm={async () => onDiscard(h.id)}
                >
                  <X />
                </ConfirmButton>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
