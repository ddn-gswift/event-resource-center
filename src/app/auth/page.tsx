"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";

function Redeem() {
  const params = useSearchParams();
  const { state, redeemLink } = useStore();
  const router = useRouter();
  const token = params.get("token") ?? "";
  // Decide validity once, on arrival: redeeming removes the link from state.
  const [valid] = React.useState(() => state.links.some((l) => l.token === token));
  const done = React.useRef(false);

  React.useEffect(() => {
    if (!valid || done.current) return;
    done.current = true;
    const p = redeemLink(token);
    if (p) router.replace(p.role === "admin" ? "/admin/" : "/portal/");
  }, [valid, token, redeemLink, router]);

  if (valid) return <p className="text-muted-foreground py-16 text-center">Signing you in…</p>;
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="mb-4">This sign-in link isn&apos;t valid. Request a fresh one.</p>
      <Button asChild>
        <Link href="/">Go to sign in</Link>
      </Button>
    </div>
  );
}

export default function AuthPage() {
  return (
    <React.Suspense fallback={<p className="text-muted-foreground py-16 text-center">Signing you in…</p>}>
      <Redeem />
    </React.Suspense>
  );
}
