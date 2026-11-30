"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { dueLabel, formatDate, isDone, isOverdue, nextMove, STATUS_LABEL } from "@/lib/rules";
import type { Deliverable } from "@/lib/types";

const TONE: Record<Deliverable["status"], string> = {
  not_started: "bg-muted text-muted-foreground border-transparent",
  submitted: "bg-blue-50 text-blue-700 border-blue-200",
  in_review: "bg-blue-50 text-blue-700 border-blue-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  approved_with_changes: "bg-emerald-50 text-emerald-700 border-emerald-200",
  changes_requested: "bg-amber-50 text-amber-800 border-amber-200",
  proof_ready: "bg-violet-50 text-violet-700 border-violet-200",
  delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

/** Sponsors and speakers see four states. Admins see the full review status. Always one badge. */
export function StatusBadge({ d }: { d: Deliverable }) {
  const { me } = useStore();
  if (me?.role !== "admin") {
    const [label, tone] = isOverdue(d)
      ? ["Overdue", "bg-destructive text-white border-transparent"]
      : isDone(d)
        ? ["Done", TONE.approved]
        : nextMove(d) === "participant"
          ? ["To do", "bg-amber-50 text-amber-800 border-amber-200"]
          : ["With DDN", TONE.submitted];
    return (
      <Badge variant="outline" className={tone}>
        {label}
      </Badge>
    );
  }
  const label =
    d.type === "proof" && d.status === "not_started"
      ? "Proof not posted"
      : d.type === "pop_report" && d.status === "not_started"
        ? d.submissions.length
          ? `${d.submissions.length} file${d.submissions.length === 1 ? "" : "s"} ready`
          : "After the show"
        : STATUS_LABEL[d.status];
  return (
    <Badge variant="outline" className={cn(TONE[d.status])}>
      {label}
    </Badge>
  );
}

export function DueText({ d, className }: { d: Deliverable; className?: string }) {
  const done = nextMove(d) === "done";
  return (
    <span className={cn("text-sm", isOverdue(d) ? "text-destructive font-medium" : "text-muted-foreground", className)}>
      {formatDate(d.dueDate)}
      {!done && <span className="ml-1">· {dueLabel(d.dueDate)}</span>}
    </span>
  );
}

export function NextMoveText({ d }: { d: Deliverable }) {
  const m = nextMove(d);
  if (m === "done") return <span className="text-muted-foreground text-sm">Done</span>;
  if (m === "ddn") return <span className="text-sm font-medium">DDN</span>;
  return <span className="text-sm">Them</span>;
}
