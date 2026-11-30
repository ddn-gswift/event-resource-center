"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { deliverablesFor, ownerLabel, personName, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { AddPerson, CopyLink, GROUP_LABEL, ROLE_LABEL } from "@/components/add-person";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, isOverdue, nextMove, TYPE_INFO } from "@/lib/rules";
import type { Role } from "@/lib/types";

function Directory() {
  const store = useStore();
  const { state, canSwitch, switchTo } = store;
  const router = useRouter();
  const [adding, setAdding] = React.useState(false);
  const [linkFor, setLinkFor] = React.useState<{ name: string; token: string } | null>(null);
  const order: Role[] = ["admin", "speaker", "sponsor_contact"];
  const people = [...state.participants].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role) || a.company.localeCompare(b.company) || a.name.localeCompare(b.name));

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => setAdding(true)}>
          <PlusIcon /> Add person
        </Button>
      </div>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Name</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Open items</TableHead>
              <TableHead className="pr-4" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((p) => {
              const items = p.role === "admin" ? [] : deliverablesFor(state, p);
              const open = items.filter((d) => nextMove(d) === "participant").length;
              const overdue = items.filter((d) => isOverdue(d)).length;
              return (
                <TableRow key={p.id}>
                  <TableCell className="pl-4">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-muted-foreground text-xs">{p.title}</div>
                  </TableCell>
                  <TableCell>{p.company}</TableCell>
                  <TableCell>
                    {ROLE_LABEL[p.role]}
                    {p.group && <span className="text-muted-foreground block text-xs">{GROUP_LABEL[p.group]}</span>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.email}</TableCell>
                  <TableCell>
                    {p.role === "admin" ? (
                      <span className="text-muted-foreground">-</span>
                    ) : (
                      <>
                        {open}
                        {overdue > 0 && <span className="text-destructive ml-1 text-xs">({overdue} overdue)</span>}
                      </>
                    )}
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setLinkFor({ name: p.name, token: store.createLink(p.id) })}>
                        Sign-in link
                      </Button>
                      {canSwitch ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            switchTo(p.id);
                            router.push(p.role === "admin" ? "/admin/" : "/portal/");
                          }}
                        >
                          View as
                        </Button>
                      ) : (
                        p.role !== "admin" && (
                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`/portal/?as=${p.id}`}>Preview</Link>
                          </Button>
                        )
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
      <AddPerson open={adding} onOpenChange={setAdding} />
      <Dialog open={!!linkFor} onOpenChange={(v) => !v && setLinkFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign-in link for {linkFor?.name}</DialogTitle>
            <DialogDescription>A fresh link, as the sign-in email would carry. In the live version this sends by email instead.</DialogDescription>
          </DialogHeader>
          {linkFor && <CopyLink token={linkFor.token} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ActivityLog() {
  const { state } = useStore();
  const entries = [...state.log].reverse();
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">When</TableHead>
            <TableHead>Who</TableHead>
            <TableHead>What</TableHead>
            <TableHead className="pr-4">Item</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((l) => {
            const d = l.deliverableId ? state.deliverables.find((x) => x.id === l.deliverableId) : undefined;
            const o = d ? ownerLabel(state, d) : null;
            return (
              <TableRow key={l.id}>
                <TableCell className="text-muted-foreground pl-4 align-top">{formatDateTime(l.at)}</TableCell>
                <TableCell className="align-top">{personName(state, l.by)}</TableCell>
                <TableCell className="max-w-md align-top whitespace-normal">
                  {l.action}
                  {l.detail && <div className="text-muted-foreground text-xs break-all">{l.detail}</div>}
                </TableCell>
                <TableCell className="pr-4 align-top">
                  {d && o && (
                    <Link className="hover:underline" href={`/item/?id=${d.id}`}>
                      {d.label}
                      <span className="text-muted-foreground block text-xs">{o.who}</span>
                    </Link>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}

function Packages() {
  const { state } = useStore();
  const ev = state.events[0];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {state.packages.map((pk) => (
        <Card key={pk.id} className="gap-3 px-6">
          <div>
            <p className="font-semibold">{pk.name}</p>
            <p className="text-muted-foreground text-sm">{state.activities.find((a) => a.id === pk.activityId)?.name}</p>
          </div>
          <ul className="text-sm">
            {pk.deliverables.map((d) => (
              <li key={d.label} className="flex justify-between gap-2 border-t py-1.5">
                <span>{d.label}</span>
                <span className="text-muted-foreground text-xs">
                  {TYPE_INFO[d.type].label === d.label ? "" : TYPE_INFO[d.type].label + " · "}
                  {ev.defaultDeadlines[d.deadline]} days before show
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

function Settings() {
  return (
    <>
      <PageHeader title="Admin" description="Everyone with access, the full activity log, and the package templates sponsorships are built from." />
      <Tabs defaultValue="directory">
        <TabsList>
          <TabsTrigger value="directory">Directory</TabsTrigger>
          <TabsTrigger value="log">Activity log</TabsTrigger>
          <TabsTrigger value="packages">Packages</TabsTrigger>
        </TabsList>
        <TabsContent value="directory" className="pt-3">
          <Directory />
        </TabsContent>
        <TabsContent value="log" className="pt-3">
          <ActivityLog />
        </TabsContent>
        <TabsContent value="packages" className="pt-3">
          <Packages />
        </TabsContent>
      </Tabs>
    </>
  );
}

export default function SettingsPage() {
  return (
    <RequireRole role="admin">
      <Settings />
    </RequireRole>
  );
}
