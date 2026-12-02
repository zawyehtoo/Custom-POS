"use client";

import Link from "next/link";
import { Building2, CreditCard, MonitorSmartphone, Users } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";

// Dashboard metrics arrive in Milestone 6; until then Home points to the setup steps.
const STEPS = [
  { href: "/stores", title: "Stores", text: "Check store details and receipt text.", icon: Building2, permission: "store.view" },
  { href: "/stores", title: "Registers", text: "Add a register for each checkout counter.", icon: MonitorSmartphone, permission: "register.manage" },
  { href: "/employees", title: "Employees", text: "Create accounts for cashiers and managers.", icon: Users, permission: "user.create" },
  { href: "/settings", title: "Payment methods", text: "Turn on the payment methods you accept.", icon: CreditCard, permission: "settings.update" },
] as const;

export default function HomePage() {
  const { me, can } = useAuth();
  const steps = STEPS.filter((s) => can(s.permission));
  return (
    <>
      <PageHeader title={`Welcome, ${me!.user.name}`} description={me!.organization.name} />
      {steps.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {steps.map(({ href, title, text, icon: Icon }) => (
            <Link key={title} href={href} className="focus-visible:ring-ring rounded-xl focus-visible:ring-2 focus-visible:outline-none">
              <Card className="hover:bg-muted/50 h-full transition-colors">
                <CardHeader>
                  <Icon className="text-muted-foreground mb-2 size-5" />
                  <CardTitle>{title}</CardTitle>
                  <CardDescription>{text}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
