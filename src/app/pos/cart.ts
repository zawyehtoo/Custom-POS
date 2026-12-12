"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  priceCart,
  PricingError,
  type CustomerDto,
  type DiscountInput,
  type PaymentMethod,
  type PricedCart,
  type VariantSearchItem,
} from "@zawyehtoo/shared";

export interface CartLine {
  item: VariantSearchItem;
  quantity: number;
  discount?: DiscountInput;
  /** Set from a failed checkout, e.g. "Only 2 available" or "No longer for sale". */
  problem?: string;
}

export interface CartPayment {
  method: PaymentMethod;
  amount: string;
  tendered?: string;
  reference?: string;
}

export interface Cart {
  lines: CartLine[];
  cartDiscount?: DiscountInput;
  customer?: CustomerDto;
  payments: CartPayment[];
  /** Created when the cashier presses Complete; kept until the server confirms, so retries reuse it. */
  idempotencyKey?: string;
  /**
   * Set when Complete is pressed and cleared only by a server answer (sale or a definite rejection).
   * Still set after a network error, 5xx or reload: the sale may exist, so the cart is locked and
   * the only way on is Retry with the same key and body (PRD §11.1).
   */
  unresolved?: boolean;
}

const EMPTY: Cart = { lines: [], payments: [] };

/**
 * The in-progress sale, saved to localStorage on every change so a reload, outage or power cut
 * doesn't lose it (PRD §11.1, Technical Plan §1.8). One cart per user on this device.
 */
export function useCart(userId: string) {
  const key = `retailpos.cart.${userId}`;
  const [cart, setCart] = useState<Cart>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) setCart({ ...EMPTY, ...(JSON.parse(saved) as Cart) });
    } catch {
      // Unreadable or blocked storage: start empty.
    }
    setLoaded(true);
  }, [key]);

  useEffect(() => {
    if (!loaded) return;
    try {
      if (cart.lines.length || cart.customer || cart.payments.length) localStorage.setItem(key, JSON.stringify(cart));
      else localStorage.removeItem(key);
    } catch {
      // Storage full or blocked: the cart still works for this page view.
    }
  }, [cart, key, loaded]);

  /** Every change goes through here; none apply while a checkout is unresolved. */
  const change = useCallback((fn: (c: Cart) => Cart) => setCart((c) => (c.unresolved ? c : fn(c))), []);
  /** Any change to what's being sold drops the payments and the idempotency key: it's a new request. */
  const edit = useCallback((fn: (c: Cart) => Cart) => change((c) => ({ ...fn(c), payments: [], idempotencyKey: undefined })), [change]);

  const actions = useMemo(
    () => ({
      add(item: VariantSearchItem) {
        edit((c) =>
          c.lines.some((l) => l.item.variantId === item.variantId)
            ? { ...c, lines: c.lines.map((l) => (l.item.variantId === item.variantId ? { ...l, quantity: l.quantity + 1, problem: undefined } : l)) }
            : { ...c, lines: [...c.lines, { item, quantity: 1 }] },
        );
      },
      setQuantity(variantId: string, quantity: number) {
        edit((c) => ({ ...c, lines: c.lines.map((l) => (l.item.variantId === variantId ? { ...l, quantity: Math.max(1, quantity), problem: undefined } : l)) }));
      },
      setLineDiscount(variantId: string, discount?: DiscountInput) {
        edit((c) => ({ ...c, lines: c.lines.map((l) => (l.item.variantId === variantId ? { ...l, discount } : l)) }));
      },
      remove(variantId: string) {
        edit((c) => ({ ...c, lines: c.lines.filter((l) => l.item.variantId !== variantId) }));
      },
      setCartDiscount(cartDiscount?: DiscountInput) {
        edit((c) => ({ ...c, cartDiscount }));
      },
      setCustomer(customer?: CustomerDto) {
        change((c) => ({ ...c, customer }));
      },
      setPayments(payments: CartPayment[]) {
        change((c) => ({ ...c, payments, idempotencyKey: undefined }));
      },
      /** Server prices after TOTAL_MISMATCH ("Use new prices"). */
      updatePrices(prices: Record<string, string>) {
        edit((c) => ({ ...c, lines: c.lines.map((l) => (prices[l.item.variantId] ? { ...l, item: { ...l.item, price: prices[l.item.variantId] } } : l)) }));
      },
      markProblems(problems: Record<string, string>) {
        change((c) => ({ ...c, idempotencyKey: undefined, lines: c.lines.map((l) => ({ ...l, problem: problems[l.item.variantId] })) }));
      },
      /** Pass the cart's current key: a retry must reuse it. */
      startCheckout(existing: string | undefined) {
        const key = existing ?? crypto.randomUUID();
        setCart((c) => ({ ...c, idempotencyKey: key, unresolved: true }));
        return key;
      },
      /** The server answered with a definite rejection: nothing was recorded, so unlock and drop the key. */
      rejected() {
        setCart((c) => ({ ...c, idempotencyKey: undefined, unresolved: undefined }));
      },
      /** The server recorded the sale. */
      completed() {
        setCart(EMPTY);
      },
      clear() {
        change(() => EMPTY);
      },
      /** Swap in a held cart. */
      replace(next: Cart) {
        change(() => ({ ...EMPTY, ...next, payments: [], idempotencyKey: undefined }));
      },
    }),
    [change, edit],
  );

  return { cart, loaded, ...actions };
}

export interface HeldCart {
  id: string;
  heldAt: string;
  cart: Cart;
}

/**
 * Sales put on hold so the next customer can be served (e.g. someone fetching one more item).
 * Kept on this device per user, like the cart. Payments are dropped: they're taken again on resume.
 */
// ponytail: device-local only; a held sale can't be resumed on another till. Move to the API if shops ask.
export function useHeldCarts(userId: string) {
  const key = `retailpos.held.${userId}`;
  const [held, setHeld] = useState<HeldCart[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      setHeld(JSON.parse(localStorage.getItem(key) ?? "[]") as HeldCart[]);
    } catch {
      // Unreadable storage: no held sales.
    }
    setLoaded(true);
  }, [key]);

  useEffect(() => {
    if (!loaded) return;
    try {
      if (held.length) localStorage.setItem(key, JSON.stringify(held));
      else localStorage.removeItem(key);
    } catch {
      // Storage full or blocked: held sales last for this page view.
    }
  }, [held, key, loaded]);

  return {
    held,
    hold(cart: Cart) {
      setHeld((h) => [...h, { id: crypto.randomUUID(), heldAt: new Date().toISOString(), cart: { ...cart, payments: [], idempotencyKey: undefined } }]);
    },
    /** Removes a held sale and returns it. */
    take(id: string): Cart | undefined {
      const found = held.find((h) => h.id === id);
      setHeld((h) => h.filter((x) => x.id !== id));
      return found?.cart;
    },
  };
}

/** Display totals from the shared pricing module; the server recomputes them (PRD §8.4). */
export function priceOf(cart: Cart, cashRounding: number, allCash: boolean): PricedCart | null {
  try {
    return priceCart({
      lines: cart.lines.map((l) => ({ unitPrice: l.item.price, quantity: String(l.quantity), discount: l.discount })),
      cartDiscount: cart.cartDiscount,
      cashRounding,
      allCash,
    });
  } catch (e) {
    if (e instanceof PricingError) return null;
    throw e;
  }
}
