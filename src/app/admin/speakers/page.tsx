"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlusIcon } from "lucide-react";
import { useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { AddPerson, SPEAKER_TYPE } from "@/components/add-person";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatTime, isDone, isOverdue, nextMove } from "@/lib/rules";
import type { Participant, Session } from "@/lib/types";

type Sort = "time" | "name" | "type";

function Speakers() {
  const { state } = useStore();
  const router = useRouter();
  const [adding, setAdding] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState<Sort>("time");

  // One row per speaker per session, grouped by where the session happens.
  const rows = state.sessions.flatMap((s) =>
    s.speakerIds
      .map((id) => state.participants.find((p) => p.id === id))
      .filter((p): p is Participant => !!p)
      .filter((p) => !q || `${p.name} ${p.company} ${p.title} ${s.title}`.toLowerCase().includes(q.toLowerCase()))
      .map((p) => ({ p, s }))
  );
  const locations = state.activities.filter((a) => a.usedBy.includes("Speakers") && rows.some((r) => r.s.activityId === a.id));
  const unscheduled = state.participants.filter((p) => p.role === "speaker" && !state.sessions.some((s) => s.speakerIds.includes(p.id)));
  const order = (a: { p: Participant; s: Session }, b: { p: Participant; s: Session }) => {
    const byTime = (a.s.date + a.s.start).localeCompare(b.s.date + b.s.start);
    if (sort === "name") return a.p.name.localeCompare(b.p.name) || byTime;
    if (sort === "type") return (a.p.group ?? "").localeCompare(b.p.group ?? "") || byTime;
    return byTime || a.p.name.localeCompare(b.p.name);
  };

  return (
    <>
      <PageHeader
        title="Speakers"
        description="Everyone speaking, by location. Click a speaker to see their sessions and what they owe us."
        actions={
          <Button onClick={() => setAdding(true)}>
            <UserPlusIcon /> Add speaker
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="w-72">
          <Input placeholder="Search name, company or session" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="w-44">
          <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
            <option value="time">Sort by time</option>
            <option value="name">Sort by name</option>
            <option value="type">Sort by type</option>
          </NativeSelect>
        </div>
      </div>
      <div className="space-y-8">
        {locations.map((a) => (
          <section key={a.id}>
            <h2 className="mb-2 font-semibold">
              {a.name}
              <span className="text-muted-foreground ml-2 text-sm font-normal">{a.place}</span>
            </h2>
            <Card className="py-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-44 pl-4">When</TableHead>
                    <TableHead>Speaker</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Session</TableHead>
                    <TableHead>Progress</TableHead>
                    <TableHead className="pr-4">Next due</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows
                    .filter((r) => r.s.activityId === a.id)
                    .sort(order)
                    .map(({ p, s }) => {
                      const items = state.deliverables.filter((d) => d.ownerId === s.id && (!d.participantId || d.participantId === p.id));
                      const done = items.filter(isDone).length;
                      const overdue = items.filter((d) => isOverdue(d)).length;
                      const ddn = items.filter((d) => nextMove(d) === "ddn").length;
                      const next = items.filter((d) => nextMove(d) === "participant").sort((x, y) => x.dueDate.localeCompare(y.dueDate))[0];
                      return (
                        <TableRow key={s.id + p.id} className="cursor-pointer" onClick={() => router.push(`/admin/speaker/?id=${p.id}`)}>
                          <TableCell className="pl-4 text-sm">
                            {formatDate(s.date, { weekday: "short", month: "short", day: "numeric" })}
                            <span className="text-muted-foreground block text-xs">
                              {formatTime(s.start)} to {formatTime(s.end)}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{p.name}</div>
                            <div className="text-muted-foreground text-xs">
                              {p.title}, {p.company}
                            </div>
                          </TableCell>
                          <TableCell>{p.group && <Badge variant="secondary">{SPEAKER_TYPE[p.group]}</Badge>}</TableCell>
                          <TableCell className="max-w-72 text-sm whitespace-normal">{s.title}</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {done} of {items.length} approved
                            </div>
                            <div className="mt-1 flex gap-1">
                              {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
                              {ddn > 0 && <Badge variant="outline">{ddn} with DDN</Badge>}
                            </div>
                          </TableCell>
                          <TableCell className="pr-4 text-sm">{next ? `${next.label}, ${formatDate(next.dueDate)}` : <span className="text-muted-foreground">Nothing owed</span>}</TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            </Card>
          </section>
        ))}
        {unscheduled.length > 0 && !q && (
          <section>
            <h2 className="mb-2 font-semibold">Not on a session yet</h2>
            <Card className="gap-2 px-6 py-4">
              {unscheduled.map((p) => (
                <Link key={p.id} href={`/admin/speaker/?id=${p.id}`} className="text-sm hover:underline">
                  {p.name} <span className="text-muted-foreground">({p.company})</span>
                </Link>
              ))}
              <p className="text-muted-foreground text-xs">Add them to a session from the Agenda.</p>
            </Card>
          </section>
        )}
      </div>
      <AddPerson open={adding} onOpenChange={setAdding} defaultRole="speaker" />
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
