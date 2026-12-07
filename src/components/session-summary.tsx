import { PAYMENT_METHOD_LABELS, type ClosedSessionDto } from "@zawyehtoo/shared";
import { formatDateTime } from "@/lib/forms";
import { cn } from "@/lib/utils";

const ks = (amount: string) => `${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })} Ks`;

/** PRD §9.2 close summary: expected vs counted, then where the cash came from. On screen and in print. */
export function SessionSummaryView({ session, compact }: { session: ClosedSessionDto; compact?: boolean }) {
  const s = session.summary;
  const diff = Number(s.difference);
  const verdict = diff === 0 ? "Balanced" : diff > 0 ? "Over" : "Short";
  return (
    <div className={cn("grid gap-4 text-sm", compact && "gap-2 text-[9pt]")}>
      <div>
        <p className="font-semibold">
          {session.store.code} · {session.register.name}
        </p>
        <p className="text-muted-foreground print:text-black">
          {session.openedBy.name}: {formatDateTime(session.openedAt)} – {formatDateTime(session.closedAt)}
          {session.forceClosed && ` · force closed by ${session.closedBy.name}`}
        </p>
        {session.note && <p className="mt-1">Note: {session.note}</p>}
      </div>
      <div className={cn("grid grid-cols-3 gap-2 text-center", compact && "grid-cols-1 text-left")}>
        <Stat label="Expected" value={ks(s.expectedCash)} compact={compact} />
        <Stat label="Counted" value={ks(s.countedCash)} compact={compact} />
        <Stat
          label={verdict}
          value={`${diff > 0 ? "+" : ""}${ks(s.difference)}`}
          compact={compact}
          tone={diff === 0 ? "text-green-700 dark:text-green-400" : "text-destructive"}
        />
      </div>
      <dl className="grid gap-1">
        <Line label="Opening cash" value={ks(s.openingCash)} />
        <Line label="Cash sales" value={ks(s.cashSales)} />
        <Line label="Paid in" value={ks(s.paidIn)} />
        <Line label="Paid out" value={`−${ks(s.paidOut)}`} />
        <Line label="Sales" value={String(s.salesCount)} />
      </dl>
      {s.totalsByMethod.length > 0 && (
        <div>
          <p className="mb-1 font-medium">Totals by payment method</p>
          <dl className="grid gap-1">
            {s.totalsByMethod.map((m) => (
              <Line key={m.method} label={PAYMENT_METHOD_LABELS[m.method]} value={ks(m.amount)} />
            ))}
          </dl>
        </div>
      )}
      {session.cashMovements.length > 0 && (
        <div>
          <p className="mb-1 font-medium">Cash in / out</p>
          <ul className="grid gap-1">
            {session.cashMovements.map((m) => (
              <li key={m.id} className="flex justify-between gap-2">
                <span>
                  {m.type === "PAID_IN" ? "In" : "Out"} · {m.reason}
                </span>
                <span className="tabular-nums">
                  {m.type === "PAID_IN" ? "" : "−"}
                  {ks(m.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone, compact }: { label: string; value: string; tone?: string; compact?: boolean }) {
  return (
    <div className={cn("bg-muted rounded-md p-3 print:bg-white print:p-0", compact && "flex justify-between p-0")}>
      <p className="text-muted-foreground text-xs print:text-black">{label}</p>
      <p className={cn("text-lg font-semibold tabular-nums print:text-black", compact && "text-sm", tone)}>{value}</p>
    </div>
  );
}

const Line = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-2">
    <dt>{label}</dt>
    <dd className="tabular-nums">{value}</dd>
  </div>
);
