"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ownerLabel, personName, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { DueText, NextMoveText, StatusBadge } from "@/components/status";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { isOverdue, nextMove, STATUS_LABEL, TYPE_INFO } from "@/lib/rules";
import type { DeliverableType, Status } from "@/lib/types";
import { cn } from "@/lib/utils";

type Quick = "needs" | "all" | "overdue" | "ddn" | "participant" | "mine";

function Board() {
  const { state, me } = useStore();
  const router = useRouter();
  const [activity, setActivity] = React.useState("all");
  const [status, setStatus] = React.useState<"all" | Status>("all");
  const [type, setType] = React.useState<"all" | DeliverableType>("all");
  const [q, setQ] = React.useState("");
  const [quick, setQuick] = React.useState<Quick>("needs");

  const rows = state.deliverables.map((d) => ({ d, o: ownerLabel(state, d) }));
  const counts = {
    needs: rows.filter((r) => isOverdue(r.d) || nextMove(r.d) === "ddn").length,
    all: rows.length,
    overdue: rows.filter((r) => isOverdue(r.d)).length,
    ddn: rows.filter((r) => nextMove(r.d) === "ddn").length,
    participant: rows.filter((r) => nextMove(r.d) === "participant").length,
    mine: rows.filter((r) => r.d.reviewerId === me?.id && nextMove(r.d) === "ddn").length,
  };

  const actName = (id: string) => state.activities.find((a) => a.id === id)?.name;
  const filtered = rows
    .filter(({ d, o }) => {
      if (activity !== "all" && o.activity !== actName(activity)) return false;
      if (status !== "all" && d.status !== status) return false;
      if (type !== "all" && d.type !== type) return false;
      if (quick === "needs" && !(isOverdue(d) || nextMove(d) === "ddn")) return false;
      if (quick === "overdue" && !isOverdue(d)) return false;
      if (quick === "ddn" && nextMove(d) !== "ddn") return false;
      if (quick === "participant" && nextMove(d) !== "participant") return false;
      if (quick === "mine" && !(d.reviewerId === me?.id && nextMove(d) === "ddn")) return false;
      if (q) {
        const hay = `${o.who} ${o.what} ${d.label}`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    })
    .sort((a, b) => a.d.dueDate.localeCompare(b.d.dueDate));

  const chips: { key: Quick; label: string }[] = [
    { key: "needs", label: "Needs action" },
    { key: "overdue", label: "Overdue" },
    { key: "ddn", label: "With DDN" },
    { key: "participant", label: "Waiting on them" },
    { key: "mine", label: "My reviews" },
    { key: "all", label: "All" },
  ];

  return (
    <>
      <PageHeader title="All items" description="Every task, nearest deadline first. Opens on what needs action: overdue, or with DDN." />
      <div className="mb-4 flex flex-wrap gap-2">
        {chips.map((c) => (
          <Button
            key={c.key}
            variant={quick === c.key ? "default" : "outline"}
            size="sm"
            onClick={() => setQuick(c.key)}
            className={cn(c.key === "overdue" && counts.overdue > 0 && quick !== "overdue" && "border-destructive/50 text-destructive")}
          >
            {c.label} <span className="opacity-70">{counts[c.key]}</span>
          </Button>
        ))}
      </div>
      <div className="mb-4 grid gap-2 sm:grid-cols-4">
        <Input placeholder="Search person, sponsor, session" value={q} onChange={(e) => setQ(e.target.value)} />
        <NativeSelect value={activity} onChange={(e) => setActivity(e.target.value)} aria-label="Activity">
          <option value="all">All locations</option>
          {state.activities.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect value={type} onChange={(e) => setType(e.target.value as typeof type)} aria-label="Type">
          <option value="all">All types</option>
          {(Object.keys(TYPE_INFO) as DeliverableType[]).map((t) => (
            <option key={t} value={t}>
              {TYPE_INFO[t].label}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
          <option value="all">All statuses</option>
          {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </NativeSelect>
      </div>
      {/* On a phone: one card row per task, the whole row opens it. */}
      <ul className="divide-y rounded-xl border sm:hidden">
        {filtered.map(({ d, o }) => (
          <li key={d.id}>
            <Link href={`/item/?id=${d.id}`} className="active:bg-muted/50 block space-y-1 px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium">{d.label}</span>
                <StatusBadge d={d} />
              </div>
              <p className="text-sm">
                {o.who}
                <span className="text-muted-foreground"> · {o.what}</span>
              </p>
              <DueText d={d} className="text-xs" />
            </Link>
          </li>
        ))}
        {filtered.length === 0 && <li className="text-muted-foreground py-8 text-center text-sm">Nothing matches these filters.</li>}
      </ul>
      <Card className="hidden py-0 sm:flex">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Due</TableHead>
              <TableHead>Item</TableHead>
              <TableHead>Who</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Next move</TableHead>
              <TableHead className="pr-4">Reviewer</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(({ d, o }) => (
              <TableRow key={d.id} className="cursor-pointer" onClick={() => router.push(`/item/?id=${d.id}`)}>
                <TableCell className="pl-4">
                  <DueText d={d} className="text-xs" />
                </TableCell>
                <TableCell>
                  <div className="font-medium">{d.label}</div>
                  <div className="text-muted-foreground max-w-64 truncate text-xs">{o.what}</div>
                </TableCell>
                <TableCell>{o.who}</TableCell>
                <TableCell className="text-muted-foreground">{o.activity}</TableCell>
                <TableCell>
                  <StatusBadge d={d} />
                </TableCell>
                <TableCell>
                  <NextMoveText d={d} />
                </TableCell>
                <TableCell className="text-muted-foreground pr-4">{personName(state, d.reviewerId)}</TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground py-8 text-center">
                  Nothing matches these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
      <p className="text-muted-foreground mt-3 text-xs">
        Showing {filtered.length} of {rows.length}. Overdue shows on its own when a due date passes with nothing in. Uploads lock after the due date until reopened.
      </p>
    </>
  );
}

export default function AdminPage() {
  return (
    <RequireRole role="admin">
      <Board />
    </RequireRole>
  );
}
