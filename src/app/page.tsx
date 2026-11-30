"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";

export default function SignInPage() {
  const { state, me, signInWithEmail, signInAs } = useStore();
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState<{ email: string; token: string } | null>(null);
  const [error, setError] = React.useState("");

  if (me) {
    return (
      <div className="mx-auto max-w-md py-12 text-center">
        <p className="mb-4">Signed in as {me.name}.</p>
        <Button asChild>
          <Link href={me.role === "admin" ? "/admin/" : "/portal/"}>Continue</Link>
        </Button>
      </div>
    );
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const r = signInWithEmail(email);
    if ("error" in r) setError(r.error);
    else setSent({ email, token: r.token });
  };

  const pick = (id: string) => {
    signInAs(id);
    const p = state.participants.find((x) => x.id === id)!;
    router.push(p.role === "admin" ? "/admin/" : "/portal/");
  };

  const groups: { label: string; ids: string[] }[] = [
    { label: "Admins", ids: state.participants.filter((p) => p.role === "admin").map((p) => p.id) },
    { label: "Speakers", ids: state.participants.filter((p) => p.role === "speaker").map((p) => p.id) },
    { label: "Sponsor contacts", ids: state.participants.filter((p) => p.role === "sponsor_contact").map((p) => p.id) },
  ];

  return (
    <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-[1fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>Enter the email your DDN contact invited. We&apos;ll email you a sign-in link. No password needed.</CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <div className="space-y-4">
              <Alert>
                <AlertTitle>Check your email</AlertTitle>
                <AlertDescription>We sent a sign-in link to {sent.email}. It works once.</AlertDescription>
              </Alert>
              <div className="rounded-md border border-dashed p-3 text-sm">
                <p className="text-muted-foreground mb-2">Demo only: email is not connected yet, so here is the link that would arrive.</p>
                <Button asChild size="sm">
                  <Link href={`/auth/?token=${sent.token}`}>Open sign-in link</Link>
                </Button>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSent(null)}>
                Use a different email
              </Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
              </div>
              {error && <p className="text-destructive text-sm">{error}</p>}
              <Button type="submit" className="w-full">
                Email me a sign-in link
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Demo accounts</CardTitle>
          <CardDescription>Skip the email step and sign in as anyone in the sample data.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {groups.map((g, i) => (
            <div key={g.label}>
              {i > 0 && <Separator className="mb-4" />}
              <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">{g.label}</p>
              <div className="flex flex-col gap-1">
                {g.ids.map((id) => {
                  const p = state.participants.find((x) => x.id === id)!;
                  return (
                    <button key={id} onClick={() => pick(id)} className="hover:bg-muted flex items-baseline justify-between rounded-md px-2 py-1.5 text-left text-sm">
                      <span>{p.name}</span>
                      <span className="text-muted-foreground text-xs">{p.role === "admin" ? p.title : p.company}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
