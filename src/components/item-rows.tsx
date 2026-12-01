import Link from "next/link";
import { DueText, StatusBadge } from "@/components/status";
import { isDone, kitProgress, partProgress } from "@/lib/rules";
import type { Deliverable } from "@/lib/types";

/** Compact list of deliverables: label, due, status. Each row opens the item. */
export function ItemRows({ items, sublabel }: { items: Deliverable[]; sublabel?: (d: Deliverable) => string | undefined }) {
  if (items.length === 0) return <p className="text-muted-foreground text-sm">No items.</p>;
  return (
    <ul className="h-fit self-start divide-y rounded-md border">
      {items.map((d) => {
        // Show "2 of 4 in" only while something is still missing.
        const kit = (d.slots?.length || d.type === "profile") && !isDone(d) ? kitProgress(d) : null;
        const pp = d.parts?.length && !isDone(d) ? partProgress(d) : null;
        const sub = [sublabel?.(d), kit && kit.filled < kit.total ? `${kit.filled} of ${kit.total} in` : undefined, pp ? `${pp.approved} of ${pp.total} approved` : undefined].filter(Boolean).join(" · ");
        return (
          <li key={d.id}>
            {/* Fixed columns so every row's date starts in the same place. */}
            <Link href={`/item/?id=${d.id}`} className="hover:bg-muted/50 grid items-center gap-x-4 gap-y-1 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_15rem_11rem]">
              <div className="min-w-0">
                <span className="text-sm font-medium">{d.label}</span>
                {sub && <span className="text-muted-foreground ml-2 text-xs">{sub}</span>}
              </div>
              <DueText d={d} className="text-left text-xs" />
              <div className="flex sm:justify-end">
                <StatusBadge d={d} />
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
