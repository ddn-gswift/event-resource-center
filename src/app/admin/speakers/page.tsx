"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { UserPlusIcon } from "lucide-react";
import { deliverablesFor, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { AddPerson, GROUP_LABEL } from "@/components/add-person";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatTime, isDone, isOverdue, nextMove } from "@/lib/rules";
import type { SpeakerGroup } from "@/lib/types";

const GROUPS: SpeakerGroup[] = ["partner", "customer", "ddn"];

function Speakers() {
  const { state } = useStore();
  const router = useRouter();
  const [adding, setAdding] = React.useState(false);
  const [q, setQ] = React.useState("");
  const speakers = state.participants
    .filter((p) => p.role === "speaker")
    .filter((p) => !q || `${p.name} ${p.company} ${p.title}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader
        title="Speakers"
        description="Everyone speaking, by speaker group. Click a speaker to see their sessions and everything they owe."
        actions={
          <Button onClick={() => setAdding(true)}>
            <UserPlusIcon /> Add speaker
          </Button>
        }
      />
      <div className="mb-4 w-72">
        <Input placeholder="Search name or company" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="space-y-8">
        {GROUPS.map((g) => {
          const people = speakers.filter((p) => p.group === g).sort((a, b) => a.name.localeCompare(b.name));
          if (people.length === 0) return null;
          const owner = state.participants.find((p) => p.role === "admin" && p.owns === g);
          return (
            <section key={g}>
              <h2 className="mb-2 font-semibold">
                {GROUP_LABEL[g].replace(/ \(.*\)/, "")} speakers
                {owner && <span className="text-muted-foreground ml-2 text-sm font-normal">Owner: {owner.name}</span>}
              </h2>
              <Card className="py-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Speaker</TableHead>
                      <TableHead>Sessions</TableHead>
                      <TableHead>Progress</TableHead>
                      <TableHead className="pr-4">Next due</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {people.map((p) => {
                      const items = deliverablesFor(state, p);
                      const done = items.filter(isDone).length;
                      const overdue = items.filter((d) => isOverdue(d)).length;
                      const ddn = items.filter((d) => nextMove(d) === "ddn").length;
                      const next = items.filter((d) => nextMove(d) === "participant").sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
                      const sessions = state.sessions.filter((s) => s.speakerIds.includes(p.id)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
                      return (
                        <TableRow key={p.id} className="cursor-pointer" onClick={() => router.push(`/admin/speaker/?id=${p.id}`)}>
                          <TableCell className="pl-4">
                            <div className="font-medium">{p.name}</div>
                            <div className="text-muted-foreground text-xs">
                              {p.title}, {p.company}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            {sessions.length === 0 && <span className="text-muted-foreground text-sm">Not on a session yet</span>}
                            {sessions.map((s) => (
                              <div key={s.id} className="text-sm">
                                <span className="text-muted-foreground">
                                  {formatDate(s.date, { weekday: "short" })} {formatTime(s.start)} ·{" "}
                                </span>
                                {s.title}
                              </div>
                            ))}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {done} of {items.length} approved
                            </div>
                            <div className="mt-1 flex gap-1">
                              {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
                              {ddn > 0 && <Badge variant="outline">{ddn} waiting on DDN</Badge>}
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
          );
        })}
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
