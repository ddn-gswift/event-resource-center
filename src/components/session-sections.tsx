"use client";

import { speakerPackageFor } from "@/lib/generate";
import { useStore } from "@/lib/store";
import { ItemRows } from "@/components/item-rows";
import { Included, SpeakerGuidelinesButton } from "@/components/included";
import { Badge } from "@/components/ui/badge";
import { formatTime, isOverdue } from "@/lib/rules";
import type { Session } from "@/lib/types";

/** One session: when and where, what the speaker gets, then what they owe us. */
export function SessionSection({
  session,
  audience,
  viewerId,
  action,
}: {
  session: Session;
  audience: "admin" | "speaker";
  /** Only this speaker's own items (plus the shared presentation). */
  viewerId?: string;
  action?: React.ReactNode;
}) {
  const { state } = useStore();
  const act = state.activities.find((a) => a.id === session.activityId)!;
  const pk = speakerPackageFor(state, session.activityId);
  const speakers = session.speakerIds.map((id) => state.participants.find((p) => p.id === id)!).filter(Boolean);
  const items = state.deliverables
    .filter((d) => d.ownerId === session.id && (!d.participantId || (!viewerId && audience === "admin") || d.participantId === viewerId))
    // Per-speaker items first, then the presentation.
    .sort((a, b) => {
      const rank = (d: typeof a) => (d.participantId ? session.speakerIds.indexOf(d.participantId) : 99);
      return rank(a) - rank(b) || a.dueDate.localeCompare(b.dueDate);
    });
  const overdue = items.filter((d) => isOverdue(d)).length;
  const multi = speakers.length > 1 && audience === "admin" && !viewerId;

  return (
    <section id={session.id} className="space-y-4 py-6 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{act.name}</Badge>
            <span className="text-muted-foreground text-sm">
              {formatTime(session.start)} to {formatTime(session.end)} · {session.place}
            </span>
            {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
          </div>
          <h3 className="text-xl font-semibold">{session.title}</h3>
          <p className="text-sm">
            {speakers.map((p, i) => (
              <span key={p.id}>
                {i > 0 && ", "}
                {p.name} <span className="text-muted-foreground">({p.title}, {p.company})</span>
              </span>
            ))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SpeakerGuidelinesButton activity={act} />
          {action}
        </div>
      </div>
      <Included items={pk?.particulars ?? []} />
      <div>
        <p className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">{audience === "speaker" ? "What we need from you" : "What they owe us"}</p>
        <ItemRows
          items={items}
          sublabel={(d) => (multi && d.participantId ? state.participants.find((p) => p.id === d.participantId)?.name : undefined)}
        />
      </div>
    </section>
  );
}
