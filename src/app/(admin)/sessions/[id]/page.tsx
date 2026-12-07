"use client";

import { use, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import type { ClosedSessionDto, SessionDto } from "@zawyehtoo/shared";
import { ErrorState, Field, LoadingRows, PageHeader } from "@/components/common";
import { SessionSummaryView } from "@/components/session-summary";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, formatKs } from "@/lib/forms";

export default function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { canIn } = useAuth();
  const session = useQuery({ queryKey: ["sessions", id], queryFn: () => api<SessionDto | ClosedSessionDto>(`/sessions/${id}`) });

  if (session.isPending) return <LoadingRows rows={6} />;
  if (session.isError) return <ErrorState error={session.error} onRetry={() => session.refetch()} />;
  const s = session.data;
  return (
    <>
      <PageHeader title={`${s.store.code} · ${s.register.name}`} description={`Opened by ${s.openedBy.name} on ${formatDateTime(s.openedAt)} with ${formatKs(s.openingCash)}`} />
      <div className="grid max-w-xl gap-6">
        {"summary" in s ? (
          <Card>
            <CardContent>
              <SessionSummaryView session={s} />
            </CardContent>
          </Card>
        ) : canIn("register.force_close", s.store.id) ? (
          <ForceClose session={s} />
        ) : (
          <Card>
            <CardContent>Still open. The cashier closes it from the POS.</CardContent>
          </Card>
        )}
      </div>
    </>
  );
}

/** PRD §5.5: a manager closes a session left open, entering the counted cash. Audited. */
function ForceClose({ session }: { session: SessionDto }) {
  const queryClient = useQueryClient();
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Force close</CardTitle>
        <CardDescription>For a session left open, e.g. at the end of a shift. {session.openedBy.name} won’t be able to sell on it afterwards.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!/^\d{1,16}(\.\d{1,2})?$/.test(counted.trim())) return setError("Enter the cash counted in the drawer");
            if (!note.trim()) return setError("Add a note saying why");
            setPending(true);
            try {
              await api(`/sessions/${session.id}/force-close`, { method: "POST", body: { countedCash: counted.trim(), note } });
              await queryClient.invalidateQueries({ queryKey: ["sessions"] });
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              setPending(false);
            }
          }}
        >
          <Field label="Counted cash (Ks)" htmlFor="fc-counted">
            <Input id="fc-counted" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} />
          </Field>
          <Field label="Note" htmlFor="fc-note" error={error}>
            <Textarea id="fc-note" rows={2} placeholder="e.g. Cashier went home without closing" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <Button type="submit" variant="destructive" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Force close
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
