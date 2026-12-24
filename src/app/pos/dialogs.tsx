"use client";

import { useDeferredValue, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, UserPlus } from "lucide-react";
import { createCustomerSchema, type CustomerDto, type DiscountInput, type Paginated } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { Field } from "@/components/common";
import { ZawgyiHint } from "@/components/zawgyi";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { apiFieldErrors } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { ks } from "./shared";

/** Percent or fixed amount, for a line or the whole cart. "Remove" clears it. */
export function DiscountDialog({
  title,
  base,
  current,
  onSave,
  onClose,
}: {
  title: string;
  /** The amount the discount applies to, for the fixed-amount limit. */
  base: string;
  current?: DiscountInput;
  onSave: (d?: DiscountInput) => void;
  onClose: () => void;
}) {
  const [type, setType] = useState<DiscountInput["type"]>(current?.type ?? "PERCENT");
  const [value, setValue] = useState(current?.value ?? "");
  const n = Number(value);
  const error = !value.trim()
    ? undefined
    : !/^\d{1,16}(\.\d{1,2})?$/.test(value.trim())
      ? "Enter a number"
      : type === "PERCENT" && n > 100
        ? "Up to 100%"
        : type === "FIXED" && n > Number(base)
          ? `Up to ${ks(base)} Ks`
          : undefined;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (error || !value.trim()) return;
            onSave(n > 0 ? { type, value: value.trim() } : undefined);
            onClose();
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>On {ks(base)} Ks</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Discount type">
            {(["PERCENT", "FIXED"] as const).map((t) => (
              <Button key={t} type="button" role="radio" aria-checked={type === t} variant={type === t ? "default" : "outline"} className="h-11" onClick={() => setType(t)}>
                {t === "PERCENT" ? "Percent (%)" : "Amount (Ks)"}
              </Button>
            ))}
          </div>
          <Field label={type === "PERCENT" ? "Percent" : "Amount"} htmlFor="discount" error={error}>
            <Input id="discount" inputMode="decimal" autoFocus value={value} onChange={(e) => setValue(e.target.value)} className="h-12 text-lg" />
          </Field>
          <DialogFooter className="gap-2">
            {current && (
              <Button type="button" variant="ghost" className="sm:mr-auto" onClick={() => (onSave(undefined), onClose())}>
                Remove discount
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!!error || !value.trim()}>
              Apply
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Pick a customer by name or phone, or add one (name + phone). */
export function CustomerDialog({ onPick, onClose }: { onPick: (c?: CustomerDto) => void; onClose: () => void }) {
  const { can } = useAuth();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const term = useDeferredValue(q.trim());
  const results = useQuery({
    queryKey: ["customers", term],
    queryFn: () => api<Paginated<CustomerDto>>("/customers", { query: { search: term, pageSize: 10 } }).then((r) => r.data),
    enabled: can("customer.view") && term.length > 0,
  });
  const pick = (c?: CustomerDto) => {
    onPick(c);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Customer</DialogTitle>
          <DialogDescription>Optional. Leave as walk-in for a guest sale.</DialogDescription>
        </DialogHeader>
        {adding ? (
          <NewCustomer initial={q} onCreated={pick} onCancel={() => setAdding(false)} />
        ) : (
          <div className="grid gap-3">
            <Input aria-label="Search customers" placeholder="Name or phone" autoFocus value={q} onChange={(e) => setQ(e.target.value)} className="h-11" />
            <ul className="grid gap-1">
              {results.data?.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => pick(c)} className="hover:bg-muted flex w-full justify-between rounded-md px-3 py-2 text-left text-sm">
                    <span>{c.name}</span>
                    <span className="text-muted-foreground tabular-nums">{c.phone}</span>
                  </button>
                </li>
              ))}
              {term && results.data?.length === 0 && <li className="text-muted-foreground px-3 py-2 text-sm">No customers found</li>}
            </ul>
            <DialogFooter className="gap-2">
              <Button type="button" variant="ghost" className="sm:mr-auto" onClick={() => pick(undefined)}>
                Walk-in customer
              </Button>
              {can("customer.create") && (
                <Button type="button" variant="outline" onClick={() => setAdding(true)}>
                  <UserPlus /> New customer
                </Button>
              )}
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function NewCustomer({ initial, onCreated, onCancel }: { initial: string; onCreated: (c: CustomerDto) => void; onCancel: () => void }) {
  const looksLikePhone = /^[\d\s+-]+$/.test(initial);
  const [name, setName] = useState(looksLikePhone ? "" : initial);
  const [phone, setPhone] = useState(looksLikePhone ? initial : "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = createCustomerSchema.safeParse({ name, phone });
        if (!parsed.success) return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
        setPending(true);
        try {
          onCreated(await api<CustomerDto>("/customers", { method: "POST", body: parsed.data }));
        } catch (err) {
          const fields = apiFieldErrors(err);
          if (fields.length) setErrors(Object.fromEntries(fields.map((f) => [f.path, f.message])));
          else toast.error(errorMessage(err));
        } finally {
          setPending(false);
        }
      }}
    >
      <Field label="Name" htmlFor="customer-name" error={errors.name}>
        <Input id="customer-name" autoFocus={!name} value={name} onChange={(e) => setName(e.target.value)} />
        <ZawgyiHint value={name} onConvert={setName} />
      </Field>
      <Field label="Phone" htmlFor="customer-phone" hint="Optional" error={errors.phone}>
        <Input id="customer-phone" inputMode="tel" placeholder="09…" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Back
        </Button>
        <Button type="submit" disabled={pending || !name.trim()}>
          {pending && <Loader2 className="animate-spin" />}
          Add customer
        </Button>
      </DialogFooter>
    </form>
  );
}

/** PRD §5.5 cash paid in / paid out, with a required reason. One idempotency key per dialog. */
export function CashDialog({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
  const [type, setType] = useState<"PAID_IN" | "PAID_OUT">("PAID_OUT");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [key] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            setErrors({});
            try {
              await api(`/sessions/${sessionId}/cash-movements`, { method: "POST", body: { type, amount: amount.trim(), reason }, headers: { "Idempotency-Key": key } });
              toast.success(`${type === "PAID_IN" ? "Paid in" : "Paid out"} ${ks(amount)} Ks`);
              onClose();
            } catch (err) {
              const fields = apiFieldErrors(err);
              if (fields.length) setErrors(Object.fromEntries(fields.map((f) => [f.path, f.message])));
              else toast.error(errorMessage(err));
            } finally {
              setPending(false);
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>Cash in / out</DialogTitle>
            <DialogDescription>Recorded straight away and counted in the expected cash at close.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Type">
            {(["PAID_IN", "PAID_OUT"] as const).map((t) => (
              <Button key={t} type="button" role="radio" aria-checked={type === t} variant={type === t ? "default" : "outline"} className="h-11" onClick={() => setType(t)}>
                {t === "PAID_IN" ? "Paid in" : "Paid out"}
              </Button>
            ))}
          </div>
          <Field label="Amount (Ks)" htmlFor="cash-amount" error={errors.amount}>
            <Input id="cash-amount" inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} className="h-12 text-lg" />
          </Field>
          <Field label="Reason" htmlFor="cash-reason" error={errors.reason}>
            <Input id="cash-reason" placeholder="e.g. Ice for the cooler" value={reason} onChange={(e) => setReason(e.target.value)} />
            <ZawgyiHint value={reason} onConvert={setReason} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !amount.trim() || reason.trim().length < 3} className={cn(type === "PAID_OUT" && "")}>
              {pending && <Loader2 className="animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
