"use client";

import { speakerPackageFor } from "@/lib/generate";
import { activityOf, useStore } from "@/lib/store";
import { ItemRows } from "@/components/item-rows";
import { Included, SpeakerGuidelinesButton } from "@/components/included";
import { Badge } from "@/components/ui/badge";
import { LockIcon } from "lucide-react";
import { tzAbbrev, formatDate, formatTime, isOverdue, isPopUnlocked } from "@/lib/rules";
import { cn } from "@/lib/utils";
import type { Session } from "@/lib/types";

/** One session: when and where, what the speaker gets, then their tasks. */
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
  const { state, updateSession } = useStore();
  const ev = state.events[0];
  const act = state.experiences.find((a) => a.id === session.experienceId)!;
  const pk = speakerPackageFor(state, session.experienceId);
  const speakers = session.speakerIds.map((id) => state.participants.find((p) => p.id === id)!).filter(Boolean);
  const items = state.deliverables
    .filter((d) => d.ownerId === session.id && (!d.participantId || (!viewerId && audience === "admin") || d.participantId === viewerId))
    // Per-speaker items first, then the presentation.
    .sort((a, b) => {
      const rank = (d: typeof a) => (d.participantId ? session.speakerIds.indexOf(d.participantId) : 99);
      return rank(a) - rank(b) || a.dueDate.localeCompare(b.dueDate);
    });
  const tasks = items.filter((d) => d.type !== "pop_report");
  const pop = items.filter((d) => d.type === "pop_report");
  const popGreyed = audience === "speaker" && !isPopUnlocked(ev);
  const overdue = items.filter((d) => isOverdue(d)).length;
  const multi = speakers.length > 1 && audience === "admin" && !viewerId;

  return (
    <section id={session.id} className="space-y-4 py-6 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{act.name}</Badge>
            <span className="text-muted-foreground text-sm">
              {formatDate(session.date)} · {formatTime(session.start)} to {formatTime(session.end)} {tzAbbrev(ev.timeZone, session.date)} · {session.place}
            </span>
            <span className="text-muted-foreground w-full text-xs">
              {activityOf(state, act)?.name}, {activityOf(state, act)?.venueName}, {activityOf(state, act)?.venueAddress}
            </span>
            {audience === "admin" && overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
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
        <div className="flex flex-wrap items-center gap-2">
          {audience === "admin" && (
            <label className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm">
              <input type="checkbox" checked={!!session.requiresPop} onChange={(e) => updateSession(session.id, { requiresPop: e.target.checked })} />
              Requires POP
            </label>
          )}
          <SpeakerGuidelinesButton activity={act} />
          {action}
        </div>
      </div>
      <Included items={pk?.particulars ?? []} />
      <div>
        <h3 className="mb-2 text-sm font-semibold tracking-wide uppercase">{audience === "speaker" ? "Your tasks" : "Tasks"}</h3>
        <ItemRows
          actionable={audience === "speaker"}
          items={tasks}
          sublabel={(d) => (multi && d.participantId ? state.participants.find((p) => p.id === d.participantId)?.name : undefined)}
        />
      </div>
      {pop.length > 0 && (
        <div className={cn(popGreyed && "pointer-events-none opacity-60")} aria-disabled={popGreyed}>
          <p className="text-muted-foreground mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
            {!isPopUnlocked(ev) && <LockIcon className="size-3.5" />}
            Proof of performance
            {!isPopUnlocked(ev) && <span className="font-normal normal-case">{audience === "speaker" ? `· opens after the show ends on ${formatDate(ev.endDate)}` : "· upload any time, the speaker sees it once the event wraps"}</span>}
          </p>
          <ItemRows items={popGreyed ? pop.map((d) => ({ ...d, status: "not_started" as const, submissions: [] })) : pop} />
        </div>
      )}
    </section>
  );
}
