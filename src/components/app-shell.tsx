"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/rules";

const ADMIN_NAV = [
  {
    href: "/admin/",
    label: "Agenda",
    match: ["/admin", "/admin/sponsor", "/admin/speaker"],
  },
  { href: "/admin/items/", label: "All items", match: ["/admin/items"] },
  { href: "/admin/settings/", label: "Setup", match: ["/admin/settings"] },
];

/** Temporary: lets Alex Morgan see the app as any role. Remove before real use. */
function ViewSwitcher() {
  const { state, me, switchTo } = useStore();
  const router = useRouter();
  const groups: { label: string; role: string }[] = [
    { label: "Admins", role: "admin" },
    { label: "Speakers", role: "speaker" },
    { label: "Sponsor contacts", role: "sponsor_contact" },
  ];
  return (
    <label className="flex min-w-0 items-center gap-2 rounded-md border border-dashed border-amber-400 bg-amber-50 px-2 py-1 text-xs text-amber-900">
      <span className="font-medium whitespace-nowrap">View as</span>
      <select
        aria-label="View as"
        className="max-w-36 min-w-0 bg-transparent text-xs outline-none sm:max-w-56"
        value={me?.id}
        onChange={(e) => {
          const p = state.participants.find((x) => x.id === e.target.value)!;
          switchTo(p.id);
          router.push(p.role === "admin" ? "/admin/" : "/portal/");
        }}
      >
        {groups.map((g) => (
          <optgroup key={g.role} label={g.label}>
            {state.participants
              .filter((p) => p.role === g.role)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.role === "admin" ? p.title : p.company})
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    me,
    state,
    signOut,
    resetDemo,
    canSwitch,
    canReset,
    saveError,
    reload,
  } = useStore();
  const pathname = usePathname();
  const router = useRouter();
  const ev = state.events[0];
  const isAdmin = me?.role === "admin";

  return (
    <div className="min-h-screen">
      <div className="bg-muted text-muted-foreground border-b px-4 py-1.5 text-center text-xs">
        Proof of concept. Everyone testing shares this data. No emails are sent.
        {canReset && (
          <>
            {" "}
            <button
              className="underline underline-offset-2"
              onClick={async () => {
                if (
                  confirm(
                    "Reset all data back to the SC26 sample for everyone? Uploads and changes are lost. Sign-in links keep working.",
                  )
                ) {
                  await resetDemo();
                  router.push("/admin/");
                }
              }}
            >
              Reset demo data
            </button>
          </>
        )}
      </div>
      {saveError && (
        <div className="bg-destructive/10 text-destructive flex flex-wrap items-center justify-center gap-3 border-b px-4 py-2 text-center text-sm">
          {saveError}
          <button
            className="font-semibold underline underline-offset-2"
            onClick={() => reload()}
          >
            Reload
          </button>
        </div>
      )}
      <header className="bg-brand-deep text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link
            href={me ? (isAdmin ? "/admin/" : "/portal/") : "/"}
            className="flex items-center gap-3 leading-tight"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/brand/ddn-vortex-fc.png`}
              alt="DDN"
              className="size-9"
            />
            <span className="flex flex-col">
              <span className="font-semibold">DDN Event Resource Center</span>
              {ev && (
                <span className="text-xs text-white/70">
                  {ev.name} ·{" "}
                  {formatDate(ev.startDate, { month: "short", day: "numeric" })}{" "}
                  to{" "}
                  {formatDate(ev.endDate, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              )}
            </span>
          </Link>
          {isAdmin && (
            <nav className="flex flex-wrap items-center gap-1">
              {ADMIN_NAV.map((n) => {
                const path = pathname.replace(/\/$/, "");
                const active = n.match.includes(path);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-sm",
                      active
                        ? "bg-white/12 font-semibold text-white shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)] ring-1 ring-white/15"
                        : "text-white/70 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    {n.label}
                  </Link>
                );
              })}
            </nav>
          )}
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-3">
            {canSwitch && <ViewSwitcher />}
            {me && (
              <>
                <span className="hidden text-right text-sm leading-tight sm:block">
                  {me.name}
                  <span className="block text-xs text-white/70">
                    {me.role === "admin" ? "Admin" : me.company}
                  </span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
                  onClick={async () => {
                    await signOut();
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
export function RequireRole({
  role,
  children,
}: {
  role?: "admin";
  children: React.ReactNode;
}) {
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

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold">{title}</h1>
        {description && (
          <p className="text-muted-foreground mt-1 text-sm">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
