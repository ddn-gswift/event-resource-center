import Link from "next/link";
import { DueText, StatusBadge } from "@/components/status";
import { isDone, kitProgress } from "@/lib/rules";
import type { Deliverable } from "@/lib/types";

/** Compact list of deliverables: label, due, status. Each row opens the item. */
export function ItemRows({ items, sublabel }: { items: Deliverable[]; sublabel?: (d: Deliverable) => string | undefined }) {
  if (items.length === 0) return <p className="text-muted-foreground text-sm">No items.</p>;
  return (
    <ul className="h-fit self-start divide-y rounded-md border">
      {items.map((d) => {
        const kit = (d.slots?.length || d.type === "profile") && !isDone(d) ? kitProgress(d) : null;
        const sub = [sublabel?.(d), kit ? `${kit.filled} of ${kit.total} in` : undefined].filter(Boolean).join(" · ");
        return (
          <li key={d.id}>
            <Link href={`/item/?id=${d.id}`} className="hover:bg-muted/50 flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2">
              <div className="min-w-0 flex-1">
                <span className="text-sm font-medium">{d.label}</span>
                {sub && <span className="text-muted-foreground ml-2 text-xs">{sub}</span>}
              </div>
              <DueText d={d} className="text-xs" />
              <div className="flex w-44 justify-end">
                <StatusBadge d={d} />
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
