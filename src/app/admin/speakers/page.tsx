"use client";

import * as React from "react";
import { DownloadIcon, PlusIcon, UserPlusIcon } from "lucide-react";
import { useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { SessionSection } from "@/components/session-sections";
import { SessionDialog, download, toCSV, type Draft } from "@/components/session-dialog";
import { AddPerson } from "@/components/add-person";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { formatDate, isOverdue, nextMove } from "@/lib/rules";
import type { Session } from "@/lib/types";

function Speakers() {
  const store = useStore();
  const { state } = store;
  const ev = state.events[0];
  const [editing, setEditing] = React.useState<Session | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [addingSpeaker, setAddingSpeaker] = React.useState(false);
  const [activity, setActivity] = React.useState("all");

  const sessions = [...state.sessions]
    .filter((s) => activity === "all" || s.activityId === activity)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const days = [...new Set(sessions.map((s) => s.date))];
  const sessionItems = state.deliverables.filter((d) => d.ownerType === "session");
  const speakerCount = new Set(state.sessions.flatMap((s) => s.speakerIds)).size;

  const blank: Draft = React.useMemo(
    () => ({ title: "", activityId: "a_theater", date: ev.startDate, start: "10:00", end: "10:20", place: "Booth 4211 theater", speakerIds: [] }),
    [ev.startDate]
  );
  const editInitial = React.useMemo<Draft>(
    () =>
      editing
        ? { title: editing.title, activityId: editing.activityId, date: editing.date, start: editing.start, end: editing.end, place: editing.place, speakerIds: editing.speakerIds }
        : blank,
    [editing, blank]
  );

  return (
    <>
      <PageHeader
        title="Speakers"
        description={`${state.sessions.length} sessions, ${speakerCount} speakers. ${sessionItems.filter((d) => isOverdue(d)).length} items overdue, ${sessionItems.filter((d) => nextMove(d) === "ddn").length} waiting on DDN. Times are ${ev.timezoneLabel}.`}
        actions={
          <>
            <Button variant="outline" onClick={() => download(`${ev.name.replace(/\W+/g, "_")}_sessions.csv`, toCSV(state))}>
              <DownloadIcon /> Export CSV
            </Button>
            <Button variant="outline" onClick={() => setAddingSpeaker(true)}>
              <UserPlusIcon /> Add speaker
            </Button>
            <Button onClick={() => setAdding(true)}>
              <PlusIcon /> Add session
            </Button>
          </>
        }
      />
      <div className="mb-4 w-56">
        <NativeSelect value={activity} onChange={(e) => setActivity(e.target.value)} aria-label="Activity">
          <option value="all">All activities</option>
          {state.activities
            .filter((a) => a.usedBy.includes("Speakers"))
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
        </NativeSelect>
      </div>
      <div className="space-y-8">
        {days.map((day) => (
          <div key={day}>
            <h2 className="mb-3 font-semibold">{formatDate(day, { weekday: "long", month: "long", day: "numeric" })}</h2>
            <Card>
              <CardContent className="divide-y">
                {sessions
                  .filter((s) => s.date === day)
                  .map((s) => (
                    <SessionSection
                      key={s.id}
                      session={s}
                      audience="admin"
                      action={
                        <Button variant="outline" size="sm" onClick={() => setEditing(s)}>
                          Edit time, place or speakers
                        </Button>
                      }
                    />
                  ))}
              </CardContent>
            </Card>
          </div>
        ))}
      </div>

      <SessionDialog
        title="Edit session"
        open={!!editing}
        onOpenChange={(v) => !v && setEditing(null)}
        initial={editInitial}
        onSave={(d) => editing && store.updateSession(editing.id, d)}
      />
      <SessionDialog title="Add session" open={adding} onOpenChange={setAdding} initial={blank} onSave={(d) => store.addSession(d)} />
      <AddPerson open={addingSpeaker} onOpenChange={setAddingSpeaker} defaultRole="speaker" />
    </>
  );
}

export default function SpeakersPage() {
  return (
    <RequireRole role="admin">
      <Speakers />
    </RequireRole>
  );
}
