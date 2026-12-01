"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";

function Redeem() {
  const params = useSearchParams();
  const { redeemLink } = useStore();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const [failed, setFailed] = React.useState(false);
  const started = React.useRef(false);

  React.useEffect(() => {
    if (started.current) return;
    started.current = true;
    redeemLink(token).then((p) => {
      if (p) router.replace(p.role === "admin" ? "/admin/" : "/portal/");
      else setFailed(true);
    });
  }, [token, redeemLink, router]);

  if (!failed) return <p className="text-muted-foreground py-16 text-center">Signing you in…</p>;
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="mb-4">This sign-in link isn&apos;t valid. Ask your DDN contact for a new one.</p>
      <Button asChild variant="outline">
        <Link href="/">Back</Link>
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
