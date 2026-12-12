"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Banknote, LayoutDashboard, Lock, LogOut, ReceiptText, WifiOff } from "lucide-react";
import type { SessionDto } from "@zawyehtoo/shared";
import { ConfirmButton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useAuth, useSignOut } from "@/lib/auth";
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
    <span className="text-muted-foreground hidden text-sm tabular-nums xl:inline">
      {new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(now)}
    </span>
  );
}

/** Store · register · cashier, connection status, and the session actions (PRD §9.2 checkout top bar). */
export function TopBar({ session, onCash, back, cartInUse }: { session: SessionDto; onCash?: () => void; back?: boolean; cartInUse?: boolean }) {
  const online = useOnline();
  const { me, can } = useAuth();
  const signOut = useSignOut();
  const signOutLabel = (
    <>
      <LogOut /> <span className="sr-only lg:not-sr-only">Sign out</span>
    </>
  );
  const timeZone = me?.stores.find((s) => s.id === session.store.id)?.timezone ?? "Asia/Yangon";
  return (
    <>
      <header className="bg-background flex h-14 items-center gap-3 border-b px-3 md:px-4">
        {back && (
          <Button variant="ghost" size="sm" asChild>
            <Link href="/pos">
              <ArrowLeft /> Checkout
            </Link>
          </Button>
        )}
        <p className="flex min-w-0 items-center gap-2 text-sm" title={`${session.store.code} · ${session.register.name} · ${session.openedBy.name}`}>
          <span className="truncate font-semibold">
            {session.store.code} · {session.register.name}
          </span>
          <span className="text-muted-foreground hidden truncate sm:inline">{session.openedBy.name}</span>
        </p>
        <span className={cn("flex shrink-0 items-center gap-1.5 text-xs font-medium", online ? "text-muted-foreground" : "text-destructive")}>
          <span className={cn("size-2 rounded-full", online ? "bg-green-600" : "bg-destructive")} />
          {online ? "Online" : "Offline"}
        </span>
        <Clock timeZone={timeZone} />
        <nav className="ml-auto flex shrink-0 gap-1">
          {onCash && can("cash.movement") && (
            <Button variant="ghost" size="sm" onClick={onCash} title="Cash in/out">
              <Banknote /> <span className="sr-only lg:not-sr-only">Cash in/out</span>
            </Button>
          )}
          <Button variant="ghost" size="sm" asChild>
            <Link href="/pos/sales" title="Recent sales">
              <ReceiptText /> <span className="sr-only lg:not-sr-only">Recent sales</span>
            </Link>
          </Button>
          {can("register.close") && (
            <Button variant="ghost" size="sm" asChild>
              <Link href="/pos/close" title="Close register">
                <Lock /> <span className="sr-only lg:not-sr-only">Close register</span>
              </Link>
            </Button>
          )}
          <Button variant="ghost" size="sm" asChild>
            <Link href="/" aria-label="Back to admin" title="Back to admin">
              <LayoutDashboard />
            </Link>
          </Button>
          {/* The register stays open and the cart stays saved on this till for when they sign back in. */}
          {cartInUse ? (
            <ConfirmButton
              variant="ghost"
              size="sm"
              title="Sign out?"
              description="Your cart stays on this till for when you sign back in."
              confirmLabel="Sign out"
              onConfirm={signOut}
            >
              {signOutLabel}
            </ConfirmButton>
          ) : (
            <Button variant="ghost" size="sm" onClick={signOut} title="Sign out">
              {signOutLabel}
            </Button>
          )}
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
