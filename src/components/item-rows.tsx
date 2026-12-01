import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { DueText, StatusBadge } from "@/components/status";
import { isDone, isOverdue, kitProgress, nextMove, partProgress, TYPE_INFO } from "@/lib/rules";
import { cn } from "@/lib/utils";
import type { Deliverable } from "@/lib/types";

/** What the participant does next on this task, as a button label. */
function callToAction(d: Deliverable) {
  if (d.status === "changes_requested") return "Fix and resend";
  switch (TYPE_INFO[d.type].input) {
    case "kit":
      return d.type === "profile" ? "Complete profile" : "Upload files";
    case "content":
      return "Add messaging";
    case "demo_choice":
      return "Choose setup";
    case "proof":
      return "Review proof";
    case "form":
      return "Fill in";
    default:
      return "Upload";
  }
}

/**
 * Deliverables: label, due, status. Each row opens the task.
 * With actionable on (sponsor and speaker views), tasks waiting on them come first, marked, with a button saying what to do.
 */
export function ItemRows({ items, sublabel, actionable = false }: { items: Deliverable[]; sublabel?: (d: Deliverable) => string | undefined; actionable?: boolean }) {
  if (items.length === 0) return <p className="text-muted-foreground text-sm">No items.</p>;
  const theirs = (d: Deliverable) => actionable && nextMove(d) === "participant";
  const list = actionable ? [...items].sort((a, b) => Number(theirs(b)) - Number(theirs(a))) : items;
  return (
    <ul className="h-fit self-start divide-y overflow-hidden rounded-md border">
      {list.map((d) => {
        // Show "2 of 4 in" only while something is still missing.
        const kit = (d.slots?.length || d.type === "profile") && !isDone(d) ? kitProgress(d) : null;
        const pp = d.parts?.length && !isDone(d) ? partProgress(d) : null;
        const sub = [sublabel?.(d), kit && kit.filled < kit.total ? `${kit.filled} of ${kit.total} in` : undefined, pp ? `${pp.approved} of ${pp.total} approved` : undefined].filter(Boolean).join(" · ");
        const mine = theirs(d);
        return (
          <li key={d.id}>
            {/* Fixed columns so every row's date starts in the same place. */}
            <Link
              href={`/item/?id=${d.id}`}
              className={cn(
                "grid items-center gap-x-4 gap-y-1 border-l-4 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_13rem_11rem]",
                mine ? (isOverdue(d) ? "border-l-destructive bg-card hover:bg-muted/40" : "border-l-action bg-card hover:bg-muted/40") : "border-l-transparent hover:bg-muted/50",
                actionable && !mine && "text-muted-foreground"
              )}
            >
              <div className="min-w-0">
                <span className={cn("text-sm", mine ? "font-semibold" : "font-medium")}>{d.label}</span>
                {sub && <span className="text-muted-foreground ml-2 text-xs">{sub}</span>}
              </div>
              <DueText d={d} className="text-left text-xs" />
              <div className="flex items-center gap-2 sm:justify-end">
                {mine ? (
                  <span className="bg-primary text-primary-foreground inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap">
                    {callToAction(d)} <ChevronRightIcon className="size-3.5" />
                  </span>
                ) : (
                  <StatusBadge d={d} />
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
