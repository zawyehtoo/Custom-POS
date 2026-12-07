import { PAYMENT_METHOD_LABELS, type SaleDto } from "@zawyehtoo/shared";
import { formatDateTime } from "@/lib/forms";
import { cn } from "@/lib/utils";

const ks = (amount: string) => Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 });

/**
 * PRD §5.4 receipt, sized for 80 mm thermal paper (58 mm with width="58mm"). Rendered from the
 * committed sale only, so it never shows a sale the server hasn't confirmed.
 */
export function Receipt({ sale, reprint, width = "80mm", className }: { sale: SaleDto; reprint?: boolean; width?: "80mm" | "58mm"; className?: string }) {
  const s = sale.store;
  return (
    <div className={cn("bg-white px-[3mm] py-[4mm] font-sans text-[9pt] leading-snug text-black", className)} style={{ width }}>
      {reprint && <p className="mb-1 border-y border-black text-center font-bold tracking-widest">REPRINT</p>}
      <div className="text-center">
        <p className="text-[11pt] font-bold">{s.name}</p>
        {s.address && <p>{s.address}</p>}
        {s.phone && <p>{s.phone}</p>}
        {s.receiptHeader && <p className="mt-1 whitespace-pre-line">{s.receiptHeader}</p>}
      </div>
      <Rule />
      <Row left={sale.number} right={formatDateTime(sale.createdAt, s.timezone)} bold />
      <Row left={`Cashier: ${sale.cashier.name}`} right={sale.registerName} />
      {sale.customer && <Row left={`Customer: ${sale.customer.name}`} right={sale.customer.phone ?? ""} />}
      <Rule />
      {sale.items.map((i) => (
        <div key={i.id} className="mb-1">
          <p>{i.variantName ? `${i.productName} · ${i.variantName}` : i.productName}</p>
          <Row left={`  ${ks(i.quantity)} × ${ks(i.unitPrice)}`} right={ks(String(Number(i.unitPrice) * Number(i.quantity)))} />
          {Number(i.lineDiscount) > 0 && <Row left="  Discount" right={`-${ks(i.lineDiscount)}`} />}
        </div>
      ))}
      <Rule />
      <Row left="Subtotal" right={ks(sale.subtotal)} />
      {Number(sale.discountTotal) > 0 && <Row left="Discount" right={`-${ks(sale.discountTotal)}`} />}
      {sale.cartDiscount && (
        <Row left={`  incl. cart ${sale.cartDiscount.type === "PERCENT" ? `${sale.cartDiscount.value}%` : ks(sale.cartDiscount.value)}`} right="" />
      )}
      {Number(sale.roundingAdjustment) !== 0 && <Row left="Rounding" right={ks(sale.roundingAdjustment)} />}
      <Row left="TOTAL" right={`${ks(sale.total)} ${sale.currency === "MMK" ? "Ks" : sale.currency}`} bold large />
      <Rule />
      {sale.payments.map((p, i) => (
        <div key={i}>
          <Row left={PAYMENT_METHOD_LABELS[p.method]} right={ks(p.amount)} />
          {p.reference && <Row left={`  Ref ${p.reference}`} right="" />}
          {p.tendered && <Row left="  Tendered" right={ks(p.tendered)} />}
          {p.change && Number(p.change) > 0 && <Row left="  Change" right={ks(p.change)} bold />}
        </div>
      ))}
      {sale.note && <p className="mt-1">Note: {sale.note}</p>}
      {s.receiptFooter && (
        <>
          <Rule />
          <p className="text-center whitespace-pre-line">{s.receiptFooter}</p>
        </>
      )}
      <p className="mt-2 text-center text-[8pt]">Thank you</p>
    </div>
  );
}

function Row({ left, right, bold, large }: { left: string; right: string; bold?: boolean; large?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-2 whitespace-pre-wrap", bold && "font-bold", large && "text-[11pt]")}>
      <span className="min-w-0">{left}</span>
      <span className="shrink-0 tabular-nums">{right}</span>
    </div>
  );
}

const Rule = () => <div className="my-1 border-t border-dashed border-black" />;
