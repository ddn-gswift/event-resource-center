"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { sponsorshipName, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { SessionDialog, type Draft } from "@/components/session-dialog";
import { AddSponsorship } from "@/components/add-sponsorship";
import { PersonAvatar } from "@/components/person-avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDate, formatTime, isDone, isOverdue, tzAbbrev } from "@/lib/rules";
import { cn } from "@/lib/utils";
import type { Experience, Session } from "@/lib/types";

type View = "all" | "speakers" | "sponsors";

/**
 * The run of show, and the place to work from. Each day, grouped by venue, then by activity.
 * An activity shows its hours that day, the sponsors in it and its sessions.
 */
function Agenda() {
  const store = useStore();
  const { state } = store;
  const ev = state.events[0];
  const [view, setView] = React.useState<View>("all");
  const [editing, setEditing] = React.useState<Session | null>(null);
  const [addingSession, setAddingSession] = React.useState(false);
  const [addingSponsor, setAddingSponsor] = React.useState(false);

  const show = (a: Experience) => view === "all" || (view === "speakers" ? a.usedBy === "Speakers" : a.usedBy === "Sponsors");
  const days = [...new Set([...state.experiences.flatMap((a) => a.schedule.map((b) => b.date)), ...state.sessions.map((s) => s.date)])].sort();

  const firstSpeakerActivity = state.experiences.find((a) => a.usedBy === "Speakers");
  const blank: Draft = React.useMemo(
    () => ({ title: "", experienceId: firstSpeakerActivity?.id ?? "", date: firstSpeakerActivity?.schedule[0]?.date ?? ev.startDate, start: "10:00", end: "10:20", place: "", speakerIds: [] }),
    [ev.startDate, firstSpeakerActivity]
  );
  const editInitial = React.useMemo<Draft>(
    () =>
      editing
        ? { title: editing.title, experienceId: editing.experienceId, date: editing.date, start: editing.start, end: editing.end, place: editing.place, speakerIds: editing.speakerIds, requiresPop: editing.requiresPop }
        : blank,
    [editing, blank]
  );

  const views: { key: View; label: string }[] = [
    { key: "all", label: "Everything" },
    { key: "sponsors", label: "Sponsorships" },
    { key: "speakers", label: "Sessions" },
  ];

  return (
    <>
      <PageHeader
        title="Agenda"
        description={`Times in ${tzAbbrev(ev.timeZone, ev.startDate)}`}
        actions={
          <>
            <Button onClick={() => setAddingSponsor(true)}>
              <PlusIcon /> Add sponsorship
            </Button>
            <Button onClick={() => setAddingSession(true)}>
              <PlusIcon /> Add session
            </Button>
          </>
        }
      />
      <div className="bg-muted mb-6 inline-flex rounded-lg p-1" role="tablist" aria-label="Show">
        {views.map((v) => (
          <button
            key={v.key}
            role="tab"
            aria-selected={view === v.key}
            onClick={() => setView(v.key)}
            className={cn("rounded-md px-3 py-1 text-sm", view === v.key ? "bg-background font-medium shadow-sm" : "text-muted-foreground")}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="space-y-10">
        {days.map((day) => {
          const acts = state.experiences
            .filter(show)
            .filter((a) => a.schedule.some((b) => b.date === day) || state.sessions.some((s) => s.experienceId === a.id && s.date === day));
          if (acts.length === 0) return null;
          const startOf = (a: Experience) => a.schedule.filter((b) => b.date === day).map((b) => b.start).sort()[0] ?? "99:99";
          // Group by activity (DDN Booth, Convergence), earliest first.
          const groups = [...new Set(acts.map((a) => a.activityId))].sort((x, y) => {
            const sx = acts.filter((a) => a.activityId === x).map(startOf).sort()[0];
            const sy = acts.filter((a) => a.activityId === y).map(startOf).sort()[0];
            return sx.localeCompare(sy);
          });
          return (
            <section key={day} className="space-y-5">
              <h2 className="border-brand border-l-4 pl-3 text-2xl font-bold">{formatDate(day, { weekday: "long", month: "long", day: "numeric" })}</h2>
              {groups.map((gid) => {
                const g = state.activities.find((x) => x.id === gid);
                return (
                  <div key={gid} className="space-y-3">
                    <div>
                      <h3 className="text-brand text-sm font-bold tracking-wide uppercase">{g?.name ?? "Other"}</h3>
                      {g && (
                        <p className="text-muted-foreground text-xs">
                          {g.venueName} · {g.venueAddress}
                        </p>
                      )}
                    </div>
                    {acts
                      .filter((a) => a.activityId === gid)
                      .sort((a, b) => startOf(a).localeCompare(startOf(b)))
                      .map((a) => (
                        <ActivityCard key={a.id} a={a} day={day} onEditSession={setEditing} />
                      ))}
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>

      <SessionDialog
        title="Edit session"
        open={!!editing}
        onOpenChange={(v) => !v && setEditing(null)}
        initial={editInitial}
        sessionId={editing?.id}
        onSave={(d) => editing && store.updateSession(editing.id, d)}
      />
      <SessionDialog title="Add session" open={addingSession} onOpenChange={setAddingSession} initial={blank} onSave={(d) => store.addSession(d)} />
      <AddSponsorship open={addingSponsor} onOpenChange={setAddingSponsor} />
    </>
  );
}

function ActivityCard({ a, day, onEditSession }: { a: Experience; day: string; onEditSession: (s: Session) => void }) {
  const { state } = useStore();
  const router = useRouter();
  const hours = a.schedule
    .filter((b) => b.date === day)
    .map((b) => `${formatTime(b.start)} to ${formatTime(b.end)}${b.label ? ` (${b.label})` : ""}`)
    .join(", ");
  // Packages sold by the day only show on their day.
  const sponsorships = state.sponsorships.filter((s) => s.experienceId === a.id && (!s.date || s.date === day)).sort((x, y) => Number(!!y.priority) - Number(!!x.priority));
  const sessions = state.sessions.filter((s) => s.experienceId === a.id && s.date === day).sort((x, y) => x.start.localeCompare(y.start));
  const row = "hover:bg-muted/50 grid cursor-pointer items-center gap-x-4 gap-y-0.5 px-5 py-2.5 text-sm sm:grid-cols-[9rem_minmax(0,1.6fr)_minmax(0,1fr)_8rem]";
  // Links inside a row (a speaker's name) go to their own page, not the row's.
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <Card className="gap-0 py-0">
      <div className="bg-sand/50 flex flex-wrap items-baseline justify-between gap-2 rounded-t-xl px-5 py-3">
        <div>
          <h4 className="text-base font-semibold">{a.name}</h4>
          <p className="text-muted-foreground text-xs">{a.place}</p>
        </div>
        <span className="text-sm font-medium">{hours}</span>
      </div>
      {(sponsorships.length > 0 || sessions.length > 0) && (
        <ol className="divide-y border-t">
          {sponsorships.map((sh) => {
            const pk = state.packages.find((p) => p.id === sh.packageId);
            // This package's own tasks. Brand files belong to the sponsor as a whole.
            const items = state.deliverables.filter((d) => d.ownerId === sh.id && !d.sponsorLevel);
            const done = items.filter(isDone).length;
            const overdue = items.filter((d) => isOverdue(d)).length;
            return (
              <li key={sh.id} className={row} onClick={() => router.push(`/admin/sponsor/?s=${encodeURIComponent(sh.sponsor)}#${sh.id}`)}>
                <span className="text-muted-foreground">Sponsorship</span>
                <Link className="font-medium hover:underline" href={`/admin/sponsor/?s=${encodeURIComponent(sh.sponsor)}#${sh.id}`}>
                  {sh.sponsor}
                </Link>
                <span className="text-muted-foreground">
                  {sponsorshipName(state, pk?.name ?? "", { spaceId: sh.spaceId, packageId: sh.packageId })}
                  {sh.priority && <Badge variant="outline" className="border-action text-foreground ml-2">First pick</Badge>}
                </span>
                <span className="flex justify-end">
                  {overdue > 0 ? (
                    <Badge variant="destructive">{overdue} overdue</Badge>
                  ) : (
                    <span className="text-muted-foreground text-xs">
                      {done} of {items.length} done
                    </span>
                  )}
                </span>
              </li>
            );
          })}
          {sessions.map((s) => (
            <li key={s.id} className={row} onClick={() => onEditSession(s)}>
              <span className="tabular-nums">
                {formatTime(s.start)} to {formatTime(s.end)}
              </span>
              <span className="font-medium">{s.title}</span>
              <span className="flex flex-wrap gap-x-3 gap-y-1">
                {s.speakerIds.map((id) => {
                  const p = state.participants.find((x) => x.id === id);
                  if (!p) return null;
                  return (
                    <Link key={id} className="inline-flex items-center gap-2 hover:underline" href={`/admin/speaker/?id=${id}`} onClick={stop}>
                      <PersonAvatar person={p} />
                      {p.name}
                    </Link>
                  );
                })}
              </span>
              <span className="text-right">
                <span className="text-muted-foreground text-xs">Edit</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

export default function AgendaPage() {
  return (
    <RequireRole role="admin">
      <Agenda />
    </RequireRole>
  );
}
