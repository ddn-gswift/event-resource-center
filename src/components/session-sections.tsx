"use client";

import { useStore } from "@/lib/store";
import { ItemRows } from "@/components/item-rows";
import { Badge } from "@/components/ui/badge";
import { formatTime, isOverdue } from "@/lib/rules";
import type { Session } from "@/lib/types";

/** One session: details on the left, its deck plus each speaker's items on the right. */
export function SessionSection({
  session,
  audience,
  viewerId,
  action,
}: {
  session: Session;
  audience: "admin" | "speaker";
  /** Only this speaker's own items (plus the shared deck). Admin speaker pages and the speaker's portal pass it. */
  viewerId?: string;
  action?: React.ReactNode;
}) {
  const { state } = useStore();
  const act = state.activities.find((a) => a.id === session.activityId)!;
  const speakers = session.speakerIds.map((id) => state.participants.find((p) => p.id === id)!).filter(Boolean);
  const items = state.deliverables
    .filter((d) => d.ownerId === session.id && (!d.participantId || (!viewerId && audience === "admin") || d.participantId === viewerId))
    // Deck first, then per-speaker items in speaker order.
    .sort((a, b) => {
      const rank = (d: typeof a) => (d.participantId ? 1 + session.speakerIds.indexOf(d.participantId) : 0);
      return rank(a) - rank(b) || a.dueDate.localeCompare(b.dueDate);
    });
  const overdue = items.filter((d) => isOverdue(d)).length;
  const multi = speakers.length > 1 && audience === "admin" && !viewerId;

  return (
    <section id={session.id} className="grid gap-6 py-6 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="space-y-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{act.name}</Badge>
            <span className="text-muted-foreground text-sm">
              {formatTime(session.start)} to {formatTime(session.end)}
            </span>
            {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
          </div>
          <h3 className="mt-1 text-lg font-semibold">{session.title}</h3>
          <p className="text-muted-foreground text-sm">{session.place}</p>
        </div>
        <ul className="space-y-0.5 text-sm">
          {speakers.map((p) => (
            <li key={p.id}>
              {p.name} <span className="text-muted-foreground">· {p.title}, {p.company}</span>
            </li>
          ))}
        </ul>
        {audience === "speaker" && (
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">Speaker guidelines</summary>
            <ul className="text-muted-foreground mt-2 list-disc space-y-1 pl-5">
              {act.guidelines.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          </details>
        )}
        {action}
      </div>
      <ItemRows
        items={items}
        sublabel={(d) => (multi && d.participantId ? state.participants.find((p) => p.id === d.participantId)?.name : undefined)}
      />
    </section>
  );
}
