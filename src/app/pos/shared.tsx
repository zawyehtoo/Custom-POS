"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Banknote, LayoutDashboard, Lock, ReceiptText, WifiOff } from "lucide-react";
import type { SessionDto } from "@zawyehtoo/shared";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const useCurrentSession = () =>
  useQuery({ queryKey: ["sessions", "current"], queryFn: () => api<{ session: SessionDto | null }>("/sessions/current").then((r) => r.session) });

/** navigator.onLine, kept up to date. */
export function useOnline() {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener("online", notify);
      window.addEventListener("offline", notify);
      return () => {
        window.removeEventListener("online", notify);
        window.removeEventListener("offline", notify);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

export const ks = (amount: string | number) => `${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** HH:MM in the store's timezone, updated every 20 seconds. */
function Clock({ timeZone }: { timeZone: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  return (
    <span className="text-muted-foreground hidden text-sm tabular-nums sm:inline">
      {new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(now)}
    </span>
  );
}

/** Store · register · cashier, connection status, and the session actions (PRD §9.2 checkout top bar). */
export function TopBar({ session, onCash, back }: { session: SessionDto; onCash?: () => void; back?: boolean }) {
  const online = useOnline();
  const { me, can } = useAuth();
  const timeZone = me?.stores.find((s) => s.id === session.store.id)?.timezone ?? "Asia/Yangon";
  return (
    <>
      <header className="bg-background flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2 md:px-4">
        {back ? (
          <Button variant="ghost" size="sm" asChild>
            <Link href="/pos">
              <ArrowLeft /> Checkout
            </Link>
          </Button>
        ) : (
          <span className="bg-primary text-primary-foreground rounded-md px-2 py-1 text-xs font-bold tracking-wide">POS</span>
        )}
        <span className="bg-muted rounded-full px-3 py-1 text-sm">
          <span className="font-semibold">{session.store.code}</span> · {session.register.name}
        </span>
        <span className="flex items-center gap-2 text-sm">
          <span className="bg-muted flex size-7 items-center justify-center rounded-full text-xs font-semibold">{[...session.openedBy.name][0]}</span>
          <span className="hidden sm:inline">{session.openedBy.name}</span>
        </span>
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
            online ? "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300" : "bg-destructive/10 text-destructive",
          )}
        >
          <span className={cn("size-2 rounded-full", online ? "bg-green-600" : "bg-destructive")} />
          {online ? "Online" : "Offline"}
        </span>
        <Clock timeZone={timeZone} />
        <nav className="ml-auto flex flex-wrap gap-1">
          {onCash && can("cash.movement") && (
            <Button variant="ghost" size="sm" onClick={onCash}>
              <Banknote /> <span className="sr-only md:not-sr-only">Cash in/out</span>
            </Button>
          )}
          <Button variant="ghost" size="sm" asChild>
            <Link href="/pos/sales">
              <ReceiptText /> <span className="sr-only md:not-sr-only">Recent sales</span>
            </Link>
          </Button>
          {can("register.close") && (
            <Button variant="ghost" size="sm" asChild>
              <Link href="/pos/close">
                <Lock /> <span className="sr-only md:not-sr-only">Close register</span>
              </Link>
            </Button>
          )}
          <Button variant="ghost" size="sm" asChild>
            <Link href="/" aria-label="Back to admin" title="Back to admin">
              <LayoutDashboard />
            </Link>
          </Button>
        </nav>
      </header>
      {!online && (
        <p className="bg-destructive flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white">
          <WifiOff className="size-4" /> Offline — sales can’t be completed. Your cart is saved.
        </p>
      )}
    </>
  );
}
