"use client";

import Link from "next/link";
import { ownerLabel, personName, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/rules";

function Log() {
  const { state } = useStore();
  const entries = [...state.log].reverse();
  return (
    <>
      <PageHeader title="Activity log" description="Who uploaded or changed what, and when. Newest first." />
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
    </>
  );
}

export default function LogPage() {
  return (
    <RequireRole role="admin">
      <Log />
    </RequireRole>
  );
}
