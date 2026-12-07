"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Printer } from "lucide-react";
import type { ClosedSessionDto } from "@zawyehtoo/shared";
import { EmptyState, Field, LoadingRows } from "@/components/common";
import { PrintArea, printNow } from "@/components/print-area";
import { SessionSummaryView } from "@/components/session-summary";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api";
import { TopBar, useCurrentSession } from "../shared";

/** PRD §9.2 close register: blind count first, then the summary. */
export default function CloseRegisterPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const current = useCurrentSession();
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [closed, setClosed] = useState<ClosedSessionDto | null>(null);

  if (closed) {
    return (
      <div className="mx-auto grid max-w-xl gap-4 p-4 md:p-8">
        <Card>
          <CardHeader>
            <CardTitle>Register closed</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6">
            <SessionSummaryView session={closed} />
            <div className="flex gap-2">
              <Button variant="outline" className="h-12" onClick={printNow}>
                <Printer /> Print summary
              </Button>
              <Button
                className="h-12 flex-1"
                onClick={async () => {
                  await queryClient.invalidateQueries({ queryKey: ["sessions", "current"] });
                  router.push("/pos");
                }}
              >
                Done
              </Button>
            </div>
          </CardContent>
        </Card>
        <PrintArea>
          <div className="w-[80mm] p-[4mm]">
            <SessionSummaryView session={closed} compact />
          </div>
        </PrintArea>
      </div>
    );
  }
  if (current.isPending) return <LoadingRows rows={4} />;
  const session = current.data;
  if (!session) return <EmptyState title="No register open" />;

  return (
    <div className="flex min-h-svh flex-col">
      <TopBar session={session} back />
      <div className="mx-auto grid w-full max-w-md gap-4 p-4 md:p-8">
        <Card>
          <CardHeader>
            <CardTitle>Close {session.register.name}</CardTitle>
            <CardDescription>Count the cash in the drawer and enter the total. You’ll see the expected amount after closing.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-4"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!/^\d{1,16}(\.\d{1,2})?$/.test(counted.trim())) return setError("Enter the cash you counted, e.g. 152000");
                setPending(true);
                try {
                  setClosed(await api<ClosedSessionDto>(`/sessions/${session.id}/close`, { method: "POST", body: { countedCash: counted.trim(), note } }));
                } catch (err) {
                  setError(errorMessage(err));
                } finally {
                  setPending(false);
                }
              }}
            >
              <Field label="Counted cash (Ks)" htmlFor="counted" error={error}>
                <Input id="counted" inputMode="decimal" autoFocus value={counted} onChange={(e) => setCounted(e.target.value)} className="h-12 text-lg" />
              </Field>
              <Field label="Note" htmlFor="close-note" hint="Optional">
                <Textarea id="close-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <Button type="submit" className="h-12" disabled={pending || !counted.trim()}>
                {pending && <Loader2 className="animate-spin" />}
                Close register
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
