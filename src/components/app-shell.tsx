"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/rules";

const ADMIN_NAV = [
  { href: "/admin/", label: "Deliverables" },
  { href: "/admin/schedule/", label: "Schedule" },
  { href: "/admin/sponsors/", label: "Sponsors" },
  { href: "/admin/people/", label: "People" },
  { href: "/admin/log/", label: "Activity log" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { me, state, signOut, resetDemo } = useStore();
  const pathname = usePathname();
  const router = useRouter();
  const ev = state.events[0];
  const isAdmin = me?.role === "admin";

  return (
    <div className="min-h-screen">
      <div className="bg-muted text-muted-foreground border-b px-4 py-1.5 text-center text-xs">
        Proof of concept. Mock data stored in this browser only. No emails are sent.{" "}
        <button
          className="underline underline-offset-2"
          onClick={() => {
            if (confirm("Reset all demo data back to the SC26 sample?")) {
              resetDemo();
              router.push(isAdmin ? "/admin/" : me ? "/portal/" : "/");
            }
          }}
        >
          Reset demo data
        </button>
      </div>
      <header className="border-b">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href={me ? (isAdmin ? "/admin/" : "/portal/") : "/"} className="flex flex-col leading-tight">
            <span className="font-semibold">DDN Event Resource Center</span>
            <span className="text-muted-foreground text-xs">
              {ev.name} · {formatDate(ev.startDate, { month: "short", day: "numeric" })} to {formatDate(ev.endDate, { month: "short", day: "numeric", year: "numeric" })}
            </span>
          </Link>
          {isAdmin && (
            <nav className="flex flex-wrap items-center gap-1">
              {ADMIN_NAV.map((n) => {
                const active = n.href === "/admin/" ? pathname === "/admin/" || pathname === "/admin" : pathname.startsWith(n.href.replace(/\/$/, ""));
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    className={cn("rounded-md px-3 py-1.5 text-sm", active ? "bg-secondary font-medium" : "text-muted-foreground hover:text-foreground")}
                  >
                    {n.label}
                  </Link>
                );
              })}
            </nav>
          )}
          <div className="ml-auto flex items-center gap-3">
            {me && (
              <>
                <span className="text-right text-sm leading-tight">
                  {me.name}
                  <span className="text-muted-foreground block text-xs">{me.role === "admin" ? "Admin" : me.company}</span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    signOut();
                    router.push("/");
                  }}
                >
                  Sign out
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
    </div>
  );
}

/** Gate a page by role. Renders a sign-in prompt instead of redirecting, which keeps static export simple. */
export function RequireRole({ role, children }: { role?: "admin"; children: React.ReactNode }) {
  const { me } = useStore();
  if (!me) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="mb-4">You need to sign in to see this page.</p>
        <Button asChild>
          <Link href="/">Go to sign in</Link>
        </Button>
      </div>
    );
  }
  if (role === "admin" && me.role !== "admin") {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="mb-4">This page is for DDN admins.</p>
        <Button asChild>
          <Link href="/portal/">Go to your page</Link>
        </Button>
      </div>
    );
  }
  return <>{children}</>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-muted-foreground mt-1 text-sm">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
