"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SignInPage() {
  const { me } = useStore();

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

  return (
    <div className="mx-auto max-w-md py-12">
      <Card>
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>Open the personal link in the email from your DDN contact. It signs you in on this browser. No password needed.</CardDescription>
        </CardHeader>
        <CardContent className="text-sm">Lost the email, or on a new device? Ask your DDN contact to send your link again.</CardContent>
      </Card>
    </div>
  );
}
