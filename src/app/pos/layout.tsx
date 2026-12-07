"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth";

/** Full-screen POS: no admin sidebar. Signed-in users with POS access only. */
export default function PosLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { me, loading, can } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!me) router.replace("/login");
    else if (me.user.mustChangePassword) router.replace("/change-password");
  }, [loading, me, router]);

  if (loading || !me || me.user.mustChangePassword) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Loader2 className="text-muted-foreground animate-spin" aria-label="Loading" />
      </div>
    );
  }
  if (!can("pos.access") || !can("register.open")) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-2 p-6 text-center">
        <p className="font-medium">You don’t have access to the POS.</p>
        <Link className="text-sm underline" href="/">
          Back to the dashboard
        </Link>
      </div>
    );
  }
  return <div className="bg-muted min-h-svh">{children}</div>;
}
