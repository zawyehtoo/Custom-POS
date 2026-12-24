"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Award, BarChart3, Building2, ClipboardClock, Contact, History, Home, KeyRound, Loader2, LogOut, Menu, Package, ReceiptText, ScrollText, Settings, ShieldCheck, ShoppingCart, Tags, Users, Warehouse } from "lucide-react";
import type { PermissionKey } from "@zawyehtoo/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth, useSignOut } from "@/lib/auth";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: typeof Home; permission?: PermissionKey[]; orgWide?: boolean }[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/pos", label: "POS", icon: ShoppingCart, permission: ["pos.access"] },
  { href: "/stores", label: "Stores", icon: Building2, permission: ["store.view"] },
  { href: "/products", label: "Products", icon: Package, permission: ["product.view"] },
  { href: "/categories", label: "Categories", icon: Tags, permission: ["product.view"] },
  { href: "/brands", label: "Brands", icon: Award, permission: ["product.view"] },
  { href: "/inventory", label: "Inventory", icon: Warehouse, permission: ["inventory.view"] },
  { href: "/inventory/movements", label: "Stock movements", icon: History, permission: ["inventory.view"] },
  { href: "/sales", label: "Sales", icon: ReceiptText, permission: ["sale.view"] },
  { href: "/customers", label: "Customers", icon: Contact, permission: ["customer.view"] },
  { href: "/reports", label: "Reports", icon: BarChart3, permission: ["report.view"] },
  { href: "/sessions", label: "Register sessions", icon: ClipboardClock, permission: ["register.view_history"] },
  { href: "/employees", label: "Employees", icon: Users, permission: ["user.view"] },
  { href: "/roles", label: "Roles", icon: ShieldCheck, permission: ["user.view", "role.manage"] },
  // Entries span every store, so the API only serves organization-wide holders.
  { href: "/audit-logs", label: "Audit log", icon: ScrollText, permission: ["audit.view"], orgWide: true },
  { href: "/settings", label: "Settings", icon: Settings, permission: ["organization.view", "settings.update"] },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { me, loading, can, canIn } = useAuth();
  const signOut = useSignOut();
  const [menuOpen, setMenuOpen] = useState(false);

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

  const items = NAV.filter((i) => !i.permission || i.permission.some((p) => (i.orgWide ? canIn(p) : can(p))));
  // The longest matching link wins, so /inventory/movements doesn't also light up /inventory.
  const active = items
    .map((i) => i.href)
    .filter((href) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];
  const isActive = (href: string) => href === active;

  return (
    <div className="min-h-svh md:grid md:grid-cols-[15rem_1fr] print:block">
      <aside
        className={cn(
          "bg-background fixed inset-y-0 left-0 z-40 w-60 border-r p-4 transition-transform md:static md:translate-x-0 print:hidden",
          menuOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <p className="mb-1 px-2 text-lg font-semibold tracking-tight">RetailPOS</p>
        <p className="text-muted-foreground mb-6 truncate px-2 text-sm">{me.organization.name}</p>
        <nav className="grid gap-1" aria-label="Main">
          {items.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMenuOpen(false)}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                "hover:bg-muted flex items-center gap-3 rounded-md px-2 py-2 text-sm",
                isActive(href) && "bg-muted font-medium",
              )}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      {menuOpen && <div className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={() => setMenuOpen(false)} />}

      <div className="min-w-0">
        <header className="bg-background flex h-14 items-center justify-between border-b px-4 print:hidden">
          <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <Menu />
          </Button>
          <div className="ml-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost">{me.user.name}</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-muted-foreground truncate font-normal">
                  {me.user.email ?? me.user.username ?? me.user.phone}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => router.push("/change-password")}>
                  <KeyRound /> Change password
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={signOut}>
                  <LogOut /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="mx-auto max-w-6xl p-4 md:p-8 print:max-w-none print:p-0">{children}</main>
      </div>
    </div>
  );
}
