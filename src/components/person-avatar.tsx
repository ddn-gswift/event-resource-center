"use client";

import * as React from "react";
import { getFile } from "@/lib/files";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Participant } from "@/lib/types";

/** The person's headshot from their speaker profile, or their initials until one is uploaded. */
export function PersonAvatar({ person, className }: { person: Participant; className?: string }) {
  const { state } = useStore();
  const shot = React.useMemo(() => {
    const profile = state.deliverables.find((d) => d.type === "profile" && d.participantId === person.id);
    const subs = profile?.submissions.filter((s) => s.slot === "headshot" && s.content.kind === "file") ?? [];
    return subs[subs.length - 1]?.id;
  }, [state.deliverables, person.id]);
  const [img, setImg] = React.useState<{ id: string; url: string } | null>(null);
  React.useEffect(() => {
    if (!shot) return;
    let url: string | null = null;
    let live = true;
    getFile(shot).then((b) => {
      if (!b || !live) return;
      url = URL.createObjectURL(b);
      setImg({ id: shot, url });
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [shot]);
  const initials = person.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
  const url = img && img.id === shot ? img.url : null;
  return (
    <span className={cn("bg-secondary text-secondary-foreground inline-flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full text-[0.65rem] font-semibold", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" className="size-full object-cover" /> : initials}
    </span>
  );
}
