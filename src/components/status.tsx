import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { dueLabel, formatDate, isOverdue, nextMove, STATUS_LABEL, today } from "@/lib/rules";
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

export function StatusBadge({ d }: { d: Deliverable }) {
  const label =
    d.type === "proof" && d.status === "not_started"
      ? "Proof not posted"
      : d.type === "pop_report" && d.status === "not_started"
        ? d.submissions.length
          ? `${d.submissions.length} file${d.submissions.length === 1 ? "" : "s"} staged`
          : "After the show"
        : STATUS_LABEL[d.status];
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge variant="outline" className={cn(TONE[d.status])}>
        {label}
      </Badge>
      {isOverdue(d) && <Badge variant="destructive">Overdue</Badge>}
    </span>
  );
}

export function DueText({ d, className }: { d: Deliverable; className?: string }) {
  // Countdown only while the participant owes it. Once it's with DDN, a past date isn't their lateness.
  const showCountdown = nextMove(d) === "participant" || (nextMove(d) === "ddn" && d.dueDate >= today());
  return (
    <span className={cn("text-sm", isOverdue(d) ? "text-destructive font-medium" : "text-muted-foreground", className)}>
      {formatDate(d.dueDate)}
      {showCountdown && <span className="ml-1">· {dueLabel(d.dueDate)}</span>}
    </span>
  );
}

export function NextMoveText({ d }: { d: Deliverable }) {
  const m = nextMove(d);
  if (m === "done") return <span className="text-muted-foreground text-sm">Done</span>;
  if (m === "ddn") return <span className="text-sm font-medium">DDN</span>;
  return <span className="text-sm">Participant</span>;
}
